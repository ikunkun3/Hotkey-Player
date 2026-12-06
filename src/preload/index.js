import { contextBridge, ipcRenderer } from "electron";

const subscriptions = new Map();

function subscribe(channel, callback, transform = (value) => value) {
  const listener = (_event, value) => callback(transform(value));
  ipcRenderer.on(channel, listener);
  const dispose = () => ipcRenderer.removeListener(channel, listener);
  subscriptions.set(callback, dispose);
  return dispose;
}

contextBridge.exposeInMainWorld("mediaApi", {
  onCommand: (callback) => subscribe("media:command", callback),
  updateMapping: (mapping) => ipcRenderer.send("hotkey:update-mapping", mapping),
  getMapping: () => ipcRenderer.invoke("hotkey:get-mapping"),
  onHotkeyStatus: (callback) => subscribe("hotkey:status", callback),
});

contextBridge.exposeInMainWorld("windowApi", {
  minimize: () => ipcRenderer.send("window:minimize"),
  close: () => ipcRenderer.send("window:close"),
  toggleAlwaysOnTop: () => ipcRenderer.invoke("window:toggle-always-on-top"),
  isAlwaysOnTop: () => ipcRenderer.invoke("window:is-always-on-top"),
  toggleMaximize: () => ipcRenderer.invoke("window:toggle-maximize"),
  isMaximized: () => ipcRenderer.invoke("window:is-maximized"),
  onMaximizedChange: (callback) => subscribe("window:maximized", callback),
  setModeSize: (mode) => ipcRenderer.invoke("window:set-mode-size", mode),
  isAdmin: () => ipcRenderer.invoke("app:is-admin"),
  relaunchAdmin: () => ipcRenderer.invoke("app:relaunch-admin"),
});
