import { Overlay } from './overlay';
import { InputHandler } from './InputHandler';
import { Controls, ControlCallbacks } from './Controls';
import { FluidSimulation } from '../simulation/FluidSimulation';
import { prepareForCapture, restoreAfterCapture } from './pagePrep';

// Guard against duplicate content script injection
if ((window as any).__fluidPixelLoaded) {
  // Already loaded — just listen for new initFluid messages
} else {
  (window as any).__fluidPixelLoaded = true;
}

let overlay: Overlay | null = null;
let simulation: FluidSimulation | null = null;
let inputHandler: InputHandler | null = null;
let controls: Controls | null = null;

function getPageDimensions(): { width: number; height: number } {
  const width = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
  const height = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  return { width, height };
}

function handleResize(): void {
  if (!overlay || !simulation) return;
  const { width, height } = getPageDimensions();
  overlay.getCanvas(width, height);
  simulation.resize();
}

function cleanup(): void {
  window.removeEventListener('resize', handleResize);

  controls?.destroy();
  controls = null;

  inputHandler?.destroy();
  inputHandler = null;

  simulation?.destroy();
  simulation = null;

  overlay?.destroy();
  overlay = null;
}


async function recapture(): Promise<void> {
  if (!simulation || !overlay) return;

  overlay.showLoading('Recapturing page...');

  // Temporarily hide the overlay so the screenshot captures the page underneath
  overlay.hide();

  try {
    // Small delay to ensure overlay is hidden before capture
    await new Promise((resolve) => setTimeout(resolve, 100));

    const response = await chrome.runtime.sendMessage({ action: 'recaptureTab' });
    overlay.show();

    if (!response?.success || !response.imageDataUrl) {
      throw new Error(response?.error || 'Recapture failed');
    }

    overlay.setLoadingText('Updating fluid...');
    await simulation.updateImage(response.imageDataUrl);
    overlay.hideLoading();
  } catch (err) {
    overlay.show();
    overlay.hideLoading();
    console.error('[Fluid Pixel] Recapture error:', err);
  }
}

function saveFrame(): void {
  if (!simulation) return;

  try {
    const dataUrl = simulation.saveFrame();
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `fluid-pixel-${Date.now()}.png`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.error('[Fluid Pixel] Save frame error:', err);
  }
}

async function initFluid(imageDataUrl: string): Promise<void> {
  // Clean up any existing instance
  cleanup();

  // Create overlay
  overlay = new Overlay();

  try {
    // Create canvas sized to the full scrollable page
    const { width: pageWidth, height: pageHeight } = getPageDimensions();
    const canvas = overlay.getCanvas(pageWidth, pageHeight);
    simulation = new FluidSimulation(canvas);

    overlay.setLoadingText('Initializing fluid...');
    await simulation.init(imageDataUrl);

    // Set up input handling
    inputHandler = new InputHandler(canvas, simulation);

    // Set up controls
    const callbacks: ControlCallbacks = {
      onPause: () => simulation?.pause(),
      onResume: () => simulation?.resume(),
      onReset: () => simulation?.reset(),
      onRecapture: () => recapture(),
      onExit: () => cleanup(),
      onQualityChange: (preset) => simulation?.setQuality(preset),
      onBrushStrengthChange: (value) => simulation?.setBrushStrength(value),
      onBrushSizeChange: (value) => simulation?.setBrushSize(value),
      onDyePersistenceChange: (value) => simulation?.setDyePersistence(value),
      onVelocityDissipationChange: (value) => simulation?.setVelocityDissipation(value),
      onCurlStrengthChange: (value) => simulation?.setCurlStrength(value),
      onPressureDissipationChange: (value) => simulation?.setPressureDissipation(value),
      onSaveFrame: () => saveFrame(),
    };

    controls = new Controls(overlay.getShadowRoot(), callbacks);

    // Hide loading and show simulation
    overlay.hideLoading();

    // Load saved settings from storage
    await loadAndApplySettings();

    // Handle window resize
    window.addEventListener('resize', handleResize);

    console.log('[Fluid Pixel] Initialized successfully');
  } catch (err) {
    console.error('[Fluid Pixel] Initialization error:', err);
    cleanup();
  }
}

function applySettings(settings: Record<string, any>): void {
  if (!simulation) return;

  if (settings.quality) {
    simulation.setQuality(settings.quality);
  }
  if (settings.brushStrength !== undefined) {
    simulation.setBrushStrength(settings.brushStrength / 100);
  }
  if (settings.brushSize !== undefined) {
    simulation.setBrushSize(settings.brushSize / 100);
  }
  if (settings.dyePersistence !== undefined) {
    simulation.setDyePersistence(settings.dyePersistence / 100);
  }
  if (settings.velocityDissipation !== undefined) {
    simulation.setVelocityDissipation(settings.velocityDissipation / 100);
  }
  if (settings.curlStrength !== undefined) {
    simulation.setCurlStrength(settings.curlStrength);
  }
  if (settings.pressureDissipation !== undefined) {
    simulation.setPressureDissipation(settings.pressureDissipation / 100);
  }
}

async function loadAndApplySettings(): Promise<void> {
  try {
    const result = await chrome.storage.local.get('fluidSettings');
    if (result.fluidSettings) {
      applySettings(result.fluidSettings);
    }
  } catch {
    // Settings not available — use defaults
  }
}

// Listen for messages from service worker
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'initFluid') {
    initFluid(message.imageDataUrl)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: String(err) }));
    return true; // keep channel open for async
  }
  if (message.action === 'updateSettings') {
    applySettings(message.settings);
    sendResponse({ success: true });
  }
  if (message.action === 'deactivate') {
    cleanup();
    sendResponse({ success: true });
  }
  if (message.action === 'prepareForCapture') {
    prepareForCapture();
    sendResponse({ success: true });
  }
  if (message.action === 'restoreAfterCapture') {
    restoreAfterCapture();
    sendResponse({ success: true });
  }
});
