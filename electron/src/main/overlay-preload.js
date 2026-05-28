const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("clickLightOverlay", {
  onSettings: (callback) => ipcRenderer.on("overlay-settings", (_event, settings) => callback(settings)),
  onEvent: (callback) => ipcRenderer.on("overlay-event", (_event, clickEvent) => callback(clickEvent))
});
