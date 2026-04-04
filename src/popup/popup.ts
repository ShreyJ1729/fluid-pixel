const button = document.getElementById('activate-btn') as HTMLButtonElement;
const status = document.getElementById('status') as HTMLDivElement;

button.addEventListener('click', async () => {
  button.disabled = true;
  status.textContent = 'Capturing page...';
  status.classList.remove('error');

  try {
    const response = await chrome.runtime.sendMessage({ action: 'captureTab' });

    if (response?.success) {
      status.textContent = 'Activated!';
      setTimeout(() => window.close(), 500);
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
