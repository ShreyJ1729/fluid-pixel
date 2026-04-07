import { captureFullPage } from './captureFullPage';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'captureTab') {
    handleCapture(sendResponse);
    return true; // keep message channel open for async response
  }
  if (message.action === 'recaptureTab') {
    handleRecapture(sendResponse);
    return true;
  }
});

async function sendToContent(tabId: number, action: string): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { action });
  } catch {
    // Content script may not be wired for this message yet (Unit 5). Tolerate failure.
  }
}

async function handleCapture(sendResponse: (response: unknown) => void) {
  try {
    // Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab?.id) {
      sendResponse({ success: false, error: 'No active tab found' });
      return;
    }

    // Check for restricted pages
    const url = tab.url || '';
    if (
      url.startsWith('chrome://') ||
      url.startsWith('chrome-extension://') ||
      url.startsWith('about:') ||
      url.startsWith('edge://')
    ) {
      sendResponse({ success: false, error: 'Cannot run on browser internal pages' });
      return;
    }

    // Inject the content script first so it can receive prepare/restore messages.
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });

    await sendToContent(tab.id, 'prepareForCapture');

    let dataUrl: string;
    try {
      dataUrl = await captureFullPage(tab.id);
    } finally {
      await sendToContent(tab.id, 'restoreAfterCapture');
    }

    // Send the captured image to the content script
    await chrome.tabs.sendMessage(tab.id, {
      action: 'initFluid',
      imageDataUrl: dataUrl,
    });

    sendResponse({ success: true });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Capture failed';
    console.error('Fluid Pixel capture error:', err);
    sendResponse({ success: false, error: errorMessage });
  }
}

async function handleRecapture(sendResponse: (response: unknown) => void) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      sendResponse({ success: false, error: 'No active tab found' });
      return;
    }

    await sendToContent(tab.id, 'prepareForCapture');

    let dataUrl: string;
    try {
      dataUrl = await captureFullPage(tab.id);
    } finally {
      await sendToContent(tab.id, 'restoreAfterCapture');
    }

    sendResponse({ success: true, imageDataUrl: dataUrl });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Recapture failed';
    console.error('Fluid Pixel recapture error:', err);
    sendResponse({ success: false, error: errorMessage });
  }
}
