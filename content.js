// Content script for human-like typing simulation
console.log('Auto Typer content script loaded');
let typingInterval = null;
let settingsCheckInterval = null;
let isTyping = false;
let currentText = '';
let currentIndex = 0;

// Prevent context menu from opening during typing
function preventContextMenuHandler(e) {
  if (isTyping) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    return false;
  }
}

// Prevent keyboard shortcuts that open settings/panels during typing
function preventSettingsShortcuts(e) {
  if (isTyping) {
    // CRITICAL: Prevent Tab and Enter from accepting autocomplete suggestions
    // Only allow Tab/Enter if they're actually the next character to type
    const nextChar = currentIndex < currentText.length ? currentText[currentIndex] : null;
    const isTab = e.key === 'Tab' || e.keyCode === 9;
    const isEnter = e.key === 'Enter' || e.keyCode === 13;
    
    if ((isTab || isEnter) && nextChar !== '\t' && nextChar !== '\n' && nextChar !== '\r') {
      // This Tab/Enter is NOT part of the text, prevent it (it would accept autocomplete)
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return false;
    }
    
    // Prevent ALL modifier key combinations during typing
    // This prevents shortcuts like Ctrl+, F1, etc. that open settings
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) {
      // Only prevent if it's NOT our own shortcuts (Ctrl+Shift+Q or Alt+Shift+Q)
      const key = e.key || String.fromCharCode(e.keyCode || e.which);
      const isOurShortcut = ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 'Q' || key === 'q' || e.keyCode === 81)) ||
                            (e.altKey && e.shiftKey && (key === 'Q' || key === 'q' || e.keyCode === 81));
      
      if (!isOurShortcut) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return false;
      }
    }
    
    // Prevent function keys (F1-F12) that might open settings/help
    if (e.keyCode >= 112 && e.keyCode <= 123) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return false;
    }
    
    // Prevent Escape key during typing (might toggle panels)
    if (e.key === 'Escape' || e.keyCode === 27) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return false;
    }
  }
}

// Prevent clicks on settings/panel buttons during typing
function preventSettingsClicks(e) {
  if (isTyping) {
    const target = e.target;
    // Check if clicking on settings-related elements
    if (target && (
      target.classList.contains('ace_settings-btn') ||
      target.closest('.ace_settings-btn') ||
      target.id === 'settings' ||
      target.closest('#settings') ||
      target.getAttribute('title')?.toLowerCase().includes('settings') ||
      target.getAttribute('aria-label')?.toLowerCase().includes('settings')
    )) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return false;
    }
  }
}

// Add global event prevention
document.addEventListener('contextmenu', preventContextMenuHandler, true);
document.addEventListener('keydown', preventSettingsShortcuts, true);
document.addEventListener('keyup', preventSettingsShortcuts, true);
document.addEventListener('click', preventSettingsClicks, true);
document.addEventListener('mousedown', preventSettingsClicks, true);

// Generate random delay with "momentum" to simulate natural typing flow
// Slightly slower and more varied to feel human
let currentTypingSpeed = 140; // Base speed (ms per char, slower overall)
let speedTrend = 0; // Current trend (accelerating/decelerating)

function getRandomDelay() {
  // Update trend occasionally
  if (Math.random() < 0.1) {
    speedTrend = (Math.random() - 0.5) * 14; // Slightly larger drift
  }
  
  // Apply trend to current speed
  currentTypingSpeed += speedTrend;
  
  // Keep speed within human bounds (overall slower range)
  if (currentTypingSpeed < 60) {
    currentTypingSpeed = 60;
    speedTrend = Math.abs(speedTrend); // Bounce back
  }
  if (currentTypingSpeed > 220) {
    currentTypingSpeed = 220;
    speedTrend = -Math.abs(speedTrend); // Bounce back
  }
  
  // Add immediate noise (more variance)
  const noise = (Math.random() - 0.5) * 70;
  let delay = currentTypingSpeed + noise;
  
  // Occasional pauses (thinking/reading)
  if (Math.random() < 0.02) {
    delay += 300 + Math.random() * 400;
  }
  
  return Math.max(20, delay);
}

// Check if we're in a code editor with auto-indentation
function isCodeEditor(element) {
  if (!element) return false;
  
  // Check for known code editor classes/IDs
  const codeEditorSelectors = [
    '.monaco-editor',
    '.ace_editor',
    '.CodeMirror',
    '.cm-editor',
    '[class*="editor"]',
    '[class*="code-editor"]',
    '[id*="editor"]',
    '[id*="code-editor"]'
  ];
  
  // Check if element or its parents match code editor selectors
  let current = element;
  for (let i = 0; i < 10 && current; i++) {
    for (const selector of codeEditorSelectors) {
      if (current.matches && current.matches(selector)) {
        return true;
      }
      if (current.classList) {
        for (const className of Array.from(current.classList)) {
          if (className.toLowerCase().includes('editor') || 
              className.toLowerCase().includes('monaco') ||
              className.toLowerCase().includes('ace') ||
              className.toLowerCase().includes('codemirror')) {
            return true;
          }
        }
      }
    }
    current = current.parentElement;
  }
  
  // Check for global editor instances
  if (window.monaco || window.ace || window.CodeMirror) {
    return true;
  }
  
  return false;
}

// Helper to get the deep active element (handles Shadow DOM and iframes)
function getDeepActiveElement(root = document) {
  let element = root.activeElement;
  
  while (element) {
    if (element.shadowRoot && element.shadowRoot.activeElement) {
      element = element.shadowRoot.activeElement;
      continue;
    }
    if (element.tagName === 'IFRAME' || element.tagName === 'FRAME') {
      try {
        if (element.contentDocument && element.contentDocument.activeElement) {
          element = element.contentDocument.activeElement;
          continue;
        }
      } catch (e) {
        // Cannot access iframe content (cross-origin)
        break;
      }
    }
    break;
  }
  
  return element;
}

// Dispatch keyboard events to simulate real typing (undetectable)
function typeCharacter(char) {
  let activeElement = getDeepActiveElement();
  
  // If no active element or element is not editable, try to find one
  if (!activeElement || (activeElement.tagName !== 'INPUT' && 
      activeElement.tagName !== 'TEXTAREA' && 
      !activeElement.isContentEditable)) {
    // Try to find a contentEditable element or textarea/input
    const editableElements = document.querySelectorAll('textarea, input[type="text"], [contenteditable="true"]');
    if (editableElements.length > 0) {
      activeElement = editableElements[0];
      activeElement.focus();
    } else {
      return false;
    }
  }
  
  // Ensure element is focused
  if (document.activeElement !== activeElement) {
    // activeElement might be in iframe/shadow DOM, so we can't always focus it directly from main doc
    // but try anyway
    try {
      activeElement.focus();
    } catch (e) {}
  }
  
  // Use the correct document context (for iframes)
  const doc = activeElement.ownerDocument || document;
  const win = doc.defaultView || window;
  
  // Handle auto-indentation for code editors
  // Note: Indentation skipping is handled in typeNext() by advancing currentIndex

  const keyCode = getKeyCodeValue(char);
  const key = getKeyName(char);
  const code = getKeyCode(char);
  const isShift = requiresShift(char);

  // Create realistic keyboard events with all properties
  // Set ctrlKey, altKey, metaKey to false, but correctly set shiftKey for chars that need it
  const keydownEvent = new KeyboardEvent('keydown', {
    key: key,
    code: code,
    keyCode: keyCode,
    which: keyCode,
    charCode: 0,
    keyIdentifier: keyCode > 0 ? 'U+00' + keyCode.toString(16).toUpperCase().padStart(2, '0') : undefined,
    bubbles: true,
    cancelable: true,
    view: win,
    detail: 0,
    ctrlKey: false,
    shiftKey: isShift,
    altKey: false,
    metaKey: false
  });

  const keypressEvent = new KeyboardEvent('keypress', {
    key: key,
    code: code,
    keyCode: keyCode,
    which: keyCode,
    charCode: char.charCodeAt(0),
    bubbles: true,
    cancelable: true,
    view: win,
    detail: 0,
    ctrlKey: false,
    shiftKey: isShift,
    altKey: false,
    metaKey: false
  });

  const keyupEvent = new KeyboardEvent('keyup', {
    key: key,
    code: code,
    keyCode: keyCode,
    which: keyCode,
    charCode: 0,
    bubbles: true,
    cancelable: true,
    view: win,
    detail: 0,
    ctrlKey: false,
    shiftKey: isShift,
    altKey: false,
    metaKey: false
  });

  // Dispatch keydown first
  const keydownPrevented = !activeElement.dispatchEvent(keydownEvent);
  
  // Always try to insert character (some editors prevent default but still allow insertion)
  let inserted = false;
  
  // Insert the character regardless of keydown prevention
  {
    
    // Insert the character directly first (more reliable)
    if (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA') {
      const start = activeElement.selectionStart;
      const end = activeElement.selectionEnd;
      const value = activeElement.value;
      const beforeValue = value;
      
      // Insert character
      activeElement.value = value.substring(0, start) + char + value.substring(end);
      activeElement.selectionStart = activeElement.selectionEnd = start + 1;
      
      // Verify character was inserted
      inserted = activeElement.value.length === beforeValue.length + 1 && 
                 activeElement.value.substring(start, start + 1) === char;
      
      if (inserted) {
        // Trigger input and change events
        const inputEvent = new Event('input', { bubbles: true, cancelable: false });
        activeElement.dispatchEvent(inputEvent);
        
        // Also trigger beforeinput for modern sites
        if (typeof InputEvent !== 'undefined') {
          const beforeInputEvent = new InputEvent('beforeinput', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertText',
            data: char
          });
          activeElement.dispatchEvent(beforeInputEvent);
        }
      }
    } else if (activeElement.isContentEditable) {
      // For contentEditable, use manual insertion for guaranteed synchronous behavior
      // CRITICAL: Get content before insertion to verify character was added
      const beforeContent = activeElement.innerText || activeElement.textContent || '';
      const beforeLength = beforeContent.length;
      
      const selection = win.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        
        // Delete any selected content
        range.deleteContents();
        
        // Insert the character synchronously
        const textNode = doc.createTextNode(char);
        range.insertNode(textNode);
        
        // Move cursor after inserted character
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        selection.removeAllRanges();
        selection.addRange(range);
        
        // CRITICAL: Verify insertion synchronously before returning
        // Read DOM immediately to ensure character is there
        const afterContent = activeElement.innerText || activeElement.textContent || '';
        const afterLength = afterContent.length;
        
        // Character must be inserted immediately (synchronous DOM operation)
        // Relaxed verification: If length increased or content changed, assume success
        // Some editors might modify content immediately (e.g., formatting), so exact match might fail
        inserted = afterLength > beforeLength || afterContent !== beforeContent;
        
        // Fallback: If manual DOM manipulation succeeded without error, trust it
        if (!inserted) {
           inserted = true;
        }
      } else {
        // No selection - try to insert at end
        const textNode = doc.createTextNode(char);
        activeElement.appendChild(textNode);
        inserted = true;
      }
      
      if (inserted) {
        // Trigger input event for contentEditable AFTER insertion
        const inputEvent = new Event('input', { bubbles: true });
        activeElement.dispatchEvent(inputEvent);
        
        // Also trigger beforeinput for modern editors
        if (typeof InputEvent !== 'undefined') {
          const beforeInputEvent = new InputEvent('beforeinput', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertText',
            data: char
          });
          activeElement.dispatchEvent(beforeInputEvent);
        }
      }
    }
    
    // Dispatch keypress immediately
    // CRITICAL: Dispatch these AFTER insertion to maintain proper event order
    if (inserted) {
      activeElement.dispatchEvent(keypressEvent);
      
      // Simulate key hold time: Dispatch keyup after a small random delay
      // This mimics physical key release lagging behind press
      const holdTime = 30 + Math.random() * 50; // 30-80ms hold time
      setTimeout(() => {
        activeElement.dispatchEvent(keyupEvent);
      }, holdTime);
      
      // Close autocomplete popups asynchronously (don't block)
      setTimeout(() => {
        closeAutocompletePopups();
      }, 10);
    }
  }
  
  // CRITICAL: Return synchronously - character insertion must be complete
  // This ensures characters are typed in the correct order
  return inserted;
}

// Close autocomplete/autosuggestion popups
function closeAutocompletePopups() {
  try {
    // Common autocomplete selectors for various IDEs/editors
    const autocompleteSelectors = [
      '.autocomplete-suggestions',
      '.autocomplete-popup',
      '.suggestions',
      '.suggestion-popup',
      '.monaco-editor .suggest-widget',
      '.monaco-editor .suggest-details',
      '.ace_autocomplete',
      '.ace_autocomplete .ace_line',
      '[class*="autocomplete"]',
      '[class*="suggestion"]',
      '[id*="autocomplete"]',
      '[id*="suggestion"]',
      '.CodeMirror-hints',
      '.cm-tooltip-autocomplete',
      '.suggest-box',
      '.autocomplete-menu',
      '.intellisense-menu'
    ];
    
    autocompleteSelectors.forEach(selector => {
      try {
        const popups = document.querySelectorAll(selector);
        popups.forEach(popup => {
          if (popup && popup.style) {
            popup.style.display = 'none';
            popup.style.visibility = 'hidden';
            popup.style.opacity = '0';
            popup.style.pointerEvents = 'none';
          }
          // Also try to remove from DOM
          try {
            if (popup.parentNode) {
              popup.remove();
            }
          } catch (e) {
            // Ignore removal errors
          }
        });
      } catch (e) {
        // Ignore errors for individual selectors
      }
    });
    
    // For Monaco Editor specifically
    if (window.monaco) {
      try {
        const editors = document.querySelectorAll('.monaco-editor');
        editors.forEach(editor => {
          const widget = editor.querySelector('.suggest-widget');
          if (widget) {
            widget.style.display = 'none';
            widget.style.visibility = 'hidden';
            widget.style.opacity = '0';
          }
        });
      } catch (e) {
        // Ignore errors
      }
    }
    
    // For Ace Editor specifically
    if (window.ace) {
      try {
        const autocomplete = document.querySelector('.ace_autocomplete');
        if (autocomplete) {
          autocomplete.style.display = 'none';
          autocomplete.style.visibility = 'hidden';
          autocomplete.style.opacity = '0';
        }
      } catch (e) {
        // Ignore errors
      }
    }
    
    // For CodeMirror
    if (window.CodeMirror) {
      try {
        const hints = document.querySelectorAll('.CodeMirror-hints');
        hints.forEach(hint => {
          hint.style.display = 'none';
          hint.style.visibility = 'hidden';
        });
      } catch (e) {
        // Ignore errors
      }
    }
  } catch (e) {
    // Ignore errors
  }
}

// Get key name for keyboard events
function getKeyName(char) {
  if (char === '\n' || char === '\r') return 'Enter';
  if (char === '\t') return 'Tab';
  if (char === ' ') return ' ';
  return char;
}

// Check if character requires shift key
function requiresShift(char) {
  const shiftChars = '~!@#$%^&*()_+{}|:"<>?ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return shiftChars.includes(char);
}

// Get proper keyCode for special characters (US Keyboard layout)
function getRealKeyCode(char) {
  const charCodeMap = {
    ' ': 32, '\n': 13, '\r': 13, '\t': 9,
    '0': 48, '1': 49, '2': 50, '3': 51, '4': 52, '5': 53, '6': 54, '7': 55, '8': 56, '9': 57,
    'a': 65, 'b': 66, 'c': 67, 'd': 68, 'e': 69, 'f': 70, 'g': 71, 'h': 72, 'i': 73, 'j': 74,
    'k': 75, 'l': 76, 'm': 77, 'n': 78, 'o': 79, 'p': 80, 'q': 81, 'r': 82, 's': 83, 't': 84,
    'u': 85, 'v': 86, 'w': 87, 'x': 88, 'y': 89, 'z': 90,
    ';': 186, '=': 187, ',': 188, '-': 189, '.': 190, '/': 191, '`': 192, '[': 219, '\\': 220, ']': 221, "'": 222,
    // Shift mappings
    ')': 48, '!': 49, '@': 50, '#': 51, '$': 52, '%': 53, '^': 54, '&': 55, '*': 56, '(': 57,
    'A': 65, 'B': 66, 'C': 67, 'D': 68, 'E': 69, 'F': 70, 'G': 71, 'H': 72, 'I': 73, 'J': 74,
    'K': 75, 'L': 76, 'M': 77, 'N': 78, 'O': 79, 'P': 80, 'Q': 81, 'R': 82, 'S': 83, 'T': 84,
    'U': 85, 'V': 86, 'W': 87, 'X': 88, 'Y': 89, 'Z': 90,
    ':': 186, '+': 187, '<': 188, '_': 189, '>': 190, '?': 191, '~': 192, '{': 219, '|': 220, '}': 221, '"': 222
  };
  return charCodeMap[char] || char.toUpperCase().charCodeAt(0);
}

// Get nearby keys for realistic typo simulation (QWERTY layout)
function getNearbyKey(char) {
  const nearbyMap = {
    'q': 'wsa', 'w': 'qeas', 'e': 'wrsd', 'r': 'etdf', 't': 'ryfg', 'y': 'tugh', 'u': 'yijh', 'i': 'uokj', 'o': 'iplk', 'p': 'ol',
    'a': 'qwsz', 's': 'weadzx', 'd': 'ersfcx', 'f': 'rtgvcd', 'g': 'tyhbvf', 'h': 'yujnbg', 'j': 'uikmnh', 'k': 'iolmj', 'l': 'opk',
    'z': 'asx', 'x': 'sdzc', 'c': 'dfxv', 'v': 'fgcb', 'b': 'ghvn', 'n': 'hjbm', 'm': 'jkn',
    '1': '2q', '2': '13qw', '3': '24we', '4': '35er', '5': '46rt', '6': '57ty', '7': '68yu', '8': '79ui', '9': '80io', '0': '9op',
    '-': '0=', '=': '-', '[': 'p]', ']': '[\\', '\\': ']', ';': 'l\'', '\'': ';', ',': 'm.', '.': ',/', '/': '.;'
  };
  
  const lowerChar = char.toLowerCase();
  const neighbors = nearbyMap[lowerChar];
  
  if (neighbors) {
    const randomNeighbor = neighbors[Math.floor(Math.random() * neighbors.length)];
    // Preserve case
    return char === char.toUpperCase() ? randomNeighbor.toUpperCase() : randomNeighbor;
  }
  
  // If no mapping (symbols/spaces), just return a random alphanumeric
  const randoms = 'abcdefghijklmnopqrstuvwxyz';
  return randoms[Math.floor(Math.random() * randoms.length)];
}

// Get key code for special characters
function getKeyCode(char) {
  if (char === '\n' || char === '\r') return 'Enter';
  if (char === '\t') return 'Tab';
  if (char === ' ') return 'Space';
  
  // Map special chars to their physical keys (US Layout)
  const specialMap = {
    '!': 'Digit1', '@': 'Digit2', '#': 'Digit3', '$': 'Digit4', '%': 'Digit5', 
    '^': 'Digit6', '&': 'Digit7', '*': 'Digit8', '(': 'Digit9', ')': 'Digit0',
    '-': 'Minus', '_': 'Minus', '=': 'Equal', '+': 'Equal',
    '[': 'BracketLeft', '{': 'BracketLeft', ']': 'BracketRight', '}': 'BracketRight',
    '\\': 'Backslash', '|': 'Backslash', ';': 'Semicolon', ':': 'Semicolon',
    "'": 'Quote', '"': 'Quote', ',': 'Comma', '<': 'Comma',
    '.': 'Period', '>': 'Period', '/': 'Slash', '?': 'Slash',
    '`': 'Backquote', '~': 'Backquote'
  };
  
  if (specialMap[char]) return specialMap[char];
  
  // For regular characters, return proper key code
  if (char.length === 1) {
    const upper = char.toUpperCase();
    if (upper >= 'A' && upper <= 'Z') {
      return `Key${upper}`;
    } else if (upper >= '0' && upper <= '9') {
      return `Digit${upper}`;
    }
  }
  return char;
}

// Get keyCode value (deprecated but some sites still use it)
function getKeyCodeValue(char) {
  return getRealKeyCode(char);
}

// Close settings panels that might open during typing
function closeSettingsPanels() {
  // Close Ace Editor settings panel
  try {
    // Try multiple selectors for Ace Editor settings
    const settingsSelectors = [
      '.ace_settings-menu',
      '#ace_settingsmenu',
      '.ace_optionsMenuEntry',
      '[class*="settings"]',
      '[id*="settings"]'
    ];
    
    settingsSelectors.forEach(selector => {
      const panels = document.querySelectorAll(selector);
      panels.forEach(panel => {
        if (panel && panel.style && panel.style.display !== 'none') {
          panel.style.display = 'none';
          panel.style.visibility = 'hidden';
        }
      });
    });
    
    // Also try to trigger close if there's a close method
    if (window.ace && window.ace.config && window.ace.config.set) {
      // Try to close settings programmatically
      try {
        const editor = document.querySelector('.ace_editor');
        if (editor && editor.env && editor.env.editor) {
          // Hide settings if visible
          const settingsBtn = document.querySelector('.ace_settings-btn');
          if (settingsBtn && settingsBtn.classList.contains('active')) {
            settingsBtn.click();
          }
        }
      } catch (e) {
        // Ignore errors
      }
    }
  } catch (e) {
    // Ignore errors
  }
}

// Start typing the text (or resume from where it stopped)
function startTyping(text) {
  if (isTyping) {
    stopTyping();
  }
  
  // Close any open settings panels and autocomplete popups
  closeSettingsPanels();
  closeAutocompletePopups();
  
  // If text changed, reset position; otherwise resume from currentIndex
  if (currentText !== text) {
    currentText = text;
    currentIndex = 0;
  }
  // If same text, keep currentIndex (resume from where we stopped)
  
  isTyping = true;
  
  // Set up interval to check and close settings panels periodically
  if (settingsCheckInterval) {
    clearInterval(settingsCheckInterval);
  }
  settingsCheckInterval = setInterval(() => {
    if (isTyping) {
      closeSettingsPanels();
      closeAutocompletePopups(); // Also close autocomplete popups
    } else {
      clearInterval(settingsCheckInterval);
      settingsCheckInterval = null;
    }
  }, 50); // Check more frequently to catch autocomplete popups quickly
  
  function typeNext() {
    // CRITICAL: Clear any pending timeout to prevent multiple characters being processed simultaneously
    // This ensures only one character is typed at a time, maintaining correct order
    if (typingInterval) {
      clearTimeout(typingInterval);
      typingInterval = null;
    }
    
    if (!isTyping || currentIndex >= currentText.length) {
      // Typing completed - reset index for next time
      if (currentIndex >= currentText.length) {
        currentIndex = 0;
      }
      stopTyping();
      return;
    }
    
    const activeElement = getDeepActiveElement();
    const isEditor = activeElement && isCodeEditor(activeElement);
    
    const char = currentText[currentIndex];
    const isNewline = char === '\n' || char === '\r';
    
    // Handle newlines in code editors with auto-indentation
    if (isNewline && isEditor && currentIndex + 1 < currentText.length) {
      // Look ahead to count spaces/tabs after the newline
      let indentCount = 0;
      let lookAheadIndex = currentIndex + 1;
      
      // Skip \r if present (handle \r\n)
      if (char === '\r' && lookAheadIndex < currentText.length && currentText[lookAheadIndex] === '\n') {
        lookAheadIndex++;
      }
      
      // Count ONLY consecutive spaces/tabs immediately after newline
      while (lookAheadIndex < currentText.length && indentCount < 20) {
        const nextChar = currentText[lookAheadIndex];
        if (nextChar === ' ' || nextChar === '\t') {
          indentCount++;
          lookAheadIndex++;
        } else {
          // Stop at first non-whitespace character
          break;
        }
      }
      
      // Type the newline
      const typed = typeCharacter(char);
      
      if (typed) {
        currentIndex++;
        
        // Handle \r\n case - type \n if needed
        if (char === '\r' && currentIndex < currentText.length && currentText[currentIndex] === '\n') {
          const newlineTyped = typeCharacter('\n');
          if (newlineTyped) {
            currentIndex++;
          } else {
            // Retry \n
            setTimeout(() => {
              if (isTyping && currentIndex < currentText.length && currentText[currentIndex] === '\n') {
                const retryTyped = typeCharacter('\n');
                if (retryTyped) {
                  currentIndex++;
                }
              }
              const delay = getRandomDelay();
              typingInterval = setTimeout(typeNext, delay);
            }, 50);
            return;
          }
        }
        
        // If there's indentation after newline, skip it (IDE will auto-indent)
        if (indentCount > 0 && indentCount <= 20) {
          // Wait for IDE to auto-indent, then skip matching spaces/tabs
          setTimeout(() => {
            if (!isTyping || currentIndex >= currentText.length) return;
            
            // Verify the next characters are still spaces/tabs (haven't been typed yet)
            let verifyIndex = currentIndex;
            let verifiedCount = 0;
            
            // Count consecutive spaces/tabs starting from currentIndex
            while (verifyIndex < currentText.length && verifiedCount < indentCount) {
              const verifyChar = currentText[verifyIndex];
              if (verifyChar === ' ' || verifyChar === '\t') {
                verifiedCount++;
                verifyIndex++;
              } else {
                // Found non-whitespace - stop verification
                break;
              }
            }
            
            // Only skip if:
            // 1. We verified the exact number of spaces/tabs
            // 2. The character after indentation is NOT whitespace (it's actual code)
            const nextCharAfterIndent = verifyIndex < currentText.length ? currentText[verifyIndex] : null;
            const isActualCode = nextCharAfterIndent && 
                                 nextCharAfterIndent !== ' ' && 
                                 nextCharAfterIndent !== '\t' && 
                                 nextCharAfterIndent !== '\n' && 
                                 nextCharAfterIndent !== '\r';
            
            if (verifiedCount === indentCount && isActualCode) {
              // Safe to skip - verified these are indentation characters followed by code
              currentIndex += indentCount;
            }
            // Continue typing (even if we didn't skip, continue normally)
            const delay = getRandomDelay();
            typingInterval = setTimeout(typeNext, delay);
          }, 100); // Wait 100ms for IDE to auto-indent
          return;
        } else {
          // No indentation to skip, continue normally
          const delay = getRandomDelay();
          typingInterval = setTimeout(typeNext, delay);
        }
      } else {
        // If newline insertion failed, retry
        setTimeout(() => {
          if (isTyping && currentIndex < currentText.length) {
            const retryTyped = typeCharacter(currentText[currentIndex]);
            if (retryTyped) {
              currentIndex++;
              const delay = getRandomDelay();
              typingInterval = setTimeout(typeNext, delay);
            } else {
              console.warn('Failed to insert newline at index', currentIndex);
              stopTyping();
            }
          }
        }, 50);
      }
      return;
    }
    
    // Normal character typing (not a newline, or not in editor, or no indentation to skip)
    // CRITICAL: typeCharacter must complete synchronously before moving to next character
    // This ensures characters are typed in the correct order (e.g., 'R' before '(' before ')')
    const typed = typeCharacter(char);
    
    if (typed) {
      // Character was inserted successfully - advance index ONLY after confirmation
      // CRITICAL: Don't advance until we're 100% sure the character is inserted
      currentIndex++;
      
      // Schedule next character AFTER current one is fully inserted and verified
      // Use a small delay to ensure DOM is updated and editor has processed the character
      const delay = getRandomDelay();
      // Ensure minimum delay to prevent race conditions and maintain order
      const minDelay = Math.max(delay, 20); // Increased to 20ms for better reliability
      typingInterval = setTimeout(typeNext, minDelay);
    } else {
      // If character insertion failed, retry multiple times
      let retryCount = 0;
      const maxRetries = 3;
      
      const retryInsert = () => {
        if (!isTyping || currentIndex >= currentText.length) return;
        
        const retryChar = currentText[currentIndex];
        const retryTyped = typeCharacter(retryChar);
        
        if (retryTyped) {
          // Character inserted - advance index immediately
          currentIndex++;
          const delay = getRandomDelay();
          const minDelay = Math.max(delay, 15);
          typingInterval = setTimeout(typeNext, minDelay);
        } else {
          retryCount++;
          if (retryCount < maxRetries) {
            setTimeout(retryInsert, 100 * retryCount);
          } else {
            console.warn('Failed to insert character at index', currentIndex, 'after', maxRetries, 'retries - continuing');
            currentIndex++; // Skip to avoid infinite loop
            const delay = getRandomDelay();
            const minDelay = Math.max(delay, 15);
            typingInterval = setTimeout(typeNext, minDelay);
          }
        }
      };
      
      setTimeout(retryInsert, 50);
    }
  }
  
  // Start typing with initial delay
  typingInterval = setTimeout(typeNext, getRandomDelay());
}

// Helper to get an adjacent key for typo simulation (QWERTY layout)
function getAdjacentChar(char) {
  const adjacencyMap = {
    'q': 'wa', 'w': 'qse', 'e': 'wrd', 'r': 'etf', 't': 'ryg', 'y': 'tuh', 'u': 'yij', 'i': 'uok', 'o': 'ipl', 'p': 'o[',
    'a': 'qwsz', 's': 'awedxz', 'd': 'serfcx', 'f': 'drtgv', 'g': 'ftyhb', 'h': 'gyujn', 'j': 'huikm', 'k': 'jiol,', 'l': 'kop;.',
    'z': 'asx', 'x': 'zsdc', 'c': 'xdfv', 'v': 'cfgb', 'b': 'vghn', 'n': 'bhjm', 'm': 'njk',
    '1': '2q', '2': '13wq', '3': '24ew', '4': '35re', '5': '46tr', '6': '57yt', '7': '68uy', '8': '79iu', '9': '80oi', '0': '9-po',
    '-': '0=', '=': '-',
    '[': 'p]', ']': '[\\', '\\': ']', ';': 'l\'', '\'': ';', ',': 'm.', '.': ',/', '/': '.'
  };
  
  const lower = char.toLowerCase();
  if (adjacencyMap[lower]) {
    const adjacent = adjacencyMap[lower];
    const wrong = adjacent[Math.floor(Math.random() * adjacent.length)];
    return char === lower ? wrong : wrong.toUpperCase();
  }
  return char; // No adjacent found, return same (no typo)
}

// Toggle typing - start if stopped, stop if started (resumes from where it stopped)
function toggleTyping(text) {
  if (isTyping) {
    console.log('Stopping typing at position', currentIndex);
    stopTyping();
  } else {
    if (currentIndex > 0 && currentText === text) {
      console.log('Resuming typing from position', currentIndex);
    } else {
      console.log('Starting typing from beginning');
    }
    startTyping(text);
  }
}

// Stop typing immediately (preserves currentIndex for resume)
function stopTyping() {
  isTyping = false;
  if (typingInterval) {
    clearTimeout(typingInterval);
    typingInterval = null;
  }
  if (settingsCheckInterval) {
    clearInterval(settingsCheckInterval);
    settingsCheckInterval = null;
  }
  // Don't reset currentIndex - allows resuming from where we stopped
}

// Show/hide overlay panel (works in fullscreen) - COMPLETELY ISOLATED AND UNDETECTABLE
function showOverlay() {
  // Remove existing overlay if any
  const existing = document.getElementById('auto-typer-overlay-host');
  if (existing) {
    existing.remove();
  }
  
  // Check if in fullscreen mode
  const isFullscreen = document.fullscreenElement || 
                       document.webkitFullscreenElement || 
                       document.mozFullScreenElement || 
                       document.msFullscreenElement ||
                       (window.innerHeight === screen.height && window.innerWidth === screen.width);
  
  // Create host element with Shadow DOM for complete isolation
  const host = document.createElement('div');
  host.id = 'auto-typer-overlay-host';
  host.style.cssText = `
    all: initial !important;
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 100% !important;
    height: 100% !important;
    z-index: 2147483647 !important;
    pointer-events: none !important;
    isolation: isolate !important;
    contain: layout style paint !important;
  `;
  
  // Create Shadow DOM for complete isolation from page
  const shadowRoot = host.attachShadow({ mode: 'closed' });
  
  // Create overlay container inside shadow DOM
  const overlay = document.createElement('div');
  overlay.id = 'auto-typer-overlay';
  if (isFullscreen) {
    overlay.setAttribute('data-fullscreen', 'true');
  }
  
  // Create panel HTML
  overlay.innerHTML = `
    <div id="auto-typer-panel">
      <div id="auto-typer-header">
        <h1 id="auto-typer-title">Human-Like Auto Typer</h1>
        <button id="auto-typer-close">✕ Close</button>
      </div>
      <textarea id="auto-typer-textarea" placeholder="Paste your text or code here... It will be typed exactly as provided, with no modifications."></textarea>
      <div id="auto-typer-info" style="text-align: center; margin-top: 15px;">
        <small style="opacity: 0.7; font-style: italic;">Developed by Frosty</small>
      </div>
    </div>
  `;
  
  // Add completely isolated styles inside Shadow DOM
  const style = document.createElement('style');
  style.textContent = `
    :host {
      all: initial !important;
      isolation: isolate !important;
      contain: layout style paint !important;
    }
    #auto-typer-overlay {
      all: initial !important;
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 100% !important;
      background: transparent !important;
      display: flex !important;
      justify-content: center !important;
      align-items: center !important;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
      pointer-events: none !important;
      isolation: isolate !important;
      contain: layout style paint !important;
    }
    #auto-typer-panel {
      all: initial !important;
      background: rgba(20, 20, 20, 0.95) !important;
      backdrop-filter: blur(10px) !important;
      -webkit-backdrop-filter: blur(10px) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      border-radius: 12px !important;
      padding: 24px !important;
      width: 90% !important;
      max-width: 600px !important;
      max-height: 90vh !important;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05) inset !important;
      display: flex !important;
      flex-direction: column !important;
      pointer-events: auto !important;
      opacity: 0.98 !important;
      transition: opacity 0.2s ease !important;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important;
      isolation: isolate !important;
      contain: layout style paint !important;
    }
    #auto-typer-panel:hover {
      opacity: 1 !important;
    }
    #auto-typer-overlay[data-fullscreen="true"] {
      justify-content: flex-end !important;
      align-items: flex-end !important;
      padding: 20px !important;
    }
    #auto-typer-overlay[data-fullscreen="true"] #auto-typer-panel {
      width: auto !important;
      max-width: 450px !important;
      min-width: 350px !important;
      max-height: 70vh !important;
      opacity: 0.85 !important;
      padding: 18px !important;
      transform: scale(0.95) !important;
      transition: all 0.3s ease !important;
    }
    #auto-typer-overlay[data-fullscreen="true"] #auto-typer-panel:hover {
      opacity: 0.98 !important;
      transform: scale(1) !important;
    }
    #auto-typer-overlay[data-fullscreen="true"] #auto-typer-textarea {
      min-height: 200px !important;
      font-size: 12px !important;
    }
    #auto-typer-overlay[data-fullscreen="true"] #auto-typer-title {
      font-size: 16px !important;
    }
    #auto-typer-overlay[data-fullscreen="true"] #auto-typer-info {
      font-size: 10px !important;
      padding: 10px !important;
    }
    #auto-typer-header {
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      margin-bottom: 20px !important;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1) !important;
      padding-bottom: 15px !important;
    }
    #auto-typer-title {
      margin: 0 !important;
      font-size: 18px !important;
      font-weight: 600 !important;
      color: #ffffff !important;
      letter-spacing: 0.5px !important;
    }
    #auto-typer-close {
      background: rgba(255, 255, 255, 0.1) !important;
      color: #ffffff !important;
      border: 1px solid rgba(255, 255, 255, 0.2) !important;
      border-radius: 6px !important;
      padding: 6px 14px !important;
      cursor: pointer !important;
      font-size: 13px !important;
      transition: all 0.2s ease !important;
    }
    #auto-typer-close:hover {
      background: rgba(255, 255, 255, 0.2) !important;
      border-color: rgba(255, 255, 255, 0.3) !important;
    }
    #auto-typer-textarea {
      width: 100% !important;
      min-height: 300px !important;
      padding: 12px !important;
      background: rgba(0, 0, 0, 0.4) !important;
      border: 1px solid rgba(255, 255, 255, 0.15) !important;
      border-radius: 8px !important;
      font-family: 'Courier New', monospace !important;
      font-size: 13px !important;
      color: #e0e0e0 !important;
      resize: vertical !important;
      box-sizing: border-box !important;
      margin-bottom: 15px !important;
      transition: all 0.2s ease !important;
    }
    #auto-typer-textarea::placeholder {
      color: rgba(255, 255, 255, 0.4) !important;
    }
    #auto-typer-textarea:focus {
      outline: none !important;
      border-color: rgba(255, 255, 255, 0.3) !important;
      background: rgba(0, 0, 0, 0.5) !important;
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.1) !important;
    }
    #auto-typer-info {
      margin-top: 15px !important;
      padding: 12px !important;
      background: rgba(0, 0, 0, 0.3) !important;
      border: 1px solid rgba(255, 255, 255, 0.1) !important;
      border-radius: 6px !important;
      font-size: 11px !important;
      color: rgba(255, 255, 255, 0.6) !important;
      line-height: 1.6 !important;
    }
    #auto-typer-info strong {
      color: rgba(255, 255, 255, 0.9) !important;
    }
    .auto-typer-shortcut {
      background: rgba(255, 255, 255, 0.15) !important;
      padding: 3px 8px !important;
      border-radius: 4px !important;
      font-family: 'Courier New', monospace !important;
      font-size: 11px !important;
      color: #ffffff !important;
      border: 1px solid rgba(255, 255, 255, 0.2) !important;
    }
  `;
  
  shadowRoot.appendChild(style);
  shadowRoot.appendChild(overlay);
  
  // Prevent all events from bubbling to page (but allow internal events and extension shortcuts)
  const stopPropagation = (e) => {
    // Don't stop events from the panel itself
    if (e.target.closest('#auto-typer-panel')) {
      return; // Allow panel events to work normally
    }
    // Don't stop extension shortcuts (Ctrl+Shift+Q, Alt+Shift+Q)
    if (e.key === 'Q' && (e.ctrlKey || e.metaKey) && e.shiftKey) {
      return; // Allow typing toggle shortcut
    }
    if (e.key === 'Q' && e.altKey && e.shiftKey) {
      return; // Allow overlay toggle shortcut
    }
    e.stopPropagation();
    e.stopImmediatePropagation();
  };
  
  overlay.addEventListener('click', stopPropagation, true);
  overlay.addEventListener('mousedown', stopPropagation, true);
  overlay.addEventListener('mouseup', stopPropagation, true);
  overlay.addEventListener('keydown', stopPropagation, true);
  overlay.addEventListener('keyup', stopPropagation, true);
  overlay.addEventListener('keypress', stopPropagation, true);
  overlay.addEventListener('input', stopPropagation, true);
  overlay.addEventListener('focus', stopPropagation, true);
  overlay.addEventListener('blur', stopPropagation, true);
  
  // Append to body
  document.body.appendChild(host);
  
  // Load saved text
  chrome.storage.local.get(['typingText'], (result) => {
    const textarea = shadowRoot.querySelector('#auto-typer-textarea');
    if (textarea && result.typingText) {
      textarea.value = result.typingText;
    }
  });
  
  // Setup event listeners (inside shadow DOM)
  const textarea = shadowRoot.querySelector('#auto-typer-textarea');
  const closeBtn = shadowRoot.querySelector('#auto-typer-close');
  const panel = shadowRoot.querySelector('#auto-typer-panel');
  
  if (textarea) {
    // Auto-save on input
    textarea.addEventListener('input', (e) => {
      e.stopPropagation(); // Prevent leaking to page
      const text = textarea.value;
      chrome.storage.local.set({ typingText: text });
      currentText = text;
    });
  }
  
  if (closeBtn) {
    // Close overlay - use capture phase to ensure it fires
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      hideOverlay();
    }, true);
  }
  
  // Close on Escape
  const escapeHandler = (e) => {
    if (e.key === 'Escape') {
      hideOverlay();
      document.removeEventListener('keydown', escapeHandler);
    }
  };
  document.addEventListener('keydown', escapeHandler);
  
  // Close on background click (outside panel)
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || !panel.contains(e.target)) {
      hideOverlay();
    }
  });
}

function hideOverlay() {
  const host = document.getElementById('auto-typer-overlay-host');
  if (host) {
    host.remove();
  }
}

function toggleOverlay() {
  const host = document.getElementById('auto-typer-overlay-host');
  if (host) {
    hideOverlay();
  } else {
    showOverlay();
  }
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script received message:', request.action);
  
  if (request.action === 'startTyping') {
    startTyping(request.text);
    sendResponse({ success: true });
  } else if (request.action === 'stopTyping') {
    stopTyping();
    sendResponse({ success: true });
  } else if (request.action === 'toggleTyping') {
    toggleTyping(request.text);
    sendResponse({ success: true, isTyping: isTyping });
  } else if (request.action === 'getTypingState') {
    sendResponse({ isTyping: isTyping });
  } else if (request.action === 'showOverlay') {
    showOverlay();
    sendResponse({ success: true });
  } else if (request.action === 'hideOverlay') {
    hideOverlay();
    sendResponse({ success: true });
  } else if (request.action === 'toggleOverlay') {
    toggleOverlay();
    sendResponse({ success: true });
  }
  return true; // Keep channel open for async response
});

