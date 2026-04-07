import { getOverlayStyles } from './styles';

export class Overlay {
  private host: HTMLDivElement;
  private shadowRoot: ShadowRoot;
  private container: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private loadingEl: HTMLDivElement;
  private loadingText: HTMLSpanElement;

  // Saved page styles for cleanup
  private savedBodyOverflow = '';
  private savedHtmlOverflow = '';
  private overflowOverridden = false;
  private isFullPage = false;

  constructor() {
    // Create host element and attach shadow DOM
    this.host = document.createElement('div');
    this.host.id = 'fluid-pixel-overlay';
    this.shadowRoot = this.host.attachShadow({ mode: 'open' });

    // Inject styles
    const styleEl = document.createElement('style');
    styleEl.textContent = getOverlayStyles();
    this.shadowRoot.appendChild(styleEl);

    // Container
    this.container = document.createElement('div');
    this.container.className = 'fp-container';

    // Canvas
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fp-canvas';

    // Loading overlay
    this.loadingEl = document.createElement('div');
    this.loadingEl.className = 'fp-loading';
    this.loadingEl.innerHTML = `
      <div class="fp-loading-spinner"></div>
      <span class="fp-loading-text">Capturing page...</span>
    `;
    this.loadingText = this.loadingEl.querySelector('.fp-loading-text')!;

    this.container.appendChild(this.canvas);
    this.container.appendChild(this.loadingEl);
    this.shadowRoot.appendChild(this.container);

    // Append to body unless an ancestor would have transform/filter (which
    // breaks position:absolute children); in that case mount on documentElement.
    const mountTarget = this.bodyHasTransformedAncestor()
      ? document.documentElement
      : document.body;
    mountTarget.appendChild(this.host);
  }

  private bodyHasTransformedAncestor(): boolean {
    let el: HTMLElement | null = document.body;
    while (el) {
      const cs = getComputedStyle(el);
      if ((cs.transform && cs.transform !== 'none') ||
          (cs.filter && cs.filter !== 'none') ||
          (cs.perspective && cs.perspective !== 'none')) {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  private applyFullPageSize(cssWidth: number, cssHeight: number): void {
    const dpr = window.devicePixelRatio;
    const maxDim = 16384;
    let pixelWidth = cssWidth * dpr;
    let pixelHeight = cssHeight * dpr;

    if (pixelWidth > maxDim || pixelHeight > maxDim) {
      const scale = Math.min(maxDim / pixelWidth, maxDim / pixelHeight);
      pixelWidth = Math.round(pixelWidth * scale);
      pixelHeight = Math.round(pixelHeight * scale);
    }

    this.canvas.width = pixelWidth;
    this.canvas.height = pixelHeight;
    this.canvas.style.width = cssWidth + 'px';
    this.canvas.style.height = cssHeight + 'px';

    this.container.style.width = cssWidth + 'px';
    this.container.style.height = cssHeight + 'px';

    this.host.style.position = 'absolute';
    this.host.style.top = '0';
    this.host.style.left = '0';
    this.host.style.width = cssWidth + 'px';
    this.host.style.height = cssHeight + 'px';
    this.host.style.zIndex = '2147483647';
  }

  getShadowRoot(): ShadowRoot {
    return this.shadowRoot;
  }

  getCanvas(pageWidth?: number, pageHeight?: number): HTMLCanvasElement {
    const dpr = window.devicePixelRatio;

    if (pageWidth && pageHeight) {
      this.isFullPage = true;
      this.canvas.classList.add('fp-canvas--fullpage');
      this.applyFullPageSize(pageWidth, pageHeight);

      // Ensure scrolling works: save and override overflow on html/body so
      // the absolutely-positioned host can extend the scrollable area.
      if (!this.overflowOverridden) {
        this.savedBodyOverflow = document.body.style.overflow;
        this.savedHtmlOverflow = document.documentElement.style.overflow;
        document.body.style.overflow = 'visible';
        document.documentElement.style.overflow = 'visible';
        this.overflowOverridden = true;
      }
    } else {
      // Viewport-only mode
      this.canvas.width = window.innerWidth * dpr;
      this.canvas.height = window.innerHeight * dpr;
      this.canvas.style.width = '100%';
      this.canvas.style.height = '100%';
      this.container.style.width = '100%';
      this.container.style.height = '100%';

      // Position host to cover the entire viewport
      this.host.style.position = 'fixed';
      this.host.style.top = '0';
      this.host.style.left = '0';
      this.host.style.width = '100%';
      this.host.style.height = '100%';
      this.host.style.zIndex = '2147483647';
    }

    return this.canvas;
  }

  resize(pageWidth: number, pageHeight: number): void {
    if (!this.isFullPage) return;
    this.applyFullPageSize(pageWidth, pageHeight);
  }

  setLoadingText(text: string): void {
    this.loadingText.textContent = text;
  }

  hideLoading(): void {
    this.loadingEl.classList.add('fp-hidden');
    // Remove from DOM after transition
    setTimeout(() => {
      if (this.loadingEl.parentElement) {
        this.loadingEl.remove();
      }
    }, 500);
  }

  showLoading(text?: string): void {
    if (text) {
      this.loadingText.textContent = text;
    }
    this.loadingEl.classList.remove('fp-hidden');
    if (!this.loadingEl.parentElement) {
      this.container.appendChild(this.loadingEl);
    }
  }

  show(): void {
    this.host.style.display = '';
  }

  hide(): void {
    this.host.style.display = 'none';
  }

  destroy(): void {
    // Restore saved overflow styles only if we actually overrode them
    if (this.overflowOverridden) {
      document.body.style.overflow = this.savedBodyOverflow;
      document.documentElement.style.overflow = this.savedHtmlOverflow;
      this.overflowOverridden = false;
    }
    this.host.remove();
  }
}
