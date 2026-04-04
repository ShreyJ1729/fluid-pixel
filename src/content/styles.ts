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
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      background: #000;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .fp-canvas {
      width: 100%;
      height: 100%;
      display: block;
      cursor: crosshair;
    }

    /* Loading overlay */
    .fp-loading {
      position: absolute;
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
      width: 36px;
      height: 36px;
      border: 3px solid rgba(255,255,255,0.15);
      border-top-color: #6366f1;
      border-radius: 50%;
      animation: fp-spin 0.8s linear infinite;
      margin-bottom: 16px;
    }

    .fp-loading-text {
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 14px;
      color: rgba(255,255,255,0.7);
      letter-spacing: 0.02em;
    }

    @keyframes fp-spin {
      to { transform: rotate(360deg); }
    }

    /* Controls dock */
    .fp-dock {
      position: fixed;
      top: 16px;
      right: 16px;
      width: 260px;
      background: rgba(15, 15, 15, 0.85);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 12px;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 13px;
      color: #fff;
      z-index: 20;
      user-select: none;
      transition: height 0.25s ease, box-shadow 0.2s ease;
      overflow: hidden;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
    }

    .fp-dock:hover {
      box-shadow: 0 8px 40px rgba(0,0,0,0.55);
    }

    .fp-dock-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      cursor: grab;
      border-bottom: 1px solid rgba(255,255,255,0.08);
    }

    .fp-dock-header:active {
      cursor: grabbing;
    }

    .fp-dock-title {
      font-weight: 600;
      font-size: 13px;
      letter-spacing: 0.02em;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .fp-dock-title-icon {
      width: 14px;
      height: 14px;
      background: linear-gradient(135deg, #6366f1, #818cf8);
      border-radius: 3px;
      flex-shrink: 0;
    }

    .fp-collapse-btn {
      background: none;
      border: none;
      color: rgba(255,255,255,0.5);
      cursor: pointer;
      font-size: 12px;
      padding: 2px 6px;
      border-radius: 4px;
      transition: color 0.15s, background 0.15s;
      line-height: 1;
    }

    .fp-collapse-btn:hover {
      color: #fff;
      background: rgba(255,255,255,0.1);
    }

    .fp-dock-body {
      padding: 10px 12px 12px;
      overflow: hidden;
      transition: opacity 0.2s ease;
    }

    .fp-dock-body.fp-collapsed {
      display: none;
    }

    /* Buttons row */
    .fp-btn-row {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
      margin-bottom: 12px;
    }

    .fp-btn {
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(255,255,255,0.08);
      color: #fff;
      font-family: inherit;
      font-size: 11px;
      padding: 5px 10px;
      border-radius: 16px;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s, transform 0.1s;
      white-space: nowrap;
      line-height: 1.2;
    }

    .fp-btn:hover {
      background: rgba(255,255,255,0.15);
      border-color: rgba(255,255,255,0.15);
    }

    .fp-btn:active {
      transform: scale(0.96);
    }

    .fp-btn.fp-btn-active {
      background: rgba(99, 102, 241, 0.35);
      border-color: rgba(99, 102, 241, 0.5);
    }

    .fp-btn.fp-btn-danger {
      color: #f87171;
    }

    .fp-btn.fp-btn-danger:hover {
      background: rgba(248, 113, 113, 0.15);
      border-color: rgba(248, 113, 113, 0.2);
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
      font-size: 11px;
      color: rgba(255,255,255,0.6);
    }

    .fp-slider-value {
      color: rgba(255,255,255,0.8);
      font-variant-numeric: tabular-nums;
      min-width: 32px;
      text-align: right;
    }

    /* Quality segmented control */
    .fp-quality-row {
      display: flex;
      gap: 4px;
      margin-bottom: 12px;
    }

    .fp-quality-btn {
      flex: 1;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.08);
      color: rgba(255,255,255,0.5);
      font-family: inherit;
      font-size: 11px;
      padding: 4px 0;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s;
      text-align: center;
    }

    .fp-quality-btn:hover {
      background: rgba(255,255,255,0.1);
      color: rgba(255,255,255,0.8);
    }

    .fp-quality-btn.fp-active {
      background: rgba(99, 102, 241, 0.3);
      border-color: rgba(99, 102, 241, 0.5);
      color: #fff;
    }

    /* Range input styling */
    input[type="range"].fp-range {
      -webkit-appearance: none;
      appearance: none;
      width: 100%;
      height: 4px;
      background: rgba(255,255,255,0.12);
      border-radius: 2px;
      outline: none;
      cursor: pointer;
    }

    input[type="range"].fp-range::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #6366f1;
      border: 2px solid #fff;
      cursor: pointer;
      transition: transform 0.1s;
      box-shadow: 0 1px 4px rgba(0,0,0,0.3);
    }

    input[type="range"].fp-range::-webkit-slider-thumb:hover {
      transform: scale(1.15);
    }

    input[type="range"].fp-range::-moz-range-thumb {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #6366f1;
      border: 2px solid #fff;
      cursor: pointer;
      box-shadow: 0 1px 4px rgba(0,0,0,0.3);
    }

    /* Section divider */
    .fp-divider {
      height: 1px;
      background: rgba(255,255,255,0.06);
      margin: 10px 0;
    }

    /* Keyboard hint */
    .fp-kbd-hint {
      font-size: 10px;
      color: rgba(255,255,255,0.3);
      text-align: center;
      margin-top: 8px;
    }

    .fp-kbd {
      display: inline-block;
      background: rgba(255,255,255,0.08);
      padding: 1px 5px;
      border-radius: 3px;
      font-family: monospace;
      font-size: 10px;
      margin: 0 1px;
    }
  `;
}
