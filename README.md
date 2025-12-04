# Human-Like Auto Typer Chrome Extension

A Chrome extension that types text exactly as provided with human-like keystrokes that are undetectable.

## Features

- ✅ Types text **exactly as provided** - no modifications, no formatting changes
- ✅ Human-like typing simulation with randomized delays (30-500ms)
- ✅ Undetectable keystrokes using proper keyboard events
- ✅ Keyboard shortcuts for start/stop
- ✅ Works on any input field, textarea, or contentEditable element

## Installation

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the Extension folder
5. The extension is now installed!

## Usage

1. Click the extension icon to open the popup
2. Paste your text or code in the textarea
3. Text is auto-saved as you type
4. Navigate to any webpage with an input field
5. Click/focus on the input field
6. Press `Ctrl+Shift+Q` (or `Cmd+Shift+Q` on Mac) to start typing
7. Press `Ctrl+Shift+Q` again to stop typing

## Keyboard Shortcuts

- **Toggle Typing**: `Ctrl+Shift+Q` (Windows/Linux) or `Cmd+Shift+Q` (Mac)
  - Press once to start typing
  - Press again to stop typing
- **Show Popup**: `Alt+Shift+Q` (all platforms)
  - Opens the extension popup to view/edit text

## Testing Locally

1. Open `test.html` in Chrome
2. Click on the textarea
3. Use the keyboard shortcut to start typing
4. Verify the text appears character by character with natural delays

## Important Notes

- The extension types text **exactly as provided** - no modifications whatsoever
- Typing speed varies naturally (30-500ms delays) to simulate human typing
- Works on most websites including Google Docs, GitHub, CodePen, etc.
- Requires focus on an input field before starting

