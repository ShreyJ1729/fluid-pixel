import { Overlay } from './overlay';
import { InputHandler } from './InputHandler';
import { Controls, ControlCallbacks } from './Controls';
import { FluidSimulation } from '../simulation/FluidSimulation';

let overlay: Overlay | null = null;
let simulation: FluidSimulation | null = null;
let inputHandler: InputHandler | null = null;
let controls: Controls | null = null;

function handleResize(): void {
  if (!overlay || !simulation) return;
  overlay.getCanvas(); // updates canvas dimensions to match new window size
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
    const response = await chrome.runtime.sendMessage({ action: 'recaptureTab' });
    if (response?.imageDataUrl) {
      overlay.show();
      overlay.setLoadingText('Updating fluid...');
      await simulation.updateImage(response.imageDataUrl);
      overlay.hideLoading();
    } else {
      overlay.show();
      overlay.hideLoading();
      console.error('[Fluid Pixel] Recapture failed:', response?.error);
    }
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
    // Create canvas and simulation
    const canvas = overlay.getCanvas();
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
      onSaveFrame: () => saveFrame(),
    };

    controls = new Controls(overlay.getShadowRoot(), callbacks);

    // Hide loading and show simulation
    overlay.hideLoading();

    // Handle window resize
    window.addEventListener('resize', handleResize);

    console.log('[Fluid Pixel] Initialized successfully');
  } catch (err) {
    console.error('[Fluid Pixel] Initialization error:', err);
    cleanup();
  }
}

// Listen for messages from service worker
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'initFluid' && message.imageDataUrl) {
    initFluid(message.imageDataUrl)
      .then(() => sendResponse({ success: true }))
      .catch((err) => sendResponse({ success: false, error: String(err) }));
    return true; // keep channel open for async
  }
});
