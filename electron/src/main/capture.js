const { EventEmitter } = require("node:events");
const { screen } = require("electron");

class CaptureManager extends EventEmitter {
  constructor() {
    super();
    this.hook = null;
    this.started = false;
    this.lastError = null;
    this.settings = null;
    this.downButtons = new Set();
    this.boundHandlers = {
      mousedown: (event) => this.handleMouseDown(event),
      mouseup: (event) => this.handleMouseUp(event),
      mousemove: (event) => this.handleMouseMove(event),
      mousedrag: (event) => this.handleMouseDrag(event)
    };
  }

  get statusLabel() {
    if (this.started) {
      return "uiohook";
    }
    if (this.lastError) {
      return `Unavailable (${this.lastError})`;
    }
    return "Stopped";
  }

  start(settings) {
    this.settings = settings;
    if (this.started) {
      return;
    }

    try {
      const { uIOhook } = require("uiohook-napi");
      this.hook = uIOhook;
      this.hook.on("mousedown", this.boundHandlers.mousedown);
      this.hook.on("mouseup", this.boundHandlers.mouseup);
      this.hook.on("mousemove", this.boundHandlers.mousemove);
      this.hook.on("mousedrag", this.boundHandlers.mousedrag);
      this.hook.start();
      this.started = true;
      this.lastError = null;
    } catch (error) {
      this.lastError = error && error.message ? error.message : String(error);
      this.started = false;
      this.emit("status", this.lastError);
    }
  }

  refresh(settings) {
    this.settings = settings;
    if (settings.isEnabled) {
      this.start(settings);
    } else {
      this.stop();
    }
  }

  stop() {
    if (!this.hook) {
      this.started = false;
      this.downButtons.clear();
      return;
    }

    try {
      this.hook.off("mousedown", this.boundHandlers.mousedown);
      this.hook.off("mouseup", this.boundHandlers.mouseup);
      this.hook.off("mousemove", this.boundHandlers.mousemove);
      this.hook.off("mousedrag", this.boundHandlers.mousedrag);
      this.hook.stop();
    } catch (error) {
      this.lastError = error && error.message ? error.message : String(error);
      this.emit("status", this.lastError);
    } finally {
      this.started = false;
      this.downButtons.clear();
    }
  }

  handleMouseDown(rawEvent) {
    this.downButtons.add(rawEvent.button);
    const kind = kindForButton(rawEvent.button, true);
    if (kind) {
      this.emitEvent(kind, rawEvent);
    }
  }

  handleMouseUp(rawEvent) {
    const kind = kindForButton(rawEvent.button, false);
    if (kind) {
      this.emitEvent(kind, rawEvent);
    }
    this.downButtons.delete(rawEvent.button);
  }

  handleMouseDrag(rawEvent) {
    if (this.settings && (this.settings.showDrag || this.settings.showLaserPointer)) {
      this.emitEvent("drag", rawEvent);
    }
  }

  handleMouseMove(rawEvent) {
    if (!this.settings) {
      return;
    }

    if (this.downButtons.size > 0 && (this.settings.showDrag || this.settings.showLaserPointer)) {
      this.emitEvent("drag", rawEvent);
      return;
    }

    if (this.settings.showLaserPointer) {
      this.emitEvent("move", rawEvent);
    }
  }

  emitEvent(kind, rawEvent) {
    const point = normalizePoint(rawEvent.x, rawEvent.y);
    this.emit("click", {
      kind,
      location: point,
      timestamp: Date.now() / 1000
    });
  }
}

function kindForButton(button, isDown) {
  switch (button) {
    case 1:
      return isDown ? "leftDown" : "leftUp";
    case 2:
      return isDown ? "rightDown" : "rightUp";
    case 3:
      return isDown ? "middleDown" : "middleUp";
    default:
      return null;
  }
}

function normalizePoint(x, y) {
  const displays = screen.getAllDisplays();
  const direct = { x, y };
  if (displays.some((display) => contains(display.bounds, direct))) {
    return direct;
  }

  for (const display of displays) {
    const physicalBounds = {
      x: display.bounds.x * display.scaleFactor,
      y: display.bounds.y * display.scaleFactor,
      width: display.bounds.width * display.scaleFactor,
      height: display.bounds.height * display.scaleFactor
    };
    if (contains(physicalBounds, direct)) {
      return {
        x: display.bounds.x + (x - physicalBounds.x) / display.scaleFactor,
        y: display.bounds.y + (y - physicalBounds.y) / display.scaleFactor
      };
    }
  }

  return screen.getCursorScreenPoint();
}

function contains(bounds, point) {
  return point.x >= bounds.x &&
    point.y >= bounds.y &&
    point.x < bounds.x + bounds.width &&
    point.y < bounds.y + bounds.height;
}

module.exports = { CaptureManager, normalizePoint };
