const path = require("node:path");
const { BrowserWindow, screen } = require("electron");

class OverlayManager {
  constructor(settingsStore, getIgnoredBounds) {
    this.settingsStore = settingsStore;
    this.getIgnoredBounds = getIgnoredBounds;
    this.settings = settingsStore.get();
    this.windowsByDisplayId = new Map();
    this.recentEvents = [];
  }

  start() {
    this.rebuild();
    screen.on("display-added", () => this.rebuild());
    screen.on("display-removed", () => this.rebuild());
    screen.on("display-metrics-changed", () => this.rebuild());
  }

  applySettings(settings) {
    this.settings = settings;
    for (const win of this.windowsByDisplayId.values()) {
      if (!win.isDestroyed()) {
        win.webContents.send("overlay-settings", settings);
      }
    }
  }

  rebuild() {
    for (const win of this.windowsByDisplayId.values()) {
      if (!win.isDestroyed()) {
        win.close();
      }
    }
    this.windowsByDisplayId.clear();

    for (const display of screen.getAllDisplays()) {
      const win = createOverlayWindow(display);
      win.loadFile(path.join(__dirname, "../renderer/overlay.html"));
      win.once("ready-to-show", () => {
        if (!win.isDestroyed()) {
          win.showInactive();
          win.webContents.send("overlay-settings", this.settings);
        }
      });
      this.windowsByDisplayId.set(display.id, win);
    }
  }

  show(event) {
    if (!this.settings.isEnabled) {
      return;
    }
    if (!this.settings.showLaserPointer && !this.shouldShow(event.kind)) {
      return;
    }
    if (this.isIgnored(event.location)) {
      return;
    }
    if (!this.shouldAccept(event)) {
      return;
    }

    const display = screen.getDisplayNearestPoint(roundPoint(event.location));
    const win = this.windowsByDisplayId.get(display.id);
    if (!win || win.isDestroyed()) {
      this.rebuild();
      return;
    }

    const localEvent = {
      ...event,
      location: {
        x: event.location.x - display.bounds.x,
        y: event.location.y - display.bounds.y
      }
    };
    win.webContents.send("overlay-event", localEvent);
  }

  testPulse() {
    this.show({
      kind: "leftDown",
      location: screen.getCursorScreenPoint(),
      timestamp: Date.now() / 1000
    });
  }

  shouldShow(kind) {
    switch (kind) {
      case "leftDown":
        return this.settings.showPress;
      case "leftUp":
        return this.settings.showRelease;
      case "rightDown":
      case "rightUp":
        return this.settings.showRightClick;
      case "middleDown":
      case "middleUp":
        return this.settings.showMiddleClick;
      case "drag":
        return this.settings.showDrag;
      default:
        return false;
    }
  }

  shouldAccept(event) {
    const now = Date.now() / 1000;
    this.recentEvents = this.recentEvents.filter((candidate) => now - candidate.timestamp < 0.1);
    const duplicate = this.recentEvents.some((candidate) => (
      candidate.kind === event.kind &&
      Math.abs(candidate.location.x - event.location.x) < 3 &&
      Math.abs(candidate.location.y - event.location.y) < 3
    ));
    if (!duplicate) {
      this.recentEvents.push(event);
    }
    return !duplicate;
  }

  isIgnored(point) {
    const ignoredBounds = this.getIgnoredBounds ? this.getIgnoredBounds() : [];
    return ignoredBounds.some((bounds) => contains(bounds, point));
  }
}

function createOverlayWindow(display) {
  const win = new BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "overlay-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  win.setAlwaysOnTop(true, "screen-saver");
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  return win;
}

function roundPoint(point) {
  return { x: Math.round(point.x), y: Math.round(point.y) };
}

function contains(bounds, point) {
  return point.x >= bounds.x &&
    point.y >= bounds.y &&
    point.x < bounds.x + bounds.width &&
    point.y < bounds.y + bounds.height;
}

module.exports = { OverlayManager };
