const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("clickLight", {
  getInitialState: () => ipcRenderer.invoke("settings:get-initial-state"),
  updateSettings: (settings) => ipcRenderer.invoke("settings:update", settings),
  resetSettings: () => ipcRenderer.invoke("settings:reset"),
  previewPulse: () => ipcRenderer.invoke("settings:preview-pulse"),
  setLaunchAtLogin: (enabled) => ipcRenderer.invoke("settings:set-launch-at-login", enabled),
  openSystemSettings: () => ipcRenderer.invoke("settings:open-system-settings"),
  onSettingsChanged: (callback) => {
    const listener = (_event, settings) => callback(settings);
    ipcRenderer.on("settings:changed", listener);
    return () => ipcRenderer.off("settings:changed", listener);
  }
});
