export function getOverlayStyles(): string {
  return `
    :host {
      all: initial;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    .fp-container {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 2147483647;
      background: #000;
    }

    .fp-canvas {
      display: block;
      cursor: crosshair;
    }

    .fp-canvas.fp-canvas--fullpage {
      position: static;
      inset: auto;
    }

    /* Loading overlay */
    .fp-loading {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: #000;
      z-index: 10;
      transition: opacity 0.4s ease;
    }

    .fp-loading.fp-hidden {
      opacity: 0;
      pointer-events: none;
    }

    .fp-loading-spinner {
      width: 24px;
      height: 24px;
      border: 1.5px solid rgba(255,255,255,0.1);
      border-top-color: rgba(255,255,255,0.5);
      border-radius: 50%;
      animation: fp-spin 0.8s linear infinite;
      margin-bottom: 12px;
    }

    .fp-loading-text {
      font-family: 'SF Mono', Menlo, Consolas, monospace;
      font-size: 11px;
      color: rgba(255,255,255,0.4);
      letter-spacing: 0.04em;
    }

    @keyframes fp-spin {
      to { transform: rotate(360deg); }
    }

    /* Controls dock */
    .fp-dock {
      position: fixed;
      top: 16px;
      right: 16px;
      width: 220px;
      background: rgba(10, 10, 10, 0.92);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255,255,255,0.07);
      border-radius: 6px;
      font-family: 'SF Mono', Menlo, Consolas, monospace;
      font-size: 11px;
      color: rgba(255,255,255,0.7);
      z-index: 20;
      user-select: none;
      overflow: hidden;
      box-shadow: 0 4px 24px rgba(0,0,0,0.5);
    }

    .fp-dock-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px;
      cursor: grab;
      border-bottom: 1px solid rgba(255,255,255,0.06);
    }

    .fp-dock-header:active {
      cursor: grabbing;
    }

    .fp-dock-title {
      font-weight: 500;
      font-size: 11px;
      letter-spacing: 0.05em;
      color: rgba(255,255,255,0.5);
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .fp-dock-title-icon {
      width: 8px;
      height: 8px;
      background: rgba(255,255,255,0.25);
      border-radius: 50%;
      flex-shrink: 0;
    }

    .fp-collapse-btn {
      background: none;
      border: none;
      color: rgba(255,255,255,0.25);
      cursor: pointer;
      font-size: 10px;
      padding: 2px 4px;
      border-radius: 3px;
      transition: color 0.15s;
      line-height: 1;
    }

    .fp-collapse-btn:hover {
      color: rgba(255,255,255,0.6);
    }

    .fp-dock-body {
      padding: 8px 10px 10px;
      overflow: hidden;
    }

    .fp-dock-body.fp-collapsed {
      display: none;
    }

    /* Buttons row */
    .fp-btn-row {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }

    .fp-btn {
      background: transparent;
      border: 1px solid rgba(255,255,255,0.1);
      color: rgba(255,255,255,0.55);
      font-family: inherit;
      font-size: 10px;
      padding: 4px 8px;
      border-radius: 3px;
      cursor: pointer;
      transition: border-color 0.15s, color 0.15s;
      white-space: nowrap;
      line-height: 1.2;
      letter-spacing: 0.02em;
    }

    .fp-btn:hover {
      border-color: rgba(255,255,255,0.25);
      color: rgba(255,255,255,0.8);
    }

    .fp-btn:active {
      background: rgba(255,255,255,0.04);
    }

    .fp-btn.fp-btn-active {
      border-color: rgba(255,255,255,0.3);
      color: #fff;
    }

    .fp-btn.fp-btn-danger {
      color: rgba(255,100,100,0.6);
      border-color: rgba(255,100,100,0.15);
    }

    .fp-btn.fp-btn-danger:hover {
      color: rgba(255,100,100,0.85);
      border-color: rgba(255,100,100,0.3);
    }

    /* Slider groups */
    .fp-slider-group {
      margin-bottom: 8px;
    }

    .fp-slider-group:last-child {
      margin-bottom: 0;
    }

    .fp-slider-label {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
      font-size: 10px;
      color: rgba(255,255,255,0.35);
      letter-spacing: 0.03em;
    }

    .fp-slider-value {
      color: rgba(255,255,255,0.55);
      font-variant-numeric: tabular-nums;
      min-width: 28px;
      text-align: right;
    }

    /* Quality segmented control */
    .fp-quality-row {
      display: flex;
      gap: 3px;
      margin-bottom: 10px;
    }

    .fp-quality-btn {
      flex: 1;
      background: transparent;
      border: 1px solid rgba(255,255,255,0.08);
      color: rgba(255,255,255,0.3);
      font-family: inherit;
      font-size: 10px;
      padding: 3px 0;
      border-radius: 3px;
      cursor: pointer;
      transition: border-color 0.15s, color 0.15s;
      text-align: center;
      letter-spacing: 0.03em;
    }

    .fp-quality-btn:hover {
      border-color: rgba(255,255,255,0.2);
      color: rgba(255,255,255,0.6);
    }

    .fp-quality-btn.fp-active {
      border-color: rgba(255,255,255,0.3);
      color: rgba(255,255,255,0.85);
    }

    /* Range input styling */
    input[type="range"].fp-range {
      -webkit-appearance: none;
      appearance: none;
      width: 100%;
      height: 2px;
      background: rgba(255,255,255,0.1);
      border-radius: 1px;
      outline: none;
      cursor: pointer;
    }

    input[type="range"].fp-range::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: rgba(255,255,255,0.5);
      border: none;
      cursor: pointer;
      transition: background 0.15s;
    }

    input[type="range"].fp-range::-webkit-slider-thumb:hover {
      background: rgba(255,255,255,0.75);
    }

    input[type="range"].fp-range::-moz-range-thumb {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: rgba(255,255,255,0.5);
      border: none;
      cursor: pointer;
    }

    /* Section divider */
    .fp-divider {
      height: 1px;
      background: rgba(255,255,255,0.05);
      margin: 8px 0;
    }

    /* Keyboard hint */
    .fp-kbd-hint {
      font-size: 9px;
      color: rgba(255,255,255,0.2);
      text-align: center;
      margin-top: 8px;
      letter-spacing: 0.03em;
    }

    .fp-kbd {
      display: inline-block;
      background: rgba(255,255,255,0.06);
      padding: 1px 4px;
      border-radius: 2px;
      font-family: inherit;
      font-size: 9px;
      margin: 0 1px;
    }
  `;
}
