import { createRequire } from "node:module";
import { MOUSE_BUTTONS, normalizeMapping } from "../shared/media.js";

const require = createRequire(import.meta.url);
const { uIOhook } = require("uiohook-napi");

export class GlobalHotkeyManager {
  constructor(cooldownMs = 200) {
    this.cooldownMs = cooldownMs;
    this.mapping = { 4: "toggle-play", 5: "seek-back" };
    this.lastFiredByButton = new Map();
    this.started = false;
    this.listener = null;
    this.handleMouseDown = this.handleMouseDown.bind(this);
  }

  onCommand(listener) {
    this.listener = listener;
  }

  setMapping(mapping) {
    const normalized = normalizeMapping(mapping);
    this.mapping = {};
    for (const [key, button] of Object.entries(MOUSE_BUTTONS)) {
      if (normalized[key]) this.mapping[button] = normalized[key];
    }
  }

  getMapping() {
    return {
      middle: this.mapping[MOUSE_BUTTONS.middle] ?? "",
      x1: this.mapping[MOUSE_BUTTONS.x1] ?? "toggle-play",
      x2: this.mapping[MOUSE_BUTTONS.x2] ?? "seek-back",
    };
  }

  start() {
    if (this.started) return true;
    try {
      uIOhook.on("mousedown", this.handleMouseDown);
      uIOhook.start();
      this.started = true;
      console.log("[hotkeys] 全局侧键钩子已启动");
      return true;
    } catch (error) {
      console.error("[hotkeys] 全局钩子启动失败（原生模块需 electron-rebuild）:", error);
      return false;
    }
  }

  stop() {
    try {
      uIOhook.removeListener("mousedown", this.handleMouseDown);
      uIOhook.stop();
    } catch {}
    this.started = false;
  }

  handleMouseDown(event) {
    const command = this.mapping[event.button];
    if (!command) return;
    const now = Date.now();
    const last = this.lastFiredByButton.get(event.button) ?? 0;
    if (now - last < this.cooldownMs) return;
    this.lastFiredByButton.set(event.button, now);
    this.listener?.(command);
  }
}
