export const MOUSE_BUTTONS = Object.freeze({ middle: 3, x1: 4, x2: 5 });

export const ACTION_OPTIONS = Object.freeze([
  { value: "", label: "无" },
  { value: "toggle-play", label: "播放 / 暂停" },
  { value: "seek-back", label: "回退 5s" },
  { value: "seek-forward", label: "前进 5s" },
  { value: "seek-back-10", label: "回退 10s" },
  { value: "seek-forward-10", label: "前进 10s" },
  { value: "speed-down", label: "倍速 -0.25" },
  { value: "speed-up", label: "倍速 +0.25" },
  { value: "volume-down", label: "音量 -10%" },
  { value: "volume-up", label: "音量 +10%" },
  { value: "mute", label: "静音 / 取消静音" },
]);

export const DEFAULT_MAPPING = Object.freeze({
  middle: "",
  x1: "toggle-play",
  x2: "seek-back",
});

export const ACTION_LABELS = Object.freeze(
  Object.fromEntries(ACTION_OPTIONS.filter((item) => item.value).map((item) => [item.value, item.label])),
);

export function isMediaCommand(command) {
  return typeof command === "string" && Object.hasOwn(ACTION_LABELS, command);
}

export function normalizeMapping(input) {
  const mapping = { ...DEFAULT_MAPPING };
  if (!input || typeof input !== "object") return mapping;
  for (const key of Object.keys(MOUSE_BUTTONS)) {
    const value = input[key];
    mapping[key] = value === "" || isMediaCommand(value) ? value : DEFAULT_MAPPING[key];
  }
  return mapping;
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

// 这个函数会被序列化后在 webview 内执行，不能引用外层变量。
export function controlMediaInPage(command) {
  const videos = Array.from(document.querySelectorAll("video"));
  if (!videos.length) return { ok: false, reason: "no-video", command };

  const ranked = videos.map((video, index) => {
    const rect = video.getBoundingClientRect();
    const area = Math.max(0, rect.width) * Math.max(0, rect.height);
    const visible = rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
    const active = !video.paused && !video.ended;
    return { video, index, score: area + (visible ? 1e9 : 0) + (active ? 2e9 : 0) + (video.currentTime > 0 ? 1e6 : 0) };
  });
  ranked.sort((a, b) => b.score - a.score || a.index - b.index);
  let video = ranked[0].video;

  const clampNumber = (value, min, max) => Math.min(Math.max(value, min), max);
  const seek = (delta) => {
    const upper = Number.isFinite(video.duration) ? video.duration : Number.POSITIVE_INFINITY;
    video.currentTime = clampNumber((video.currentTime || 0) + delta, 0, upper);
  };

  if (command === "toggle-play") {
    const playing = videos.find((item) => !item.paused && !item.ended);
    if (playing) video = playing;
    if (video.paused || video.ended) void video.play().catch(() => {});
    else video.pause();
  } else if (command === "seek-back") seek(-5);
  else if (command === "seek-forward") seek(5);
  else if (command === "seek-back-10") seek(-10);
  else if (command === "seek-forward-10") seek(10);
  else if (command === "speed-down") video.playbackRate = clampNumber(Math.round((video.playbackRate - 0.25) * 100) / 100, 0.25, 3);
  else if (command === "speed-up") video.playbackRate = clampNumber(Math.round((video.playbackRate + 0.25) * 100) / 100, 0.25, 3);
  else if (command === "volume-down") {
    video.muted = false;
    video.volume = clampNumber(Math.round((video.volume - 0.1) * 100) / 100, 0, 1);
  } else if (command === "volume-up") {
    video.muted = false;
    video.volume = clampNumber(Math.round((video.volume + 0.1) * 100) / 100, 0, 1);
  } else if (command === "mute") video.muted = !video.muted;
  else return { ok: false, reason: "unknown-command", command };

  return {
    ok: true,
    command,
    paused: video.paused,
    currentTime: video.currentTime,
    playbackRate: video.playbackRate,
    volume: video.volume,
    muted: video.muted,
    videoCount: videos.length,
  };
}

export function mediaCommandSource(command) {
  if (!isMediaCommand(command)) return "";
  return `(${controlMediaInPage.toString()})(${JSON.stringify(command)})`;
}
