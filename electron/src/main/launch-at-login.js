const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { app } = require("electron");

function isLaunchAtLoginEnabled() {
  if (process.platform === "linux") {
    return fs.existsSync(linuxDesktopFilePath());
  }
  return app.getLoginItemSettings().openAtLogin;
}

function setLaunchAtLogin(enabled) {
  if (process.platform === "linux") {
    if (enabled) {
      fs.mkdirSync(path.dirname(linuxDesktopFilePath()), { recursive: true });
      fs.writeFileSync(linuxDesktopFilePath(), linuxDesktopFile());
    } else {
      fs.rmSync(linuxDesktopFilePath(), { force: true });
    }
    return;
  }

  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: process.execPath
  });
}

function linuxDesktopFilePath() {
  return path.join(os.homedir(), ".config", "autostart", "clicklight-electron.desktop");
}

function linuxDesktopFile() {
  return [
    "[Desktop Entry]",
    "Type=Application",
    "Name=ClickLight",
    `Exec=${quoteDesktopExec(process.execPath)}`,
    "Terminal=false",
    "X-GNOME-Autostart-enabled=true",
    "Comment=Highlight mouse clicks for live demos and screen sharing",
    ""
  ].join("\n");
}

function quoteDesktopExec(value) {
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

module.exports = {
  isLaunchAtLoginEnabled,
  setLaunchAtLogin
};
