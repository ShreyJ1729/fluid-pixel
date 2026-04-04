import { getOverlayStyles } from './styles';

export class Overlay {
  private host: HTMLDivElement;
  private shadowRoot: ShadowRoot;
  private container: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private loadingEl: HTMLDivElement;
  private loadingText: HTMLSpanElement;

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

    document.body.appendChild(this.host);
  }

  getShadowRoot(): ShadowRoot {
    return this.shadowRoot;
  }

  getCanvas(): HTMLCanvasElement {
    // Set canvas resolution to match display size for sharp rendering
    this.canvas.width = window.innerWidth * window.devicePixelRatio;
    this.canvas.height = window.innerHeight * window.devicePixelRatio;
    return this.canvas;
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
    this.host.remove();
  }
}
