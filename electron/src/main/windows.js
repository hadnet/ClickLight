const path = require("node:path");
const { BrowserWindow, ipcMain, shell } = require("electron");
const {
  DEFAULT_SETTINGS,
  SIZE_PRESETS,
  INTENSITY_PRESETS,
  DURATION_PRESETS,
  COLOR_PRESETS
} = require("./settings-store");
const {
  isLaunchAtLoginEnabled,
  setLaunchAtLogin
} = require("./launch-at-login");

class SettingsWindowController {
  constructor(settingsStore, callbacks) {
    this.settingsStore = settingsStore;
    this.callbacks = callbacks;
    this.window = null;
  }

  registerIpc() {
    ipcMain.handle("settings:get-initial-state", () => ({
      settings: this.settingsStore.get(),
      defaults: DEFAULT_SETTINGS,
      presets: {
        size: SIZE_PRESETS,
        intensity: INTENSITY_PRESETS,
        duration: DURATION_PRESETS,
        colors: COLOR_PRESETS
      },
      system: {
        platform: process.platform,
        sessionType: process.env.XDG_SESSION_TYPE || null,
        launchAtLoginEnabled: isLaunchAtLoginEnabled()
      }
    }));

    ipcMain.handle("settings:update", (_event, settings) => this.settingsStore.set(settings));
    ipcMain.handle("settings:reset", () => this.settingsStore.reset());
    ipcMain.handle("settings:preview-pulse", () => this.callbacks.testPulse());
    ipcMain.handle("settings:set-launch-at-login", (_event, enabled) => {
      setLaunchAtLogin(Boolean(enabled));
      return isLaunchAtLoginEnabled();
    });
    ipcMain.handle("settings:open-system-settings", () => openSystemSettings());
  }

  show() {
    if (!this.window || this.window.isDestroyed()) {
      this.window = new BrowserWindow({
        width: 760,
        height: 540,
        minWidth: 700,
        minHeight: 480,
        title: "ClickLight Settings",
        show: false,
        webPreferences: {
          preload: path.join(__dirname, "settings-preload.js"),
          contextIsolation: true,
          nodeIntegration: false
        }
      });
      this.window.loadFile(path.join(__dirname, "../renderer/settings.html"));
      this.window.once("ready-to-show", () => this.window.show());
    } else {
      this.window.show();
    }

    this.window.focus();
  }

  sendSettings(settings) {
    if (this.window && !this.window.isDestroyed()) {
      this.window.webContents.send("settings:changed", settings);
    }
  }

  visibleBounds() {
    if (!this.window || this.window.isDestroyed() || !this.window.isVisible()) {
      return [];
    }
    return [this.window.getBounds()];
  }
}

function openSystemSettings() {
  if (process.platform === "darwin") {
    return shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility");
  }
  if (process.platform === "win32") {
    return shell.openExternal("ms-settings:privacy");
  }
  return shell.openPath(process.env.XDG_CONFIG_HOME || `${process.env.HOME || ""}/.config`);
}

module.exports = { SettingsWindowController };
