const path = require("node:path");
const { app, Menu, nativeImage, Tray, shell } = require("electron");
const {
  SIZE_PRESETS,
  INTENSITY_PRESETS,
  DURATION_PRESETS,
  COLOR_PRESETS
} = require("./settings-store");
const {
  isLaunchAtLoginEnabled,
  setLaunchAtLogin
} = require("./launch-at-login");

class TrayController {
  constructor(settingsStore, captureManager, callbacks) {
    this.settingsStore = settingsStore;
    this.captureManager = captureManager;
    this.callbacks = callbacks;
    this.tray = null;
  }

  start() {
    this.stop();
    const icon = nativeImage.createFromPath(path.join(__dirname, "../../assets/ClickLight-icon.png"));
    this.tray = new Tray(icon.resize({ width: 18, height: 18 }));
    this.tray.setToolTip("ClickLight");
    this.rebuild();
  }

  stop() {
    if (!this.tray) {
      return;
    }
    this.tray.destroy();
    this.tray = null;
  }

  rebuild() {
    const settings = this.settingsStore.get();
    if (!this.tray) {
      return;
    }

    if (process.platform === "darwin") {
      this.tray.setTitle(settings.showMenuBarText ? "ClickLight" : "");
    }

    const template = [
      {
        label: "Enabled",
        type: "checkbox",
        checked: settings.isEnabled,
        click: () => this.settingsStore.update((draft) => { draft.isEnabled = !draft.isEnabled; })
      },
      {
        label: "Open Settings...",
        accelerator: "CommandOrControl+,",
        click: this.callbacks.openSettings
      },
      { type: "separator" },
      {
        label: "Laser Pointer Mode",
        type: "checkbox",
        checked: settings.showLaserPointer,
        click: () => this.settingsStore.update((draft) => { draft.showLaserPointer = !draft.showLaserPointer; })
      },
      { type: "separator" },
      toggleItem("Show Press", settings.showPress, () => this.settingsStore.update((draft) => { draft.showPress = !draft.showPress; })),
      toggleItem("Show Release", settings.showRelease, () => this.settingsStore.update((draft) => { draft.showRelease = !draft.showRelease; })),
      toggleItem("Show Right Click", settings.showRightClick, () => this.settingsStore.update((draft) => { draft.showRightClick = !draft.showRightClick; })),
      toggleItem("Show Middle Click", settings.showMiddleClick, () => this.settingsStore.update((draft) => { draft.showMiddleClick = !draft.showMiddleClick; })),
      {
        label: "Show Drag",
        type: "checkbox",
        checked: settings.showDrag,
        enabled: !settings.showLaserPointer,
        click: () => this.settingsStore.update((draft) => { draft.showDrag = !draft.showDrag; })
      },
      { type: "separator" },
      {
        label: "Show Menu Bar Text",
        type: "checkbox",
        checked: settings.showMenuBarText,
        click: () => this.settingsStore.update((draft) => { draft.showMenuBarText = !draft.showMenuBarText; })
      },
      {
        label: "Launch at Login",
        type: "checkbox",
        checked: isLaunchAtLoginEnabled(),
        click: (item) => {
          try {
            setLaunchAtLogin(item.checked);
          } finally {
            this.rebuild();
          }
        }
      },
      { type: "separator" },
      presetSubmenu("Size", SIZE_PRESETS, settings.size, (value) => {
        this.settingsStore.update((draft) => { draft.size = value; });
      }),
      presetSubmenu("Intensity", INTENSITY_PRESETS, settings.intensity, (value) => {
        this.settingsStore.update((draft) => { draft.intensity = value; });
      }),
      presetSubmenu("Duration", DURATION_PRESETS, settings.duration, (value) => {
        this.settingsStore.update((draft) => { draft.duration = value; });
      }),
      colorSubmenu(settings.colorPreset, (id) => {
        this.settingsStore.update((draft) => { draft.colorPreset = id; });
      }),
      { type: "separator" },
      {
        label: `Click Capture: ${this.captureManager.statusLabel}`,
        enabled: false
      },
      {
        label: "Test Pulse at Pointer",
        enabled: settings.isEnabled,
        click: this.callbacks.testPulse
      },
      { type: "separator" },
      permissionItem(),
      { type: "separator" },
      {
        label: "Updates: Not Configured",
        enabled: false
      },
      {
        label: "Quit ClickLight",
        accelerator: "CommandOrControl+Q",
        click: () => app.quit()
      }
    ];

    this.tray.setContextMenu(Menu.buildFromTemplate(template));
  }
}

function toggleItem(label, checked, click) {
  return { label, type: "checkbox", checked, click };
}

function presetSubmenu(label, presets, selected, apply) {
  const hasSelectedPreset = presets.some((preset) => Math.abs(preset.value - selected) < 0.01);
  const submenu = presets.map((preset) => ({
    label: preset.title,
    type: "radio",
    checked: Math.abs(preset.value - selected) < 0.01,
    click: () => apply(preset.value)
  }));

  if (!hasSelectedPreset) {
    submenu.push({ type: "separator" }, { label: "Custom", type: "radio", checked: true, enabled: false });
  }

  return { label, submenu };
}

function colorSubmenu(selected, apply) {
  return {
    label: "Colors",
    submenu: COLOR_PRESETS.map((preset) => ({
      label: preset.title,
      type: "radio",
      checked: preset.id === selected,
      click: () => apply(preset.id)
    }))
  };
}

function permissionItem() {
  if (process.platform === "darwin") {
    return {
      label: "Open Accessibility Settings...",
      click: () => shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
    };
  }

  if (process.platform === "linux") {
    return {
      label: process.env.XDG_SESSION_TYPE === "wayland"
        ? "Session: Wayland (global hooks may be restricted)"
        : "Session: X11/Compatible",
      enabled: false
    };
  }

  return {
    label: "Input Capture: System Hook",
    enabled: false
  };
}

module.exports = { TrayController };
