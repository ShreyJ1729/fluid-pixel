const button = document.getElementById('activate-btn') as HTMLButtonElement;
const deactivateButton = document.getElementById('deactivate-btn') as HTMLButtonElement;
const status = document.getElementById('status') as HTMLDivElement;

// Settings panel toggle
const settingsToggle = document.getElementById('settings-toggle')!;
const settingsBody = document.getElementById('settings-body')!;
const settingsArrow = document.getElementById('settings-arrow')!;

settingsToggle.addEventListener('click', () => {
  const isOpen = settingsBody.classList.toggle('open');
  settingsArrow.classList.toggle('open', isOpen);
});

// Settings definitions
interface SettingDef {
  id: string;
  valueId: string;
  storageKey: string;
  defaultValue: number;
  format: (v: number) => string;
}

const sliderSettings: SettingDef[] = [
  { id: 'brush-strength', valueId: 'brush-strength-val', storageKey: 'brushStrength', defaultValue: 50, format: (v) => v + '%' },
  { id: 'brush-size', valueId: 'brush-size-val', storageKey: 'brushSize', defaultValue: 13, format: (v) => v + '%' },
  { id: 'dye-persistence', valueId: 'dye-persistence-val', storageKey: 'dyePersistence', defaultValue: 100, format: (v) => v + '%' },
  { id: 'velocity-dissipation', valueId: 'velocity-dissipation-val', storageKey: 'velocityDissipation', defaultValue: 98, format: (v) => v + '%' },
  { id: 'curl-strength', valueId: 'curl-strength-val', storageKey: 'curlStrength', defaultValue: 30, format: (v) => String(v) },
  { id: 'pressure-dissipation', valueId: 'pressure-dissipation-val', storageKey: 'pressureDissipation', defaultValue: 80, format: (v) => v + '%' },
];

// Quality buttons
const qualityBtns = document.querySelectorAll<HTMLButtonElement>('.quality-btn');

// Load saved settings
async function loadSettings() {
  const result = await chrome.storage.local.get('fluidSettings');
  const saved = result.fluidSettings || {};

  // Restore quality
  const quality = saved.quality || 'medium';
  qualityBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.quality === quality);
  });

  // Restore sliders
  for (const s of sliderSettings) {
    const input = document.getElementById(s.id) as HTMLInputElement;
    const valueEl = document.getElementById(s.valueId)!;
    const val = saved[s.storageKey] ?? s.defaultValue;
    input.value = String(val);
    valueEl.textContent = s.format(val);
  }
}

async function saveSettings() {
  const activeQuality = document.querySelector('.quality-btn.active') as HTMLButtonElement;
  const settings: Record<string, any> = {
    quality: activeQuality?.dataset.quality || 'medium',
  };
  for (const s of sliderSettings) {
    const input = document.getElementById(s.id) as HTMLInputElement;
    settings[s.storageKey] = parseInt(input.value, 10);
  }
  await chrome.storage.local.set({ fluidSettings: settings });
}

// Wire up quality buttons
qualityBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    qualityBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    saveSettings();
    sendSettingsToContent();
  });
});

// Wire up sliders
for (const s of sliderSettings) {
  const input = document.getElementById(s.id) as HTMLInputElement;
  const valueEl = document.getElementById(s.valueId)!;
  input.addEventListener('input', () => {
    const v = parseInt(input.value, 10);
    valueEl.textContent = s.format(v);
    saveSettings();
    sendSettingsToContent();
  });
}

// Send current settings to the active content script
async function sendSettingsToContent() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    const activeQuality = document.querySelector('.quality-btn.active') as HTMLButtonElement;
    const settings: Record<string, any> = {
      quality: activeQuality?.dataset.quality || 'medium',
    };
    for (const s of sliderSettings) {
      const input = document.getElementById(s.id) as HTMLInputElement;
      settings[s.storageKey] = parseInt(input.value, 10);
    }

    await chrome.tabs.sendMessage(tab.id, {
      action: 'updateSettings',
      settings,
    });
  } catch {
    // Content script may not be active — that's fine
  }
}

// Activate button
button.addEventListener('click', async () => {
  button.disabled = true;
  status.textContent = 'Capturing page...';
  status.classList.remove('error');

  try {
    const response = await chrome.runtime.sendMessage({ action: 'captureTab' });

    if (response?.success) {
      status.textContent = 'Activated!';
      // Send settings after a short delay so content script is ready
      setTimeout(() => sendSettingsToContent(), 500);
      setTimeout(() => window.close(), 800);
    } else {
      status.textContent = response?.error || 'Failed to capture tab';
      status.classList.add('error');
      button.disabled = false;
    }
  } catch (err) {
    status.textContent = err instanceof Error ? err.message : 'Unknown error';
    status.classList.add('error');
    button.disabled = false;
  }
});

// Deactivate button
deactivateButton.addEventListener('click', async () => {
  deactivateButton.disabled = true;
  status.textContent = 'Deactivating...';
  status.classList.remove('error');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');
    await chrome.tabs.sendMessage(tab.id, { action: 'deactivate' });
    status.textContent = 'Deactivated';
    setTimeout(() => window.close(), 500);
  } catch (err) {
    status.textContent = err instanceof Error ? err.message : 'Not active';
    status.classList.add('error');
    deactivateButton.disabled = false;
  }
});

// Load settings on popup open
loadSettings();
