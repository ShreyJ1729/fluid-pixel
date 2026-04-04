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

    // Capture the visible tab FIRST (while activeTab permission is fresh)
    const dataUrl = await chrome.tabs.captureVisibleTab(undefined as unknown as number, {
      format: 'png',
      quality: 100,
    });

    // Inject the content script
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    });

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
    // Capture the visible tab and return the data URL directly to the content script
    const dataUrl = await chrome.tabs.captureVisibleTab(undefined as unknown as number, {
      format: 'png',
      quality: 100,
    });

    sendResponse({ success: true, imageDataUrl: dataUrl });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Recapture failed';
    console.error('Fluid Pixel recapture error:', err);
    sendResponse({ success: false, error: errorMessage });
  }
}
