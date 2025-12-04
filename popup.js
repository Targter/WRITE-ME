// Popup script for saving text

const textInput = document.getElementById('textInput');
const saveBtn = document.getElementById('saveBtn');
const stopBtn = document.getElementById('stopBtn');

// Load saved text
chrome.storage.local.get(['typingText'], (result) => {
  if (result.typingText) {
    textInput.value = result.typingText;
  }
});

// Auto-save on input
textInput.addEventListener('input', () => {
  chrome.storage.local.set({ typingText: textInput.value });
});

// Manual save button
saveBtn.addEventListener('click', () => {
  const text = textInput.value;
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


