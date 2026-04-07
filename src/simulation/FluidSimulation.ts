import * as THREE from 'three';
import {
  vertexShader,
  advectionShader,
  divergenceShader,
  pressureShader,
  gradientShader,
  curlShader,
  vorticityShader,
  splatShader,
  displayShader,
  copyShader,
  clearShader,
} from './shaderSources';

// ---------------------------------------------------------------------------
// Quality presets
// ---------------------------------------------------------------------------
interface QualityConfig {
  simResolution: number;
  dyeResolution: number;
  pressureIterations: number;
}

const QUALITY_PRESETS: Record<string, QualityConfig> = {
  low:    { simResolution: 128, dyeResolution: 1024,  pressureIterations: 20 },
  medium: { simResolution: 256, dyeResolution: 2048, pressureIterations: 30 },
  high:   { simResolution: 512, dyeResolution: 2048, pressureIterations: 40 },
};

// ---------------------------------------------------------------------------
// Helper: create a ping-pong framebuffer pair
// ---------------------------------------------------------------------------
function createDoubleFBO(
  w: number,
  h: number,
  type: THREE.TextureDataType,
  filtering: THREE.TextureFilter = THREE.NearestFilter,
) {
  const params: THREE.RenderTargetOptions = {
    minFilter: filtering,
    magFilter: filtering as THREE.MagnificationTextureFilter,
    type,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    stencilBuffer: false,
  };
  const a = new THREE.WebGLRenderTarget(w, h, params);
  const b = new THREE.WebGLRenderTarget(w, h, params);
  return { read: a, write: b, swap() { const t = this.read; this.read = this.write; this.write = t; } };
}

function createFBO(
  w: number,
  h: number,
  type: THREE.TextureDataType,
  filtering: THREE.TextureFilter = THREE.NearestFilter,
) {
  return new THREE.WebGLRenderTarget(w, h, {
    minFilter: filtering,
    magFilter: filtering as THREE.MagnificationTextureFilter,
    type,
    format: THREE.RGBAFormat,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

// ---------------------------------------------------------------------------
// FluidSimulation
// ---------------------------------------------------------------------------
export class FluidSimulation {
  private canvas: HTMLCanvasElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.OrthographicCamera;
  private quad!: THREE.Mesh;

  // Simulation framebuffers
  private velocity!: ReturnType<typeof createDoubleFBO>;
  private pressure!: ReturnType<typeof createDoubleFBO>;
  private dye!: ReturnType<typeof createDoubleFBO>;
  private divergenceFBO!: THREE.WebGLRenderTarget;
  private curlFBO!: THREE.WebGLRenderTarget;

  // Shader materials
  private advectMat!: THREE.ShaderMaterial;
  private divergenceMat!: THREE.ShaderMaterial;
  private pressureMat!: THREE.ShaderMaterial;
  private gradientMat!: THREE.ShaderMaterial;
  private curlMat!: THREE.ShaderMaterial;
  private vorticityMat!: THREE.ShaderMaterial;
  private splatMat!: THREE.ShaderMaterial;
  private displayMat!: THREE.ShaderMaterial;
  private copyMat!: THREE.ShaderMaterial;
  private clearMat!: THREE.ShaderMaterial;

  // Screenshot texture
  private screenshotTexture: THREE.Texture | null = null;

  // State
  private paused = false;
  private animFrameId = 0;
  private quality: QualityConfig = QUALITY_PRESETS.medium;
  private simWidth = 256;
  private simHeight = 256;
  private dyeWidth = 0;
  private dyeHeight = 0;

  // Interaction state
  private pointerDown = false;
  private pointerX = 0;
  private pointerY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Tunable parameters
  private brushStrength = 0.5;
  private brushRadius = 0.00025;
  private dyeDissipation = 1.0;
  private velocityDissipation = 0.98;
  private curlStrength = 30.0;
  private pressureDissipationValue = 0.8;

  // Screenshot pixel data for efficient color sampling
  private screenshotPixels: Uint8ClampedArray | null = null;
  private screenshotWidth = 0;
  private screenshotHeight = 0;

  // Timing
  private lastTime = 0;

  // Splat queue for batched pointer interactions
  private splatQueue: Array<{ x: number; y: number; dx: number; dy: number }> = [];

  // Resize handler reference for cleanup
  private resizeHandler: (() => void) | null = null;

  // Context loss handlers
  private contextLostHandler: ((e: Event) => void) | null = null;
  private contextRestoredHandler: (() => void) | null = null;

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.setupRenderer();
    this.setupScene();
    this.createMaterials();
    this.setupResizeHandler();
    this.setupContextLossHandlers();
  }

  async init(imageDataUrl: string): Promise<void> {
    await this.loadScreenshot(imageDataUrl);
    this.initFramebuffers();
    this.seedDyeFromScreenshot();
    this.lastTime = performance.now();
    this.loop();
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    if (this.paused) {
      this.paused = false;
      this.lastTime = performance.now();
      this.loop();
    }
  }

  reset(): void {
    this.clearFBO(this.velocity.read);
    this.clearFBO(this.velocity.write);
    this.clearFBO(this.pressure.read);
    this.clearFBO(this.pressure.write);
    this.clearFBO(this.divergenceFBO);
    this.clearFBO(this.curlFBO);
    this.seedDyeFromScreenshot();
  }

  async updateImage(imageDataUrl: string): Promise<void> {
    await this.loadScreenshot(imageDataUrl);
    this.reset();
  }

  setQuality(preset: 'low' | 'medium' | 'high'): void {
    this.quality = QUALITY_PRESETS[preset];
    this.initFramebuffers();
    this.seedDyeFromScreenshot();
  }

  setBrushStrength(value: number): void {
    // value 0-1, map to reasonable velocity multiplier
    this.brushStrength = value;
  }

  setBrushSize(value: number): void {
    // value 0-1, map to splat radius (used directly in exp(-d/radius))
    this.brushRadius = 0.00005 + value * 0.002;
  }

  resize(): void {
    this.renderer.setSize(this.canvas.width, this.canvas.height, false);
    this.initFramebuffers();
    this.seedDyeFromScreenshot();
  }

  setDyePersistence(value: number): void {
    // Dye is the screenshot — never fade it. Slider is currently a no-op.
    void value;
    this.dyeDissipation = 1.0;
  }

  setVelocityDissipation(value: number): void {
    // value 0-1 (from slider 80-100%), map to 0.8-1.0 range
    this.velocityDissipation = 0.8 + value * 0.2;
  }

  setCurlStrength(value: number): void {
    // Direct value from slider (0-80)
    this.curlStrength = value;
  }

  setPressureDissipation(value: number): void {
    // value 0-1, stored and used in step()
    this.pressureDissipationValue = value;
  }

  saveFrame(): string {
    // Render one frame to canvas and capture
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/png');
  }

  destroy(): void {
    this.paused = true;
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);

    this.velocity.read.dispose();
    this.velocity.write.dispose();
    this.pressure.read.dispose();
    this.pressure.write.dispose();
    this.dye.read.dispose();
    this.dye.write.dispose();
    this.divergenceFBO.dispose();
    this.curlFBO.dispose();

    this.advectMat.dispose();
    this.divergenceMat.dispose();
    this.pressureMat.dispose();
    this.gradientMat.dispose();
    this.curlMat.dispose();
    this.vorticityMat.dispose();
    this.splatMat.dispose();
    this.displayMat.dispose();
    this.copyMat.dispose();
    this.clearMat.dispose();

    if (this.screenshotTexture) this.screenshotTexture.dispose();

    // Remove event listeners
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
    }
    if (this.contextLostHandler) {
      this.canvas.removeEventListener('webglcontextlost', this.contextLostHandler);
    }
    if (this.contextRestoredHandler) {
      this.canvas.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
    }

    this.renderer.dispose();
  }

  // Input methods
  onPointerDown(x: number, y: number): void {
    this.pointerDown = true;
    this.pointerX = x;
    this.pointerY = y;
    this.lastPointerX = x;
    this.lastPointerY = y;
  }

  onPointerMove(x: number, y: number, dx: number, dy: number): void {
    this.lastPointerX = this.pointerX;
    this.lastPointerY = this.pointerY;
    this.pointerX = x;
    this.pointerY = y;
    if (this.pointerDown) {
      this.splatQueue.push({ x, y, dx, dy });
    }
  }

  onPointerUp(): void {
    this.pointerDown = false;
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------
  private setupRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(this.canvas.width, this.canvas.height, false);
    this.renderer.autoClear = false;

    // Ensure half float support
    const gl = this.renderer.getContext();
    gl.getExtension('OES_texture_half_float');
    gl.getExtension('OES_texture_half_float_linear');
    gl.getExtension('EXT_color_buffer_half_float');
  }

  private setupScene(): void {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    const geo = new THREE.PlaneGeometry(2, 2);
    this.quad = new THREE.Mesh(geo);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private setupResizeHandler(): void {
    this.resizeHandler = () => {
      this.renderer.setSize(this.canvas.width, this.canvas.height, false);
      if (this.velocity) {
        this.initFramebuffers();
        this.seedDyeFromScreenshot();
      }
    };
    window.addEventListener('resize', this.resizeHandler);
  }

  private setupContextLossHandlers(): void {
    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
      this.paused = true;
      if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    };
    this.contextRestoredHandler = () => {
      this.createMaterials();
      this.initFramebuffers();
      this.seedDyeFromScreenshot();
      this.paused = false;
      this.lastTime = performance.now();
      this.loop();
    };
    this.canvas.addEventListener('webglcontextlost', this.contextLostHandler);
    this.canvas.addEventListener('webglcontextrestored', this.contextRestoredHandler);
  }

  private createMaterials(): void {
    const makeUniforms = (u: Record<string, any>) => {
      const result: Record<string, THREE.IUniform> = {};
      for (const key in u) result[key] = { value: u[key] };
      return result;
    };

    this.advectMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: advectionShader,
      uniforms: makeUniforms({
        uVelocity: null,
        uSource: null,
        texelSize: new THREE.Vector2(),
        dt: 0.016,
        dissipation: 1.0,
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.divergenceMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: divergenceShader,
      uniforms: makeUniforms({
        uVelocity: null,
        texelSize: new THREE.Vector2(),
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.pressureMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: pressureShader,
      uniforms: makeUniforms({
        uPressure: null,
        uDivergence: null,
        texelSize: new THREE.Vector2(),
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.gradientMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: gradientShader,
      uniforms: makeUniforms({
        uPressure: null,
        uVelocity: null,
        texelSize: new THREE.Vector2(),
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.curlMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: curlShader,
      uniforms: makeUniforms({
        uVelocity: null,
        texelSize: new THREE.Vector2(),
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.vorticityMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: vorticityShader,
      uniforms: makeUniforms({
        uVelocity: null,
        uCurl: null,
        texelSize: new THREE.Vector2(),
        curl: this.curlStrength,
        dt: 0.016,
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.splatMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: splatShader,
      uniforms: makeUniforms({
        uTarget: null,
        point: new THREE.Vector2(),
        color: new THREE.Vector3(),
        radius: this.brushRadius,
        aspectRatio: 1.0,
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.displayMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: displayShader,
      uniforms: makeUniforms({
        uTexture: null,
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.copyMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: copyShader,
      uniforms: makeUniforms({
        uTexture: null,
      }),
      depthTest: false,
      depthWrite: false,
    });

    this.clearMat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: clearShader,
      uniforms: makeUniforms({
        uTexture: null,
        value: 0.0,
      }),
      depthTest: false,
      depthWrite: false,
    });
  }

  // -------------------------------------------------------------------------
  // Framebuffers
  // -------------------------------------------------------------------------
  private computeDims(longEdge: number): { width: number; height: number } {
    const w = Math.max(1, this.canvas.width);
    const h = Math.max(1, this.canvas.height);
    const gl = this.renderer.getContext();
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const cap = Math.max(1, Math.min(longEdge, maxTex));

    let width: number;
    let height: number;
    if (w >= h) {
      width = cap;
      height = Math.max(1, Math.round(cap * (h / w)));
    } else {
      height = cap;
      width = Math.max(1, Math.round(cap * (w / h)));
    }

    // Proportional downscale if either dimension exceeds MAX_TEXTURE_SIZE.
    if (width > maxTex || height > maxTex) {
      const scale = Math.min(maxTex / width, maxTex / height);
      width = Math.max(1, Math.floor(width * scale));
      height = Math.max(1, Math.floor(height * scale));
    }
    return { width, height };
  }

  private initFramebuffers(): void {
    const sim = this.computeDims(this.quality.simResolution);
    this.simWidth = sim.width;
    this.simHeight = sim.height;

    const dye = this.computeDims(this.quality.dyeResolution);
    this.dyeWidth = dye.width;
    this.dyeHeight = dye.height;

    const halfFloat = THREE.HalfFloatType;
    const linear = THREE.LinearFilter;

    // Dispose old FBOs if they exist
    if (this.velocity) {
      this.velocity.read.dispose();
      this.velocity.write.dispose();
    }
    if (this.pressure) {
      this.pressure.read.dispose();
      this.pressure.write.dispose();
    }
    if (this.dye) {
      this.dye.read.dispose();
      this.dye.write.dispose();
    }
    if (this.divergenceFBO) this.divergenceFBO.dispose();
    if (this.curlFBO) this.curlFBO.dispose();

    this.velocity = createDoubleFBO(this.simWidth, this.simHeight, halfFloat, linear);
    this.pressure = createDoubleFBO(this.simWidth, this.simHeight, halfFloat, linear);
    this.divergenceFBO = createFBO(this.simWidth, this.simHeight, halfFloat);
    this.curlFBO = createFBO(this.simWidth, this.simHeight, halfFloat);
    this.dye = createDoubleFBO(this.dyeWidth, this.dyeHeight, halfFloat, linear);

    // Clear all FBOs to zero — render targets are uninitialized memory otherwise,
    // and with autoClear disabled the simulation reads garbage on the first frames.
    const prevClear = new THREE.Color();
    this.renderer.getClearColor(prevClear);
    const prevAlpha = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0x000000, 0);
    this.clearFBO(this.velocity.read);
    this.clearFBO(this.velocity.write);
    this.clearFBO(this.pressure.read);
    this.clearFBO(this.pressure.write);
    this.clearFBO(this.divergenceFBO);
    this.clearFBO(this.curlFBO);
    this.clearFBO(this.dye.read);
    this.clearFBO(this.dye.write);
    this.renderer.setClearColor(prevClear, prevAlpha);
  }

  // -------------------------------------------------------------------------
  // Screenshot loading
  // -------------------------------------------------------------------------
  private loadScreenshot(dataUrl: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;

        // Cap at GL_MAX_TEXTURE_SIZE; scale down proportionally if exceeded.
        const gl = this.renderer.getContext();
        const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
        let dstW = srcW;
        let dstH = srcH;
        if (dstW > maxTex || dstH > maxTex) {
          const scale = Math.min(maxTex / dstW, maxTex / dstH);
          dstW = Math.max(1, Math.floor(dstW * scale));
          dstH = Math.max(1, Math.floor(dstH * scale));
        }

        let canvas: HTMLCanvasElement | OffscreenCanvas;
        if (typeof OffscreenCanvas !== 'undefined') {
          canvas = new OffscreenCanvas(dstW, dstH);
        } else {
          const c = document.createElement('canvas');
          c.width = dstW;
          c.height = dstH;
          canvas = c;
        }
        const ctx = canvas.getContext('2d') as
          | CanvasRenderingContext2D
          | OffscreenCanvasRenderingContext2D
          | null;

        if (this.screenshotTexture) this.screenshotTexture.dispose();

        if (ctx) {
          ctx.drawImage(img, 0, 0, dstW, dstH);
          const imageData = ctx.getImageData(0, 0, dstW, dstH);
          this.screenshotPixels = imageData.data;
          this.screenshotWidth = dstW;
          this.screenshotHeight = dstH;

          // Upload the (possibly downscaled) canvas as the texture source.
          this.screenshotTexture = new THREE.Texture(canvas as unknown as HTMLCanvasElement);
        } else {
          // Fallback: upload original image directly.
          this.screenshotTexture = new THREE.Texture(img);
          this.screenshotWidth = srcW;
          this.screenshotHeight = srcH;
        }
        this.screenshotTexture.minFilter = THREE.LinearFilter;
        this.screenshotTexture.magFilter = THREE.LinearFilter;
        this.screenshotTexture.generateMipmaps = false;
        this.screenshotTexture.needsUpdate = true;

        resolve();
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  private seedDyeFromScreenshot(): void {
    if (!this.screenshotTexture) return;
    this.copyMat.uniforms['uTexture'].value = this.screenshotTexture;
    this.blit(this.dye.read, this.copyMat);
    this.blit(this.dye.write, this.copyMat);
  }

  // -------------------------------------------------------------------------
  // Render helpers
  // -------------------------------------------------------------------------
  private blit(target: THREE.WebGLRenderTarget | null, material: THREE.ShaderMaterial): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  private clearFBO(target: THREE.WebGLRenderTarget): void {
    this.renderer.setRenderTarget(target);
    this.renderer.clear(true, false, false);
  }

  // -------------------------------------------------------------------------
  // Simulation step
  // -------------------------------------------------------------------------
  private step(dt: number): void {
    const simTexelSize = new THREE.Vector2(1.0 / this.simWidth, 1.0 / this.simHeight);
    const aspectRatio = this.canvas.width / this.canvas.height;

    // 1. Curl
    this.curlMat.uniforms['uVelocity'].value = this.velocity.read.texture;
    this.curlMat.uniforms['texelSize'].value = simTexelSize;
    this.blit(this.curlFBO, this.curlMat);

    // 2. Vorticity confinement
    this.vorticityMat.uniforms['uVelocity'].value = this.velocity.read.texture;
    this.vorticityMat.uniforms['uCurl'].value = this.curlFBO.texture;
    this.vorticityMat.uniforms['texelSize'].value = simTexelSize;
    this.vorticityMat.uniforms['curl'].value = this.curlStrength;
    this.vorticityMat.uniforms['dt'].value = dt;
    this.blit(this.velocity.write, this.vorticityMat);
    this.velocity.swap();

    // 3. Advect velocity
    this.advectMat.uniforms['uVelocity'].value = this.velocity.read.texture;
    this.advectMat.uniforms['uSource'].value = this.velocity.read.texture;
    this.advectMat.uniforms['texelSize'].value = simTexelSize;
    this.advectMat.uniforms['dt'].value = dt;
    this.advectMat.uniforms['dissipation'].value = this.velocityDissipation;
    this.blit(this.velocity.write, this.advectMat);
    this.velocity.swap();

    // 4. Process queued splats from pointer interaction (velocity only)
    this.processSplats(aspectRatio);

    // 5. Divergence
    this.divergenceMat.uniforms['uVelocity'].value = this.velocity.read.texture;
    this.divergenceMat.uniforms['texelSize'].value = simTexelSize;
    this.blit(this.divergenceFBO, this.divergenceMat);

    // 7. Clear pressure
    this.clearMat.uniforms['uTexture'].value = this.pressure.read.texture;
    this.clearMat.uniforms['value'].value = this.pressureDissipationValue;
    this.blit(this.pressure.write, this.clearMat);
    this.pressure.swap();

    // 8. Pressure solve (Jacobi iterations)
    this.pressureMat.uniforms['uDivergence'].value = this.divergenceFBO.texture;
    this.pressureMat.uniforms['texelSize'].value = simTexelSize;
    for (let i = 0; i < this.quality.pressureIterations; i++) {
      this.pressureMat.uniforms['uPressure'].value = this.pressure.read.texture;
      this.blit(this.pressure.write, this.pressureMat);
      this.pressure.swap();
    }

    // 9. Gradient subtraction
    this.gradientMat.uniforms['uPressure'].value = this.pressure.read.texture;
    this.gradientMat.uniforms['uVelocity'].value = this.velocity.read.texture;
    this.gradientMat.uniforms['texelSize'].value = simTexelSize;
    this.blit(this.velocity.write, this.gradientMat);
    this.velocity.swap();

    // 10. Advect dye — use simTexelSize since velocity is in sim-grid units
    this.advectMat.uniforms['uVelocity'].value = this.velocity.read.texture;
    this.advectMat.uniforms['uSource'].value = this.dye.read.texture;
    this.advectMat.uniforms['texelSize'].value = simTexelSize;
    this.advectMat.uniforms['dt'].value = dt;
    this.advectMat.uniforms['dissipation'].value = this.dyeDissipation;
    this.blit(this.dye.write, this.advectMat);
    this.dye.swap();

    // 11. Display
    this.displayMat.uniforms['uTexture'].value = this.dye.read.texture;
    this.blit(null, this.displayMat);
  }

  // -------------------------------------------------------------------------
  // Splat processing
  // -------------------------------------------------------------------------
  private processSplats(aspectRatio: number): void {
    for (const splat of this.splatQueue) {
      // Velocity splat only — the dye IS the screenshot pixels, advected by velocity
      this.splatMat.uniforms['uTarget'].value = this.velocity.read.texture;
      this.splatMat.uniforms['point'].value = new THREE.Vector2(splat.x, 1.0 - splat.y);
      this.splatMat.uniforms['color'].value = new THREE.Vector3(
        splat.dx * this.brushStrength * 5000.0,
        -splat.dy * this.brushStrength * 5000.0,
        0.0,
      );
      this.splatMat.uniforms['radius'].value = this.brushRadius;
      this.splatMat.uniforms['aspectRatio'].value = aspectRatio;
      this.blit(this.velocity.write, this.splatMat);
      this.velocity.swap();
    }
    this.splatQueue = [];
  }

  // -------------------------------------------------------------------------
  // Ambient motion
  // -------------------------------------------------------------------------
  private injectAmbientMotion(aspectRatio: number): void {
    const x = Math.random();
    const y = Math.random();
    const angle = Math.random() * Math.PI * 2;
    const strength = 15.0; // very subtle

    this.splatMat.uniforms['uTarget'].value = this.velocity.read.texture;
    this.splatMat.uniforms['point'].value = new THREE.Vector2(x, y);
    this.splatMat.uniforms['color'].value = new THREE.Vector3(
      Math.cos(angle) * strength,
      Math.sin(angle) * strength,
      0.0,
    );
    this.splatMat.uniforms['radius'].value = 0.01;
    this.splatMat.uniforms['aspectRatio'].value = aspectRatio;
    this.blit(this.velocity.write, this.splatMat);
    this.velocity.swap();
  }

  // -------------------------------------------------------------------------
  // Sample color from screenshot
  // -------------------------------------------------------------------------
  private sampleScreenshotColor(x: number, y: number): THREE.Vector3 {
    if (!this.screenshotPixels) return new THREE.Vector3(0.5, 0.8, 1.0);
    const px = Math.max(0, Math.min(this.screenshotWidth - 1, Math.floor(x * this.screenshotWidth)));
    const py = Math.max(0, Math.min(this.screenshotHeight - 1, Math.floor((1 - y) * this.screenshotHeight)));
    const idx = (py * this.screenshotWidth + px) * 4;
    return new THREE.Vector3(
      this.screenshotPixels[idx] / 255.0,
      this.screenshotPixels[idx + 1] / 255.0,
      this.screenshotPixels[idx + 2] / 255.0,
    );
  }

  // -------------------------------------------------------------------------
  // Render loop
  // -------------------------------------------------------------------------
  private loop = (): void => {
    if (this.paused) return;
    this.animFrameId = requestAnimationFrame(this.loop);

    const now = performance.now();
    let dt = (now - this.lastTime) / 1000.0;
    this.lastTime = now;

    // Clamp dt to prevent instability
    dt = Math.min(dt, 0.033);

    this.step(dt);
  };
}
