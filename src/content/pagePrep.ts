// Page preparation hooks for full-page capture.
// Hides fixed/sticky elements and the Fluid Pixel overlay so a scrolling
// screenshot captures the underlying page cleanly, then restores them.

const originalVisibility = new Map<HTMLElement, string>();
let originalScrollBehavior: string | null = null;
let overlayWasVisible = false;

function getOverlayElement(): HTMLElement | null {
  return document.getElementById('fluid-pixel-overlay');
}

export function prepareForCapture(): void {
  // Hide the Fluid Pixel overlay if present.
  const overlay = getOverlayElement();
  if (overlay) {
    overlayWasVisible = overlay.style.display !== 'none';
    overlay.style.display = 'none';
  }

  // Disable smooth scrolling so programmatic scroll jumps are instant.
  const html = document.documentElement;
  originalScrollBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';

  // Hide all fixed/sticky elements.
  const all = document.querySelectorAll<HTMLElement>('*');
  all.forEach((el) => {
    if (el.id === 'fluid-pixel-overlay') return;
    const pos = window.getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'sticky') {
      originalVisibility.set(el, el.style.visibility);
      el.setAttribute('data-fp-hidden', '1');
      el.style.visibility = 'hidden';
    }
  });
}

export function restoreAfterCapture(): void {
  // Restore visibility of tagged elements (reverse order).
  const entries = Array.from(originalVisibility.entries()).reverse();
  for (const [el, visibility] of entries) {
    el.style.visibility = visibility;
    el.removeAttribute('data-fp-hidden');
  }
  originalVisibility.clear();

  // Restore scroll-behavior.
  if (originalScrollBehavior !== null) {
    document.documentElement.style.scrollBehavior = originalScrollBehavior;
    originalScrollBehavior = null;
  }

  // Show overlay again.
  const overlay = getOverlayElement();
  if (overlay && overlayWasVisible) {
    overlay.style.display = '';
  }
  overlayWasVisible = false;
}
