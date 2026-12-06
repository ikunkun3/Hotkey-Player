import { app, BrowserWindow, globalShortcut, ipcMain, screen } from "electron";
import { execFile, execFileSync } from "node:child_process";
import path from "node:path";
import { GlobalHotkeyManager } from "./hotkeys.js";
import { isHttpUrl } from "./url.js";

let mainWindow = null;
let hotkeys = null;
let quittingForElevation = false;

app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

function isAdmin() {
  if (process.platform !== "win32") return false;
  try {
    execFileSync("net", ["session"], { stdio: "ignore", windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

function quotePowerShell(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function relaunchAsAdmin() {
  return new Promise((resolve) => {
    if (process.platform !== "win32") {
      resolve({ ok: false, error: "这个功能只在 Windows 上用。" });
      return;
    }
    if (isAdmin()) {
      resolve({ ok: true, alreadyAdmin: true });
      return;
    }

    const executable = quotePowerShell(process.execPath);
    const workingDirectory = quotePowerShell(path.dirname(process.execPath));
    const argumentsLine = app.isPackaged ? "" : ` -ArgumentList ${quotePowerShell(app.getAppPath())}`;
    const script = `$process = Start-Process -Verb RunAs -FilePath ${executable} -WorkingDirectory ${workingDirectory}${argumentsLine} -PassThru -ErrorAction Stop; $process.Id`;
    const encoded = Buffer.from(script, "utf16le").toString("base64");

    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded],
      { windowsHide: true, timeout: 120000 },
      (error) => {
        if (error) {
          console.error("[auth] 以管理员重启失败:", error);
          resolve({ ok: false, error: error.message });
          return;
        }
        quittingForElevation = true;
        app.releaseSingleInstanceLock();
        setImmediate(() => app.quit());
        resolve({ ok: true });
      },
    );
  });
}

const blankHijackSource = `
(() => {
  if (window.__blankHijack) return
  window.__blankHijack = true
  document.addEventListener('click', (event) => {
    const anchor = event.target?.closest?.('a[target="_blank"]')
    if (anchor?.href) {
      event.preventDefault()
      event.stopPropagation()
      location.href = anchor.href
    }
  }, true)
  document.addEventListener('submit', (event) => {
    const form = event.target
    if (form?.getAttribute?.('target') === '_blank') form.setAttribute('target', '_self')
  }, true)
  const originalOpen = window.open
  window.open = function (url) {
    if (typeof url === 'string' && /^https?:/i.test(url)) {
      location.href = url
      return window
    }
    return originalOpen.apply(window, arguments)
  }
  ;['mousedown', 'mouseup'].forEach((type) => {
    document.addEventListener(type, (event) => {
      if (event.button === 3 || event.button === 4) {
        event.preventDefault()
        event.stopPropagation()
      }
    }, true)
  })
})()`;

app.on("web-contents-created", (_event, contents) => {
  if (contents.getType() !== "webview") return;
  contents.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) contents.loadURL(url).catch(() => {});
    return { action: "deny" };
  });
  contents.on("will-navigate", (event, url) => {
    if (!isHttpUrl(url)) event.preventDefault();
  });
  contents.on("dom-ready", () => {
    contents.executeJavaScript(blankHijackSource).catch(() => {});
  });
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 520,
    height: 420,
    minWidth: 360,
    minHeight: 220,
    frame: false,
    resizable: true,
    backgroundColor: "#17181c",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
    },
  });
  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("maximize", () => mainWindow?.webContents.send("window:maximized", true));
  mainWindow.on("unmaximize", () => mainWindow?.webContents.send("window:maximized", false));
  mainWindow.on("closed", () => { mainWindow = null; });

  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
}

function dispatchCommand(command) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("media:command", command);
}

ipcMain.on("window:minimize", () => mainWindow?.minimize());
ipcMain.on("window:close", () => mainWindow?.close());
ipcMain.handle("window:toggle-always-on-top", () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isAlwaysOnTop();
  mainWindow.setAlwaysOnTop(next, "screen-saver");
  return next;
});
ipcMain.handle("window:is-always-on-top", () => mainWindow?.isAlwaysOnTop() ?? false);
ipcMain.handle("window:toggle-maximize", () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return mainWindow.isMaximized();
});
ipcMain.handle("window:is-maximized", () => mainWindow?.isMaximized() ?? false);
ipcMain.handle("window:set-mode-size", (_event, mode) => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  const [width, height] = mode === "video" ? [520, 420] : [960, 700];
  mainWindow.setSize(width, height);
  const area = screen.getDisplayMatching(mainWindow.getBounds()).workArea;
  const bounds = mainWindow.getBounds();
  mainWindow.setPosition(
    Math.min(Math.max(bounds.x, area.x), area.x + area.width - width),
    Math.min(Math.max(bounds.y, area.y), area.y + area.height - height),
  );
});
ipcMain.handle("app:is-admin", () => isAdmin());
ipcMain.handle("app:relaunch-admin", () => relaunchAsAdmin());
ipcMain.on("hotkey:update-mapping", (_event, mapping) => hotkeys?.setMapping(mapping));
ipcMain.handle("hotkey:get-mapping", () => hotkeys?.getMapping() ?? { middle: "", x1: "toggle-play", x2: "seek-back" });

function registerMediaKeyShortcuts() {
  const shortcuts = [
    ["MediaPlayPause", "toggle-play", "播放/暂停键"],
    ["MediaPreviousTrack", "seek-back", "上一首"],
    ["MediaNextTrack", "seek-forward", "下一首"],
  ];
  for (const [accelerator, command, label] of shortcuts) {
    const ok = globalShortcut.register(accelerator, () => dispatchCommand(command));
    console.log(`[hotkeys] ${label}: ${ok ? "已注册" : "注册失败"}`);
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
console.error(`[boot] single instance lock: ${gotSingleInstanceLock}`);
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    hotkeys = new GlobalHotkeyManager();
    hotkeys.onCommand(dispatchCommand);
    createWindow();
    const started = hotkeys.start();
    if (!started) {
      mainWindow?.webContents.once("did-finish-load", () => {
        mainWindow?.webContents.send("hotkey:status", { ok: false, message: "侧键钩子没起来，先看看原生模块。" });
      });
    }
    registerMediaKeyShortcuts();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on("before-quit", () => {
  hotkeys?.stop();
  globalShortcut.unregisterAll();
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin" || quittingForElevation) app.quit();
});
