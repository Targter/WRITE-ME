# Debugging Guide

If the extension is not working, follow these steps:

## 1. Check Extension is Loaded
- Go to `chrome://extensions/`
- Make sure "Developer mode" is enabled
- Verify the extension is loaded and enabled
- Check for any error messages (red text)

## 2. Check Console for Errors

### Background Script Console:
1. Go to `chrome://extensions/`
2. Find "Human-Like Auto Typer"
3. Click "service worker" or "background page" link
4. Check the console for errors

### Content Script Console:
1. Open any webpage
2. Press F12 to open DevTools
3. Go to Console tab
4. Try pressing `Ctrl+Shift+Q`
5. Look for messages like "Starting typing..." or "Stopping typing..."

## 3. Verify Text is Saved
1. Click the extension icon
2. Make sure you've pasted text in the textarea
3. Click "Save Text" button
4. The text should be saved

## 4. Test Steps
1. Open `test.html` in Chrome
2. Click on a textarea
3. Make sure the textarea has focus (cursor blinking)
4. Press `Ctrl+Shift+Q`
5. Check console for messages

## 5. Common Issues

### Issue: Nothing happens when pressing shortcut
- **Solution**: Reload the extension (click refresh icon in chrome://extensions/)
- Make sure you've saved text in the popup first
- Check that an input field is focused

### Issue: "No text saved" error
- **Solution**: Open extension popup and paste text, then save

### Issue: Content script not loading
- **Solution**: The extension will auto-inject the script, but you may need to reload the page

### Issue: Shortcut conflicts
- **Solution**: Go to `chrome://extensions/shortcuts` and verify the shortcut is set correctly

## 6. Manual Test
Open browser console and run:
```javascript
// Check if content script is loaded
console.log('Content script loaded:', typeof startTyping !== 'undefined');
```

