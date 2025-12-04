// Overlay script for fullscreen mode
const overlay = document.getElementById('auto-typer-overlay');
const textarea = document.getElementById('auto-typer-textarea');
const saveBtn = document.getElementById('auto-typer-save');
const stopBtn = document.getElementById('auto-typer-stop');
const closeBtn = document.getElementById('auto-typer-close');

// Load saved text
chrome.storage.local.get(['typingText'], (result) => {
  if (result.typingText) {
    textarea.value = result.typingText;
  }
});

// Auto-save on input
textarea.addEventListener('input', () => {
  chrome.storage.local.set({ typingText: textarea.value });
});

// Manual save button
saveBtn.addEventListener('click', () => {
  const text = textarea.value;
  chrome.storage.local.set({ typingText: text }, () => {
    saveBtn.textContent = 'Saved!';
    setTimeout(() => {
      saveBtn.textContent = 'Save Text';
    }, 1000);
  });
});

// Stop typing button
stopBtn.addEventListener('click', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'stopTyping'
      });
      stopBtn.textContent = 'Stopped!';
      setTimeout(() => {
        stopBtn.textContent = 'Stop Typing';
      }, 1000);
    }
  });
});

// Close overlay
function closeOverlay() {
  overlay.style.display = 'none';
}

closeBtn.addEventListener('click', closeOverlay);

// Close on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overlay.style.display !== 'none') {
    closeOverlay();
  }
});

// Close on background click
overlay.addEventListener('click', (e) => {
  if (e.target === overlay) {
    closeOverlay();
  }
});

