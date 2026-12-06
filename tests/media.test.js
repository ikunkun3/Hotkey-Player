import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTION_LABELS,
  DEFAULT_MAPPING,
  controlMediaInPage,
  mediaCommandSource,
  normalizeMapping,
} from "../src/shared/media.js";

function mockVideo({ x = 0, y = 0, width = 640, height = 360, paused = true, currentTime = 0, duration = 120 } = {}) {
  return {
    paused,
    ended: false,
    currentTime,
    duration,
    playbackRate: 1,
    volume: 0.5,
    muted: false,
    getBoundingClientRect: () => ({ left: x, top: y, right: x + width, bottom: y + height, width, height }),
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; },
  };
}

function withVideos(videos, callback) {
  const previousDocument = globalThis.document;
  const previousHeight = globalThis.innerHeight;
  const previousWidth = globalThis.innerWidth;
  globalThis.document = { querySelectorAll: (selector) => selector === "video" ? videos : [] };
  globalThis.innerHeight = 720;
  globalThis.innerWidth = 1280;
  try { return callback(); } finally {
    globalThis.document = previousDocument;
    globalThis.innerHeight = previousHeight;
    globalThis.innerWidth = previousWidth;
  }
}

test("默认侧键映射和原版一致", () => {
  assert.deepEqual(normalizeMapping(), DEFAULT_MAPPING);
  assert.equal(ACTION_LABELS["toggle-play"], "播放 / 暂停");
});

test("映射只接受白名单命令，并允许解除绑定", () => {
  assert.deepEqual(normalizeMapping({ middle: "volume-up", x1: "", x2: "bad-command" }), {
    middle: "volume-up",
    x1: "",
    x2: "seek-back",
  });
});

test("命令脚本拒绝未知命令，不接受代码拼接", () => {
  assert.equal(typeof mediaCommandSource("toggle-play"), "string");
  assert.equal(mediaCommandSource("');process.mainModule;//"), "");
  assert.equal(mediaCommandSource("__proto__"), "");
  assert.match(mediaCommandSource("seek-back"), /^\(function controlMediaInPage/);
});

test("无视频时返回明确原因", () => {
  withVideos([], () => assert.deepEqual(controlMediaInPage("toggle-play"), { ok: false, reason: "no-video", command: "toggle-play" }));
});

test("多视频页面优先控制正在播放的视频", () => {
  const background = mockVideo({ width: 1920, height: 1080 });
  const playing = mockVideo({ width: 320, height: 180, paused: false });
  withVideos([background, playing], () => {
    const result = controlMediaInPage("seek-forward");
    assert.equal(result.ok, true);
    assert.equal(result.videoCount, 2);
    assert.equal(playing.currentTime, 5);
    assert.equal(background.currentTime, 0);
  });
});

test("切换播放时暂停正在播放的视频，而不是最大的背景视频", () => {
  const background = mockVideo({ width: 1920, height: 1080 });
  const playing = mockVideo({ width: 320, height: 180, paused: false });
  withVideos([background, playing], () => {
    controlMediaInPage("toggle-play");
    assert.equal(playing.paused, true);
    assert.equal(background.paused, true);
  });
});

test("进度、倍速和音量都有边界", () => {
  const video = mockVideo({ currentTime: 119, duration: 120, paused: false });
  withVideos([video], () => {
    controlMediaInPage("seek-forward");
    assert.equal(video.currentTime, 120);
    for (let i = 0; i < 20; i += 1) controlMediaInPage("speed-up");
    assert.equal(video.playbackRate, 3);
    for (let i = 0; i < 20; i += 1) controlMediaInPage("volume-up");
    assert.equal(video.volume, 1);
    controlMediaInPage("mute");
    assert.equal(video.muted, true);
  });
});
