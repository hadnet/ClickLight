const canvas = document.getElementById("overlay");
const context = canvas.getContext("2d");

let settings = null;
let pulses = [];
let laserCursor = null;
let activeLaserStroke = null;
let completedLaserStrokes = [];
let animationFrame = null;

requireOverlayIpc();
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

function requireOverlayIpc() {
  window.clickLightOverlay.onSettings((nextSettings) => {
    settings = nextSettings;
    if (!settings.showLaserPointer) {
      laserCursor = null;
      activeLaserStroke = null;
      completedLaserStrokes = [];
    }
    ensureAnimation();
  });
  window.clickLightOverlay.onEvent((clickEvent) => showEvent(clickEvent));
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function showEvent(event) {
  if (!settings) {
    return;
  }

  const point = event.location;
  if (settings.showLaserPointer) {
    switch (event.kind) {
      case "move":
        showLaserCursor(point);
        return;
      case "drag":
        appendLaserPoint(point);
        return;
      case "leftUp":
      case "rightUp":
      case "middleUp":
        completeLaserStroke();
        break;
      default:
        break;
    }
  }

  if (!shouldShowPulse(event.kind)) {
    return;
  }

  pulses.push({
    kind: event.kind,
    point,
    startTime: performance.now() / 1000,
    duration: durationFor(event.kind),
    baseSize: sizeFor(event.kind),
    intensity: settings.intensity,
    color: colorFor(event.kind)
  });
  ensureAnimation();
}

function showLaserCursor(point) {
  laserCursor = { point, updatedAt: performance.now() / 1000 };
  ensureAnimation();
}

function appendLaserPoint(point) {
  const now = performance.now() / 1000;
  showLaserCursor(point);
  if (!activeLaserStroke) {
    activeLaserStroke = { points: [point], completedAt: null };
  } else if (shouldAppendLaserPoint(activeLaserStroke, point)) {
    activeLaserStroke.points.push(point);
  }

  if (activeLaserStroke.points.length === 1) {
    activeLaserStroke.points.push(point);
  }

  laserCursor = { point, updatedAt: now };
  ensureAnimation();
}

function completeLaserStroke() {
  if (!activeLaserStroke) {
    return;
  }
  activeLaserStroke.completedAt = performance.now() / 1000;
  completedLaserStrokes.push(activeLaserStroke);
  activeLaserStroke = null;
  ensureAnimation();
}

function ensureAnimation() {
  if (!animationFrame) {
    animationFrame = requestAnimationFrame(tick);
  }
}

function tick() {
  animationFrame = null;
  draw();
  if (hasActiveAnimation()) {
    animationFrame = requestAnimationFrame(tick);
  }
}

function draw() {
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  if (!settings) {
    return;
  }

  const now = performance.now() / 1000;
  pulses = pulses.filter((pulse) => progressOf(pulse, now) < 1);
  completedLaserStrokes = completedLaserStrokes.filter((stroke) => !laserStrokeExpired(stroke, now));

  drawLaser(now);
  for (const pulse of pulses) {
    drawPulse(pulse, now);
  }
}

function hasActiveAnimation() {
  const now = performance.now() / 1000;
  return pulses.length > 0 ||
    (laserCursor && !laserCursorExpired(laserCursor, now)) ||
    activeLaserStroke ||
    completedLaserStrokes.length > 0;
}

function drawLaser(now) {
  if (!settings.showLaserPointer) {
    return;
  }

  for (const stroke of completedLaserStrokes) {
    drawLaserStroke(stroke, laserStrokeAlpha(stroke, now));
  }
  if (activeLaserStroke) {
    drawLaserStroke(activeLaserStroke, 0.95);
  }

  if (!laserCursor || laserCursorExpired(laserCursor, now)) {
    return;
  }

  const alpha = laserCursorAlpha(laserCursor, now);
  const point = laserCursor.point;
  context.save();
  context.fillStyle = rgba("#ff293d", alpha * 0.18);
  fillCircle(point, 14);
  context.fillStyle = rgba("#ff293d", alpha);
  fillCircle(point, 6);
  context.restore();
}

function drawLaserStroke(stroke, alpha) {
  if (stroke.points.length < 2 || alpha <= 0) {
    return;
  }

  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";
  tracePath(stroke.points);
  context.strokeStyle = rgba("#ff293d", alpha * 0.2);
  context.lineWidth = 14;
  context.stroke();
  tracePath(stroke.points);
  context.strokeStyle = rgba("#ff293d", alpha);
  context.lineWidth = 5;
  context.stroke();
  context.restore();
}

function drawPulse(pulse, now) {
  const progress = progressOf(pulse, now);
  const eased = 1 - Math.pow(1 - progress, 3);
  const fade = 1 - eased;
  const visualIntensity = Math.max(0.15, Math.min(1.35, pulse.intensity));
  const alpha = clamp(fade * (0.18 + visualIntensity * 0.78));
  const lineWidth = Math.max(2.25, pulse.baseSize * (0.035 + visualIntensity * 0.045));
  const point = pulse.point;

  context.save();
  context.lineCap = "round";
  context.lineJoin = "round";

  switch (pulse.kind) {
    case "leftDown":
      drawGlow(point, pulse.baseSize * (0.28 + 0.78 * eased), pulse.color, fade * visualIntensity);
      drawRing(point, pulse.baseSize * (0.18 + 0.62 * eased), lineWidth, pulse.color, alpha);
      drawDot(point, pulse.baseSize * 0.085, pulse.color, alpha * 0.75);
      break;
    case "leftUp": {
      const radius = pulse.baseSize * (0.76 - 0.42 * eased);
      const releaseAlpha = alpha * 0.55;
      drawGlow(point, radius * 1.25, pulse.color, fade * visualIntensity * 0.45);
      drawRing(point, radius, lineWidth * 0.55, pulse.color, releaseAlpha);
      drawDot(point, pulse.baseSize * 0.055, pulse.color, releaseAlpha * 0.6);
      break;
    }
    case "rightDown":
      drawGlow(point, pulse.baseSize * (0.28 + 0.7 * eased), pulse.color, fade * visualIntensity);
      drawRing(point, pulse.baseSize * (0.18 + 0.54 * eased), lineWidth, pulse.color, alpha);
      drawCrosshair(point, pulse.baseSize * 0.28, pulse.color, alpha * 0.85);
      break;
    case "rightUp": {
      const radius = pulse.baseSize * (0.68 - 0.36 * eased);
      const releaseAlpha = alpha * 0.5;
      drawGlow(point, radius * 1.22, pulse.color, fade * visualIntensity * 0.4);
      drawRing(point, radius, lineWidth * 0.55, pulse.color, releaseAlpha);
      drawCrosshair(point, pulse.baseSize * (0.16 + 0.08 * fade), pulse.color, releaseAlpha * 0.7);
      break;
    }
    case "middleDown":
      drawGlow(point, pulse.baseSize * (0.26 + 0.68 * eased), pulse.color, fade * visualIntensity);
      drawRing(point, pulse.baseSize * (0.16 + 0.52 * eased), lineWidth, pulse.color, alpha);
      drawDiamond(point, pulse.baseSize * 0.24, pulse.color, alpha * 0.86);
      break;
    case "middleUp": {
      const releaseSize = pulse.baseSize * (0.32 - 0.12 * eased);
      const releaseAlpha = alpha * 0.5;
      drawGlow(point, pulse.baseSize * (0.42 - 0.12 * eased), pulse.color, fade * visualIntensity * 0.38);
      drawDiamond(point, releaseSize, pulse.color, releaseAlpha * 0.82);
      break;
    }
    case "drag":
      drawDot(point, pulse.baseSize * (0.08 + 0.065 * visualIntensity), pulse.color, alpha * 0.78);
      break;
    default:
      break;
  }

  context.restore();
}

function drawGlow(point, radius, color, alpha) {
  if (settings.intensity < 0.7) {
    return;
  }
  context.fillStyle = rgba(color, clamp(alpha * (settings.intensity >= 1.2 ? 0.18 : 0.08)));
  fillCircle(point, radius);
}

function drawRing(point, radius, lineWidth, color, alpha) {
  context.strokeStyle = rgba(color, alpha);
  context.lineWidth = lineWidth;
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.stroke();
}

function drawDot(point, radius, color, alpha) {
  context.fillStyle = rgba(color, alpha);
  fillCircle(point, radius);
}

function drawCrosshair(point, size, color, alpha) {
  context.strokeStyle = rgba(color, alpha);
  context.lineWidth = Math.max(2, size * 0.12);
  context.beginPath();
  context.moveTo(point.x - size, point.y);
  context.lineTo(point.x + size, point.y);
  context.moveTo(point.x, point.y - size);
  context.lineTo(point.x, point.y + size);
  context.stroke();
}

function drawDiamond(point, size, color, alpha) {
  context.fillStyle = rgba(color, alpha);
  context.beginPath();
  context.moveTo(point.x, point.y + size);
  context.lineTo(point.x + size, point.y);
  context.lineTo(point.x, point.y - size);
  context.lineTo(point.x - size, point.y);
  context.closePath();
  context.fill();
}

function fillCircle(point, radius) {
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
}

function tracePath(points) {
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) {
    context.lineTo(point.x, point.y);
  }
}

function shouldShowPulse(kind) {
  switch (kind) {
    case "leftDown":
      return settings.showPress;
    case "leftUp":
      return settings.showRelease;
    case "rightDown":
      return settings.showRightClick;
    case "rightUp":
      return settings.showRightClick && settings.showRelease;
    case "middleDown":
      return settings.showMiddleClick;
    case "middleUp":
      return settings.showMiddleClick && settings.showRelease;
    case "drag":
      return settings.showDrag && !settings.showLaserPointer;
    default:
      return false;
  }
}

function colorFor(kind) {
  if (settings.colorPreset === "custom") {
    return rgbUnit(settings.customColorRed, settings.customColorGreen, settings.customColorBlue);
  }

  const presets = {
    primary: "#0a84ff",
    blue: "#00bdff",
    green: "#33e66b",
    purple: "#945cff",
    pink: "#ff52b8",
    orange: "#ff7530",
    white: "#ffffff"
  };

  if (presets[settings.colorPreset]) {
    return presets[settings.colorPreset];
  }

  switch (kind) {
    case "leftDown":
      return "#00bdff";
    case "leftUp":
      return "#66e0ff";
    case "rightDown":
    case "rightUp":
      return "#ff7530";
    case "middleDown":
    case "middleUp":
      return "#45eb94";
    case "drag":
      return "#ebd638";
    default:
      return "#000000";
  }
}

function durationFor(kind) {
  switch (kind) {
    case "drag":
      return Math.min(0.38, settings.duration * 0.82);
    case "leftUp":
    case "rightUp":
    case "middleUp":
      return settings.duration * 0.78;
    default:
      return settings.duration;
  }
}

function sizeFor(kind) {
  switch (kind) {
    case "drag":
      return settings.size * 0.6;
    case "leftUp":
    case "rightUp":
    case "middleUp":
      return settings.size * 0.82;
    default:
      return settings.size;
  }
}

function progressOf(pulse, now) {
  return Math.max(0, Math.min(1, (now - pulse.startTime) / pulse.duration));
}

function shouldAppendLaserPoint(stroke, point) {
  const last = stroke.points[stroke.points.length - 1];
  return Math.hypot(last.x - point.x, last.y - point.y) >= 2.5;
}

function laserCursorAlpha(cursor, now) {
  const progress = Math.max(0, Math.min(1, (now - cursor.updatedAt) / 0.42));
  return 1 - progress;
}

function laserCursorExpired(cursor, now) {
  return now - cursor.updatedAt >= 0.42;
}

function laserStrokeAlpha(stroke, now) {
  if (!stroke.completedAt) {
    return 1;
  }
  const progress = Math.max(0, Math.min(1, (now - stroke.completedAt) / 0.9));
  return 1 - progress;
}

function laserStrokeExpired(stroke, now) {
  return stroke.completedAt && now - stroke.completedAt >= 0.9;
}

function rgba(hex, alpha) {
  const parsed = parseHex(hex);
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${clamp(alpha)})`;
}

function parseHex(hex) {
  const clean = hex.replace("#", "");
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function rgbUnit(red, green, blue) {
  const toByte = (value) => Math.round(clamp(Number(value)) * 255).toString(16).padStart(2, "0");
  return `#${toByte(red)}${toByte(green)}${toByte(blue)}`;
}

function clamp(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}
