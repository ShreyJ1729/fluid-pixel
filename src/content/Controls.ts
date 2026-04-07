export interface ControlCallbacks {
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onRecapture: () => void;
  onExit: () => void;
  onQualityChange: (preset: 'low' | 'medium' | 'high') => void;
  onBrushStrengthChange: (value: number) => void;
  onBrushSizeChange: (value: number) => void;
  onDyePersistenceChange: (value: number) => void;
  onVelocityDissipationChange: (value: number) => void;
  onCurlStrengthChange: (value: number) => void;
  onPressureDissipationChange: (value: number) => void;
  onSaveFrame: () => void;
}

export class Controls {
  private dock: HTMLDivElement;
  private shadowRoot: ShadowRoot;
  private callbacks: ControlCallbacks;
  private isPaused = false;
  private isCollapsed = false;
  private currentQuality: 'low' | 'medium' | 'high' = 'medium';

  // Drag state
  private isDragging = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  // References for updates
  private pauseBtn!: HTMLButtonElement;
  private qualityBtns: Map<string, HTMLButtonElement> = new Map();
  private body!: HTMLDivElement;
  private collapseBtn!: HTMLButtonElement;

  // Bound handlers for cleanup
  private boundKeyHandler: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseUp: () => void;

  constructor(container: ShadowRoot, callbacks: ControlCallbacks) {
    this.shadowRoot = container;
    this.callbacks = callbacks;

    this.dock = this.buildDock();
    this.shadowRoot.appendChild(this.dock);

    // Keyboard shortcuts
    this.boundKeyHandler = this.handleKeyDown.bind(this);
    document.addEventListener('keydown', this.boundKeyHandler, true);

    // Drag handlers on document
    this.boundMouseMove = this.onDragMove.bind(this);
    this.boundMouseUp = this.onDragEnd.bind(this);
    document.addEventListener('mousemove', this.boundMouseMove);
    document.addEventListener('mouseup', this.boundMouseUp);
  }

  private buildDock(): HTMLDivElement {
    const dock = document.createElement('div');
    dock.className = 'fp-dock';

    // Header
    const header = document.createElement('div');
    header.className = 'fp-dock-header';
    header.addEventListener('mousedown', this.onDragStart.bind(this));

    const title = document.createElement('div');
    title.className = 'fp-dock-title';
    title.innerHTML = '<div class="fp-dock-title-icon"></div>fluid pixel';

    this.collapseBtn = document.createElement('button');
    this.collapseBtn.className = 'fp-collapse-btn';
    this.collapseBtn.textContent = '\u25B2';
    this.collapseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleCollapse();
    });

    header.appendChild(title);
    header.appendChild(this.collapseBtn);
    dock.appendChild(header);

    // Body
    this.body = document.createElement('div');
    this.body.className = 'fp-dock-body';

    // Buttons row
    const btnRow = document.createElement('div');
    btnRow.className = 'fp-btn-row';

    this.pauseBtn = this.createButton('Pause', () => this.togglePause());
    btnRow.appendChild(this.pauseBtn);
    btnRow.appendChild(this.createButton('Reset', () => this.callbacks.onReset()));
    btnRow.appendChild(this.createButton('Recapture', () => this.callbacks.onRecapture()));
    btnRow.appendChild(this.createButton('Save', () => this.callbacks.onSaveFrame()));

    const exitBtn = this.createButton('Exit', () => this.callbacks.onExit());
    exitBtn.classList.add('fp-btn-danger');
    btnRow.appendChild(exitBtn);

    this.body.appendChild(btnRow);

    // Quality selector
    const qualityLabel = document.createElement('div');
    qualityLabel.className = 'fp-slider-label';
    qualityLabel.innerHTML = '<span>Quality</span>';
    this.body.appendChild(qualityLabel);

    const qualityRow = document.createElement('div');
    qualityRow.className = 'fp-quality-row';

    const qualities: Array<{ label: string; value: 'low' | 'medium' | 'high' }> = [
      { label: 'Low', value: 'low' },
      { label: 'Med', value: 'medium' },
      { label: 'High', value: 'high' },
    ];

    for (const q of qualities) {
      const btn = document.createElement('button');
      btn.className = 'fp-quality-btn';
      if (q.value === this.currentQuality) btn.classList.add('fp-active');
      btn.textContent = q.label;
      btn.addEventListener('click', () => {
        this.setQuality(q.value);
        this.callbacks.onQualityChange(q.value);
      });
      this.qualityBtns.set(q.value, btn);
      qualityRow.appendChild(btn);
    }
    this.body.appendChild(qualityRow);

    // Divider
    const div1 = document.createElement('div');
    div1.className = 'fp-divider';
    this.body.appendChild(div1);

    // Sliders
    this.body.appendChild(
      this.createSlider('Brush Strength', 0.5, (v) => this.callbacks.onBrushStrengthChange(v))
    );
    this.body.appendChild(
      this.createSlider('Brush Size', 0.125, (v) => this.callbacks.onBrushSizeChange(v))
    );
    this.body.appendChild(
      this.createSlider('Dye Persistence', 0.8, (v) => this.callbacks.onDyePersistenceChange(v))
    );
    this.body.appendChild(
      this.createSlider('Velocity Decay', 0.9, (v) => this.callbacks.onVelocityDissipationChange(v))
    );
    this.body.appendChild(
      this.createSlider('Turbulence', 0.375, (v) => this.callbacks.onCurlStrengthChange(v * 80))
    );
    this.body.appendChild(
      this.createSlider('Pressure Decay', 0.8, (v) => this.callbacks.onPressureDissipationChange(v))
    );

    // Keyboard hints
    const hints = document.createElement('div');
    hints.className = 'fp-kbd-hint';
    hints.innerHTML =
      '<span class="fp-kbd">P</span> pause ' +
      '<span class="fp-kbd">R</span> reset ' +
      '<span class="fp-kbd">S</span> save ' +
      '<span class="fp-kbd">C</span> recapture ' +
      '<span class="fp-kbd">Esc</span> exit';
    this.body.appendChild(hints);

    dock.appendChild(this.body);
    return dock;
  }

  private createButton(label: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.className = 'fp-btn';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private createSlider(
    label: string,
    defaultValue: number,
    onChange: (v: number) => void
  ): HTMLDivElement {
    const group = document.createElement('div');
    group.className = 'fp-slider-group';

    const labelRow = document.createElement('div');
    labelRow.className = 'fp-slider-label';

    const labelText = document.createElement('span');
    labelText.textContent = label;

    const valueText = document.createElement('span');
    valueText.className = 'fp-slider-value';
    valueText.textContent = Math.round(defaultValue * 100) + '%';

    labelRow.appendChild(labelText);
    labelRow.appendChild(valueText);

    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'fp-range';
    input.min = '0';
    input.max = '100';
    input.value = String(Math.round(defaultValue * 100));

    input.addEventListener('input', () => {
      const v = parseInt(input.value, 10) / 100;
      valueText.textContent = input.value + '%';
      onChange(v);
    });

    // Prevent keyboard shortcuts while interacting with sliders
    input.addEventListener('keydown', (e) => e.stopPropagation());

    group.appendChild(labelRow);
    group.appendChild(input);
    return group;
  }

  private togglePause(): void {
    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.pauseBtn.textContent = 'Resume';
      this.pauseBtn.classList.add('fp-btn-active');
      this.callbacks.onPause();
    } else {
      this.pauseBtn.textContent = 'Pause';
      this.pauseBtn.classList.remove('fp-btn-active');
      this.callbacks.onResume();
    }
  }

  private toggleCollapse(): void {
    this.isCollapsed = !this.isCollapsed;
    if (this.isCollapsed) {
      this.body.classList.add('fp-collapsed');
      this.collapseBtn.textContent = '\u25BC';
    } else {
      this.body.classList.remove('fp-collapsed');
      this.collapseBtn.textContent = '\u25B2';
    }
  }

  private setQuality(preset: 'low' | 'medium' | 'high'): void {
    this.currentQuality = preset;
    this.qualityBtns.forEach((btn, key) => {
      btn.classList.toggle('fp-active', key === preset);
    });
  }

  // --- Drag handling ---
  private onDragStart(e: MouseEvent): void {
    // Ignore if clicking collapse button
    if ((e.target as HTMLElement).closest('.fp-collapse-btn')) return;

    this.isDragging = true;
    const rect = this.dock.getBoundingClientRect();
    this.dragOffsetX = e.clientX - rect.left;
    this.dragOffsetY = e.clientY - rect.top;
    e.preventDefault();
  }

  private onDragMove(e: MouseEvent): void {
    if (!this.isDragging) return;

    const x = e.clientX - this.dragOffsetX;
    const y = e.clientY - this.dragOffsetY;

    // Clamp to viewport
    const maxX = window.innerWidth - this.dock.offsetWidth;
    const maxY = window.innerHeight - this.dock.offsetHeight;

    this.dock.style.left = Math.max(0, Math.min(maxX, x)) + 'px';
    this.dock.style.top = Math.max(0, Math.min(maxY, y)) + 'px';
    this.dock.style.right = 'auto';
  }

  private onDragEnd(): void {
    this.isDragging = false;
  }

  // --- Keyboard shortcuts ---
  private handleKeyDown(e: KeyboardEvent): void {
    // Don't trigger shortcuts when typing in inputs
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }

    switch (e.key.toLowerCase()) {
      case 'p':
        e.preventDefault();
        this.togglePause();
        break;
      case 'r':
        e.preventDefault();
        this.callbacks.onReset();
        break;
      case 's':
        e.preventDefault();
        this.callbacks.onSaveFrame();
        break;
      case 'c':
        e.preventDefault();
        this.callbacks.onRecapture();
        break;
      case 'escape':
        e.preventDefault();
        this.callbacks.onExit();
        break;
    }
  }

  destroy(): void {
    document.removeEventListener('keydown', this.boundKeyHandler, true);
    document.removeEventListener('mousemove', this.boundMouseMove);
    document.removeEventListener('mouseup', this.boundMouseUp);
    this.dock.remove();
  }
}
