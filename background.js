// Background service worker for handling keyboard shortcuts
console.log('Background script loaded');

// Hide extension icon from toolbar on install/startup
chrome.runtime.onInstalled.addListener(() => {
  hideExtensionIcon();
});

chrome.runtime.onStartup.addListener(() => {
  hideExtensionIcon();
});

// Hide extension icon by setting transparent icon
function hideExtensionIcon() {
  // Remove popup so clicking does nothing
  chrome.action.setPopup({ popup: '' });
  
  // The icon is already transparent (icon.png is now transparent)
  // This makes the extension invisible in the toolbar
  // Users can only access it via Alt+Shift+Q keyboard shortcut
}

// Hide icon on startup
hideExtensionIcon();

// Listen for keyboard shortcut commands
chrome.commands.onCommand.addListener((command) => {
  console.log('Command received:', command);
  if (command === 'show-popup') {
    // Show overlay in active tab (works in fullscreen)
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        const tabId = tabs[0].id;
        chrome.tabs.sendMessage(tabId, {
          action: 'toggleOverlay'
        }).catch(() => {
          // Content script might not be ready, inject it
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['content.js']
          }).then(() => {
            setTimeout(() => {
              chrome.tabs.sendMessage(tabId, {
                action: 'toggleOverlay'
              });
            }, 100);
          });
        });
      }
    });
  } 
  else if (command === 'toggle-typing') {
    // Get text from storage and send toggle command
    chrome.storage.local.get(['typingText'], (result) => {
      if (!result.typingText) {
        console.log('No text saved. Please add text in the extension popup first.');
        return;
      }
      
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (!tabs[0]) {
          console.log('No active tab found');
          return;
        }
        
        const tabId = tabs[0].id;
        
        // Try to send message first
        chrome.tabs.sendMessage(tabId, {
          action: 'toggleTyping',
          text: result.typingText
        }, (response) => {
          // If message fails, inject content script
          if (chrome.runtime.lastError) {
            chrome.scripting.executeScript({
              target: { tabId: tabId },
              files: ['content.js']
            }).then(() => {
              // Wait a bit for script to load, then send message
              setTimeout(() => {
                chrome.tabs.sendMessage(tabId, {
                  action: 'toggleTyping',
                  text: result.typingText
                });
              }, 100);
            }).catch((err) => {
              console.error('Failed to inject content script:', err);
            });
          }
        });
      });
    });
  }
});


