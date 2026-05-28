# ClickLight Electron

Electron port of the native ClickLight menu-bar app. This implementation keeps the same core features while targeting Linux, Windows, and macOS:

- Global click highlights across desktop apps
- Separate visuals for press, release, right-click, middle-click, and drag
- Laser pointer mode with fading drag strokes
- Tray menu quick toggles and presets
- Settings window with size, duration, intensity, color, and event visibility controls
- Custom color picker
- Test pulse at the current pointer
- Launch at login
- One transparent click-through overlay per display

## Development

Use Node 22.12 or newer for packaging. The app can be developed with older Node 20 releases, but current `electron-builder` tooling expects a newer Node runtime.

```bash
cd electron
npm install
npm start
```

The package icons are generated from the native app's source icon:

```bash
npm run icons
```

Run syntax checks:

```bash
npm run check
```

Package locally:

```bash
npm run dist:linux
npm run dist:win
npm run dist:mac
```

## Linux Notes

The app uses `uiohook-napi` for global mouse capture. Linux support is best on X11. Wayland compositors often restrict global input hooks and transparent always-on-top overlays for security reasons, so the app may need an X11 session or compositor-specific permissions to capture clicks reliably.

The Linux launch-at-login toggle writes:

```text
~/.config/autostart/clicklight-electron.desktop
```

## macOS Notes

macOS still requires Accessibility permission for global input capture. After granting permission, quit and reopen the Electron app.

## Windows Notes

Windows uses the same `uiohook-napi` native hook for global mouse capture and Electron's transparent always-on-top windows for overlays.

## Architecture

```text
uiohook-napi global mouse hook
  -> CaptureManager
  -> OverlayManager
  -> one transparent BrowserWindow per display
  -> overlay canvas animation renderer
```

Settings are stored as JSON in Electron's `app.getPath("userData")` directory and broadcast to the tray, settings window, capture manager, and overlays.
