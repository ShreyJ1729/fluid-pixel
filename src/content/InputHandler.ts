import type { FluidSimulation } from '../simulation/FluidSimulation';

export class InputHandler {
  private canvas: HTMLCanvasElement;
  private simulation: FluidSimulation;
  private isDown = false;
  private lastX = 0;
  private lastY = 0;

  private handlePointerDown: (e: PointerEvent) => void;
  private handlePointerMove: (e: PointerEvent) => void;
  private handlePointerUp: (e: PointerEvent) => void;

  // Max delta per frame to avoid instability
  private static MAX_DELTA = 0.15;

  constructor(canvas: HTMLCanvasElement, simulation: FluidSimulation) {
    this.canvas = canvas;
    this.simulation = simulation;

    this.handlePointerDown = this.onPointerDown.bind(this);
    this.handlePointerMove = this.onPointerMove.bind(this);
    this.handlePointerUp = this.onPointerUp.bind(this);

    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);

    // Prevent touch scrolling on canvas — mouse wheel scrolling still works
    this.canvas.style.touchAction = 'none';
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private normalizeCoords(e: PointerEvent): { x: number; y: number } {
    // Canvas is absolute-positioned in document coordinates, so compute its
    // document-space offset from the viewport rect plus current scroll.
    const rect = this.canvas.getBoundingClientRect();
    const offsetX = rect.left + window.scrollX;
    const offsetY = rect.top + window.scrollY;
    const x = Math.max(0, Math.min(1, (e.pageX - offsetX) / rect.width));
    const y = Math.max(0, Math.min(1, (e.pageY - offsetY) / rect.height));
    return { x, y };
  }

  private clampDelta(d: number): number {
    return Math.max(-InputHandler.MAX_DELTA, Math.min(InputHandler.MAX_DELTA, d));
  }

  private onPointerDown(e: PointerEvent): void {
    e.preventDefault();
    this.isDown = true;
    const { x, y } = this.normalizeCoords(e);
    this.lastX = x;
    this.lastY = y;
    this.canvas.setPointerCapture(e.pointerId);
    this.simulation.onPointerDown(x, y);
  }

  private onPointerMove(e: PointerEvent): void {
    e.preventDefault();
    if (!this.isDown) return;

    const { x, y } = this.normalizeCoords(e);
    const dx = this.clampDelta(x - this.lastX);
    const dy = this.clampDelta(y - this.lastY);
    this.lastX = x;
    this.lastY = y;

    this.simulation.onPointerMove(x, y, dx, dy);
  }

  private onPointerUp(e: PointerEvent): void {
    e.preventDefault();
    if (!this.isDown) return;
    this.isDown = false;
    this.simulation.onPointerUp();
  }

  destroy(): void {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
  }
}
