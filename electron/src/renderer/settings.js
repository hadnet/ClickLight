const PANE_COPY = {
  general: ["General", "Toggle ClickLight and manage defaults."],
  style: ["Visual Style", "Size, intensity, duration, and color of click pulses."],
  events: ["Event Visibility", "Choose which mouse interactions trigger a pulse."],
  menu: ["Menu Bar", "Adjust the tray/status item appearance."],
  system: ["System", "Launch at login and input-capture status."]
};

const EVENT_ROWS = [
  ["showLaserPointer", "Laser Pointer Mode", "Show a fading red pointer and draw temporary strokes while dragging."],
  ["showPress", "Show Press", "Highlight when the mouse button goes down."],
  ["showRelease", "Show Release", "Highlight when the mouse button releases."],
  ["showRightClick", "Show Right Click", "Highlight secondary-button clicks."],
  ["showMiddleClick", "Show Middle Click", "Highlight center-button clicks."],
  ["showDrag", "Show Drag", "Trail pointer movement while dragging."]
];

let state = null;

init();

async function init() {
  state = await window.clickLight.getInitialState();
  buildPresetButtons("size-presets", state.presets.size, "size");
  buildPresetButtons("intensity-presets", state.presets.intensity, "intensity");
  buildPresetButtons("duration-presets", state.presets.duration, "duration");
  buildColorOptions();
  buildEventRows();
  bindNavigation();
  bindSettingsControls();
  bindActions();
  render();
  window.clickLight.onSettingsChanged((settings) => {
    state.settings = settings;
    render();
  });
}

function buildPresetButtons(containerId, presets, settingKey) {
  const container = document.getElementById(containerId);
  container.innerHTML = "";
  for (const preset of presets) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = preset.title;
    button.dataset.presetFor = settingKey;
    button.dataset.value = String(preset.value);
    button.addEventListener("click", () => update({ [settingKey]: preset.value }));
    container.append(button);
  }
}

function buildColorOptions() {
  const select = document.getElementById("color-preset");
  select.innerHTML = "";
  for (const preset of state.presets.colors) {
    const option = document.createElement("option");
    option.value = preset.id;
    option.textContent = preset.title;
    select.append(option);
  }
}

function buildEventRows() {
  const container = document.getElementById("event-toggles");
  container.innerHTML = "";
  for (const [key, title, subtitle] of EVENT_ROWS) {
    const row = document.createElement("div");
    row.className = "toggle-row";
    row.innerHTML = `
      <div>
        <h2>${title}</h2>
        <p data-subtitle-for="${key}">${subtitle}</p>
      </div>
      <label class="switch">
        <input type="checkbox" data-setting="${key}">
        <span></span>
      </label>
    `;
    container.append(row);
  }
}

function bindNavigation() {
  for (const button of document.querySelectorAll(".nav-item")) {
    button.addEventListener("click", () => {
      for (const item of document.querySelectorAll(".nav-item")) {
        item.classList.toggle("active", item === button);
      }
      for (const pane of document.querySelectorAll(".pane")) {
        pane.classList.toggle("active", pane.id === `pane-${button.dataset.pane}`);
      }
      document.getElementById("pane-title").textContent = PANE_COPY[button.dataset.pane][0];
      document.getElementById("pane-subtitle").textContent = PANE_COPY[button.dataset.pane][1];
    });
  }
}

function bindSettingsControls() {
  document.body.addEventListener("input", (event) => {
    const element = event.target;
    if (!element.matches("[data-setting]")) {
      return;
    }

    const key = element.dataset.setting;
    if (element.type === "checkbox") {
      update({ [key]: element.checked });
    } else if (element.type === "range") {
      update({ [key]: Number(element.value) });
    } else {
      update({ [key]: element.value });
    }
  });

  document.getElementById("custom-color").addEventListener("input", (event) => {
    const color = hexToUnitRgb(event.target.value);
    update({
      colorPreset: "custom",
      customColorRed: color.red,
      customColorGreen: color.green,
      customColorBlue: color.blue
    });
  });
}

function bindActions() {
  document.getElementById("reset").addEventListener("click", async () => {
    state.settings = await window.clickLight.resetSettings();
    render();
  });
  document.getElementById("preview").addEventListener("click", () => window.clickLight.previewPulse());
  document.getElementById("launch-at-login").addEventListener("input", async (event) => {
    state.system.launchAtLoginEnabled = await window.clickLight.setLaunchAtLogin(event.target.checked);
    render();
  });
  document.getElementById("open-system-settings").addEventListener("click", () => window.clickLight.openSystemSettings());
}

async function update(partial) {
  state.settings = await window.clickLight.updateSettings({
    ...state.settings,
    ...partial
  });
  render();
}

function render() {
  const settings = state.settings;
  for (const element of document.querySelectorAll("[data-setting]")) {
    const key = element.dataset.setting;
    if (element.type === "checkbox") {
      element.checked = Boolean(settings[key]);
    } else {
      element.value = String(settings[key]);
    }
  }

  const dragToggle = document.querySelector('[data-setting="showDrag"]');
  dragToggle.disabled = settings.showLaserPointer;
  const dragSubtitle = document.querySelector('[data-subtitle-for="showDrag"]');
  dragSubtitle.textContent = settings.showLaserPointer
    ? "Laser Pointer Mode replaces the normal drag trail."
    : "Trail pointer movement while dragging.";

  renderPresets("size", settings.size);
  renderPresets("intensity", settings.intensity);
  renderPresets("duration", settings.duration);

  document.getElementById("size-output").textContent = `${Math.round(settings.size)} px`;
  document.getElementById("intensity-output").textContent = settings.intensity.toFixed(2);
  document.getElementById("duration-output").textContent = `${settings.duration.toFixed(2)} s`;

  document.getElementById("color-preset").value = settings.colorPreset;
  const customColor = unitRgbToHex(settings.customColorRed, settings.customColorGreen, settings.customColorBlue);
  document.getElementById("custom-color").value = customColor;
  document.getElementById("current-swatch").style.background = resolvedColor();

  document.getElementById("launch-at-login").checked = state.system.launchAtLoginEnabled;
  renderCaptureStatus();
}

function renderPresets(settingKey, value) {
  for (const button of document.querySelectorAll(`[data-preset-for="${settingKey}"]`)) {
    button.classList.toggle("active", Math.abs(Number(button.dataset.value) - value) < 0.01);
  }
}

function renderCaptureStatus() {
  const heading = document.getElementById("capture-heading");
  const copy = document.getElementById("capture-copy");
  if (state.system.platform === "darwin") {
    heading.textContent = "Accessibility Permission";
    copy.textContent = "Grant Accessibility permission so ClickLight can observe clicks outside its own windows.";
    return;
  }
  if (state.system.platform === "linux" && state.system.sessionType === "wayland") {
    heading.textContent = "Wayland Session";
    copy.textContent = "Global input hooks may be restricted by the compositor. X11 sessions are the primary Linux target.";
    return;
  }
  heading.textContent = "Input Capture";
  copy.textContent = "ClickLight uses a native global mouse hook to observe clicks across the desktop.";
}

function resolvedColor() {
  if (state.settings.colorPreset === "custom") {
    return unitRgbToHex(
      state.settings.customColorRed,
      state.settings.customColorGreen,
      state.settings.customColorBlue
    );
  }
  const preset = state.presets.colors.find((candidate) => candidate.id === state.settings.colorPreset);
  return preset && preset.color ? preset.color : "#0a84ff";
}

function hexToUnitRgb(hex) {
  const clean = hex.replace("#", "");
  return {
    red: parseInt(clean.slice(0, 2), 16) / 255,
    green: parseInt(clean.slice(2, 4), 16) / 255,
    blue: parseInt(clean.slice(4, 6), 16) / 255
  };
}

function unitRgbToHex(red, green, blue) {
  const toByte = (value) => Math.round(clamp(value) * 255).toString(16).padStart(2, "0");
  return `#${toByte(red)}${toByte(green)}${toByte(blue)}`;
}

function clamp(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}
