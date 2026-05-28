const fs = require("node:fs");
const path = require("node:path");
const { EventEmitter } = require("node:events");

const DEFAULT_SETTINGS = Object.freeze({
  isEnabled: true,
  showPress: true,
  showRelease: true,
  showRightClick: true,
  showMiddleClick: true,
  showDrag: true,
  showLaserPointer: false,
  showMenuBarText: false,
  size: 64,
  intensity: 0.7,
  duration: 0.48,
  colorPreset: "default",
  customColorRed: 0.0,
  customColorGreen: 0.74,
  customColorBlue: 1.0
});

const SIZE_PRESETS = Object.freeze([
  { title: "Small", value: 44 },
  { title: "Medium", value: 64 },
  { title: "Large", value: 88 },
  { title: "Huge", value: 116 }
]);

const INTENSITY_PRESETS = Object.freeze([
  { title: "Subtle", value: 0.28 },
  { title: "Normal", value: 0.7 },
  { title: "Bright", value: 1.0 },
  { title: "Beacon", value: 1.35 }
]);

const DURATION_PRESETS = Object.freeze([
  { title: "Snappy", value: 0.28 },
  { title: "Normal", value: 0.48 },
  { title: "Slow", value: 0.72 },
  { title: "Very Slow", value: 1.0 }
]);

const COLOR_PRESETS = Object.freeze([
  { id: "default", title: "Default", color: null },
  { id: "primary", title: "Primary", color: "#0a84ff" },
  { id: "blue", title: "Blue", color: "#00bdff" },
  { id: "green", title: "Green", color: "#33e66b" },
  { id: "purple", title: "Purple", color: "#945cff" },
  { id: "pink", title: "Pink", color: "#ff52b8" },
  { id: "orange", title: "Orange", color: "#ff7530" },
  { id: "white", title: "White", color: "#ffffff" },
  { id: "custom", title: "Custom", color: null }
]);

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

function sanitizeSettings(input) {
  const value = { ...DEFAULT_SETTINGS, ...(input || {}) };
  const colorPreset = COLOR_PRESETS.some((preset) => preset.id === value.colorPreset)
    ? value.colorPreset
    : DEFAULT_SETTINGS.colorPreset;

  return {
    isEnabled: Boolean(value.isEnabled),
    showPress: Boolean(value.showPress),
    showRelease: Boolean(value.showRelease),
    showRightClick: Boolean(value.showRightClick),
    showMiddleClick: Boolean(value.showMiddleClick),
    showDrag: Boolean(value.showDrag),
    showLaserPointer: Boolean(value.showLaserPointer),
    showMenuBarText: Boolean(value.showMenuBarText),
    size: clampNumber(value.size, 16, 240, DEFAULT_SETTINGS.size),
    intensity: clampNumber(value.intensity, 0.05, 2.0, DEFAULT_SETTINGS.intensity),
    duration: clampNumber(value.duration, 0.1, 2.0, DEFAULT_SETTINGS.duration),
    colorPreset,
    customColorRed: clampNumber(value.customColorRed, 0, 1, DEFAULT_SETTINGS.customColorRed),
    customColorGreen: clampNumber(value.customColorGreen, 0, 1, DEFAULT_SETTINGS.customColorGreen),
    customColorBlue: clampNumber(value.customColorBlue, 0, 1, DEFAULT_SETTINGS.customColorBlue)
  };
}

class SettingsStore extends EventEmitter {
  constructor(userDataPath) {
    super();
    this.filePath = path.join(userDataPath, "settings.json");
    this.settings = this.read();
  }

  get() {
    return { ...this.settings };
  }

  set(nextSettings) {
    const sanitized = sanitizeSettings(nextSettings);
    if (JSON.stringify(sanitized) === JSON.stringify(this.settings)) {
      return this.get();
    }

    this.settings = sanitized;
    this.write();
    this.emit("change", this.get());
    return this.get();
  }

  update(mutator) {
    const draft = this.get();
    mutator(draft);
    return this.set(draft);
  }

  reset() {
    return this.set(DEFAULT_SETTINGS);
  }

  read() {
    try {
      const raw = fs.readFileSync(this.filePath, "utf8");
      return sanitizeSettings(JSON.parse(raw));
    } catch {
      return sanitizeSettings(DEFAULT_SETTINGS);
    }
  }

  write() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, `${JSON.stringify(this.settings, null, 2)}\n`);
  }
}

module.exports = {
  SettingsStore,
  DEFAULT_SETTINGS,
  SIZE_PRESETS,
  INTENSITY_PRESETS,
  DURATION_PRESETS,
  COLOR_PRESETS,
  sanitizeSettings
};
