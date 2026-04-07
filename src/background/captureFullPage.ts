/**
 * Scroll-and-stitch full-page capture.
 *
 * Scrolls a tab through vertical (and if needed horizontal) tiles, captures each
 * visible frame via chrome.tabs.captureVisibleTab, stitches them in an
 * OffscreenCanvas, and returns a PNG data URL of the full page.
 */

interface PageMetrics {
  scrollWidth: number;
  scrollHeight: number;
  clientWidth: number;
  clientHeight: number;
  devicePixelRatio: number;
  originalScrollX: number;
  originalScrollY: number;
}

// Chrome throttles captureVisibleTab to ~2/sec for MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND.
const CAPTURE_THROTTLE_MS = 550;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readPageMetrics(tabId: number): Promise<PageMetrics> {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const el = document.documentElement;
      return {
        scrollWidth: el.scrollWidth,
        scrollHeight: el.scrollHeight,
        clientWidth: el.clientWidth,
        clientHeight: el.clientHeight,
        devicePixelRatio: window.devicePixelRatio || 1,
        originalScrollX: window.scrollX,
        originalScrollY: window.scrollY,
      };
    },
  });
  return result.result as PageMetrics;
}

async function scrollTo(tabId: number, x: number, y: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: (sx: number, sy: number) => {
      window.scrollTo(sx, sy);
      // Force a frame so sticky/fixed elements settle.
      return new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
    },
    args: [x, y],
  });
}

async function blobFromDataUrl(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return await res.blob();
}

export async function captureFullPage(tabId: number): Promise<string> {
  const metrics = await readPageMetrics(tabId);
  const {
    scrollWidth,
    scrollHeight,
    clientWidth,
    clientHeight,
    devicePixelRatio,
    originalScrollX,
    originalScrollY,
  } = metrics;

  const tileW = clientWidth;
  const tileH = clientHeight;
  const cols = Math.max(1, Math.ceil(scrollWidth / tileW));
  const rows = Math.max(1, Math.ceil(scrollHeight / tileH));

  const canvasW = Math.round(scrollWidth * devicePixelRatio);
  const canvasH = Math.round(scrollHeight * devicePixelRatio);

  const canvas = new OffscreenCanvas(canvasW, canvasH);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to get OffscreenCanvas 2D context');

  try {
    let firstCapture = true;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = Math.min(col * tileW, Math.max(0, scrollWidth - tileW));
        const y = Math.min(row * tileH, Math.max(0, scrollHeight - tileH));

        await scrollTo(tabId, x, y);

        if (!firstCapture) {
          await sleep(CAPTURE_THROTTLE_MS);
        }
        firstCapture = false;

        const dataUrl = await chrome.tabs.captureVisibleTab(undefined as unknown as number, {
          format: 'png',
        });

        const blob = await blobFromDataUrl(dataUrl);
        const bitmap = await createImageBitmap(blob);

        // captureVisibleTab returns an image sized to the viewport * DPR.
        // Draw at the tile's position in device pixels.
        const destX = Math.round(x * devicePixelRatio);
        const destY = Math.round(y * devicePixelRatio);
        ctx.drawImage(bitmap, destX, destY);
        bitmap.close();
      }
    }
  } finally {
    // Always restore original scroll position.
    try {
      await scrollTo(tabId, originalScrollX, originalScrollY);
    } catch {
      // ignore
    }
  }

  const outBlob = await canvas.convertToBlob({ type: 'image/png' });
  const buf = await outBlob.arrayBuffer();
  // Encode to base64 data URL without FileReader (not available in SW).
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunk)) as unknown as number[]
    );
  }
  return `data:image/png;base64,${btoa(binary)}`;
}
