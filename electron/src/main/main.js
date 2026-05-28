const { app, Menu } = require("electron");
const { SettingsStore } = require("./settings-store");
const { CaptureManager } = require("./capture");
const { OverlayManager } = require("./overlay-manager");
const { TrayController } = require("./tray");
const { SettingsWindowController } = require("./windows");

let settingsStore;
let captureManager;
let overlayManager;
let trayController;
let settingsWindowController;

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

app.on("second-instance", () => {
  if (settingsWindowController) {
    settingsWindowController.show();
  }
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: "ClickLight",
      submenu: [
        { label: "Open Settings...", accelerator: "CommandOrControl+,", click: () => settingsWindowController.show() },
        { type: "separator" },
        { role: "quit", label: "Quit ClickLight" }
      ]
    }
  ]));

  settingsStore = new SettingsStore(app.getPath("userData"));
  captureManager = new CaptureManager();
  settingsWindowController = new SettingsWindowController(settingsStore, {
    testPulse: () => overlayManager.testPulse()
  });
  overlayManager = new OverlayManager(settingsStore, () => settingsWindowController.visibleBounds());
  trayController = new TrayController(settingsStore, captureManager, {
    openSettings: () => settingsWindowController.show(),
    testPulse: () => overlayManager.testPulse()
  });

  settingsWindowController.registerIpc();
  overlayManager.start();
  captureManager.refresh(settingsStore.get());
  trayController.start();

  captureManager.on("click", (event) => overlayManager.show(event));
  captureManager.on("status", () => trayController.rebuild());

  settingsStore.on("change", (settings) => {
    overlayManager.applySettings(settings);
    captureManager.refresh(settings);
    trayController.rebuild();
    settingsWindowController.sendSettings(settings);
  });

  app.on("activate", () => {
    if (!trayController.tray) {
      trayController.start();
    }
  });
});

app.on("before-quit", () => {
  if (trayController) {
    trayController.stop();
  }
  if (captureManager) {
    captureManager.stop();
  }
});

app.on("window-all-closed", () => {});
