<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { ACTION_LABELS } from "../../shared/media.js";
import TitleBar from "./components/TitleBar.vue";
import VideoView from "./components/VideoView.vue";
import SettingsPanel from "./components/SettingsPanel.vue";

const mode = ref("video");
const url = ref("https://www.bilibili.com/");
const urlInput = ref("https://www.bilibili.com/");
const isPinned = ref(false);
const isMaximized = ref(false);
const isAdmin = ref(false);
const frameless = ref(false);
const videoViewRef = ref(null);
const addressInput = ref("https://www.bilibili.com/");
const currentUrl = ref("");
const favorites = ref([]);
const feedbackText = ref("");
let feedbackTimer = null;
let offMaxChange = null;
let offHotkeyStatus = null;

onMounted(async () => {
  isPinned.value = await window.windowApi.isAlwaysOnTop();
  isMaximized.value = await window.windowApi.isMaximized();
  isAdmin.value = await window.windowApi.isAdmin();
  offMaxChange = window.windowApi.onMaximizedChange((value) => { isMaximized.value = value; });
  offHotkeyStatus = window.mediaApi.onHotkeyStatus((status) => {
    if (!status?.ok) ElMessage.warning(status?.message || "侧键钩子没起来，先看看原生模块。");
  });
  window.windowApi.setModeSize(mode.value);
  try {
    const saved = JSON.parse(localStorage.getItem("favorites") || "[]");
    favorites.value = Array.isArray(saved) ? saved.filter((item) => typeof item === "string") : [];
  } catch {
    favorites.value = [];
  }
});

onBeforeUnmount(() => {
  offMaxChange?.();
  offHotkeyStatus?.();
  clearTimeout(feedbackTimer);
});

watch(mode, (value) => window.windowApi.setModeSize(value));

async function togglePin() { isPinned.value = await window.windowApi.toggleAlwaysOnTop(); }

async function relaunchAdmin() {
  const result = await window.windowApi.relaunchAdmin();
  if (!result?.ok) {
    ElMessage.warning(result?.error ? `管理员重启没起来：${result.error}` : "管理员重启没起来。");
  }
}

function toggleFrameless() { frameless.value = !frameless.value; }
function minimize() { window.windowApi.minimize(); }
function toggleMaximize() { window.windowApi.toggleMaximize().then((value) => { isMaximized.value = value; }); }
function closeWin() { window.windowApi.close(); }
function goVideo() { mode.value = "video"; }
function goSettings() { mode.value = "settings"; }

function resolveUrl(input) {
  const value = input.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[\w-]+(\.[\w-]+)+([/:]|$)/.test(value)) return "https://" + value;
  return "https://search.bilibili.com/all?keyword=" + encodeURIComponent(value);
}

function navigate() {
  const target = resolveUrl(addressInput.value);
  if (!target) return;
  url.value = target;
  addressInput.value = target;
  videoViewRef.value?.loadURL(target);
}

function goBack() { videoViewRef.value?.goBack(); }
function reload() { currentUrl.value = ""; videoViewRef.value?.reload(); }
function onNavigated(value) {
  currentUrl.value = value;
  if (value && !value.startsWith("about:")) addressInput.value = value;
}

const isFavorite = computed(() => favorites.value.includes(currentUrl.value));
const canFavorite = computed(() => !!currentUrl.value && !currentUrl.value.startsWith("about:"));

function toggleFavorite() {
  const value = currentUrl.value;
  if (!value || value.startsWith("about:")) return;
  const index = favorites.value.indexOf(value);
  if (index >= 0) favorites.value.splice(index, 1);
  else favorites.value.unshift(value);
  localStorage.setItem("favorites", JSON.stringify(favorites.value));
}
function removeFavorite(value) {
  const index = favorites.value.indexOf(value);
  if (index >= 0) favorites.value.splice(index, 1);
  localStorage.setItem("favorites", JSON.stringify(favorites.value));
}
function openFavorite(value) {
  url.value = value;
  addressInput.value = value;
  videoViewRef.value?.loadURL(value);
}
function openUrl() {
  const target = resolveUrl(urlInput.value);
  if (!target) return;
  url.value = target;
  addressInput.value = target;
  videoViewRef.value?.loadURL(target);
}

function onFeedback(result) {
  if (!result?.ok) {
    feedbackText.value = result?.reason === "no-video" ? "这个页面还没找到视频" : "页面还没准备好，等它加载完再按";
  } else if (result.command === "toggle-play") {
    feedbackText.value = result.paused ? "已暂停" : "播放中";
  } else if (result.command === "speed-up" || result.command === "speed-down") {
    feedbackText.value = `${result.playbackRate.toFixed(2)}×`;
  } else if (result.command === "volume-up" || result.command === "volume-down") {
    feedbackText.value = `音量 ${Math.round(result.volume * 100)}%`;
  } else {
    feedbackText.value = ACTION_LABELS[result.command] || "已执行";
  }
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { feedbackText.value = ""; }, 1200);
}
</script>

<template>
  <div class="app-shell" :class="[mode, { frameless }]">
    <TitleBar v-show="mode === 'settings'" :is-pinned="isPinned" @toggle-pin="togglePin" />

    <div v-show="mode === 'video' && !frameless" class="video-titlebar">
      <span class="title">媒体热键客户端</span>
      <button v-if="!isAdmin" class="admin-warn" title="当前非管理员权限，原神前台时侧键会失效。点击以管理员重启" @click="relaunchAdmin">⚠ 以管理员重启</button>
      <span v-else class="admin-ok" title="管理员权限，侧键可在游戏前台生效">✓ 管理员</span>

      <div class="vtb-actions">
        <button class="fctl" :class="{ active: isPinned }" title="窗口置顶" @click="togglePin">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
          </svg>
        </button>
        <button class="fctl" :class="{ active: frameless }" title="沉浸（隐藏标题栏和工具栏）" @click="toggleFrameless">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M16 3h3a2 2 0 0 1 2 2v3" /><path d="M8 21H5a2 2 0 0 1-2-2v-3" /><path d="M16 21h3a2 2 0 0 0 2-2v-3" />
          </svg>
        </button>
        <button class="fctl" title="打开设置" @click="goSettings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </div>

      <div class="vtb-window">
        <button class="fctl" title="最小化" @click="minimize"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /></svg></button>
        <button class="fctl" :title="isMaximized ? '还原' : '最大化'" @click="toggleMaximize">
          <svg v-if="!isMaximized" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /></svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="14" height="14" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>
        </button>
        <button class="fctl close" title="关闭" @click="closeWin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg></button>
      </div>
    </div>

    <div v-show="mode === 'video' && !frameless" class="browser-bar">
      <button class="fctl" title="后退" @click="goBack"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg></button>
      <button class="fctl" title="刷新" @click="reload"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M3 21v-5h5" /></svg></button>
      <el-input v-model="addressInput" class="addr" size="small" placeholder="输入网址或搜索关键词，回车跳转" @keyup.enter="navigate" />
      <el-dropdown trigger="click" @command="openFavorite">
        <button class="fctl bookmark" :class="{ active: isFavorite }" title="收藏夹"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg><svg class="caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg></button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item :disabled="!canFavorite" @click="toggleFavorite">{{ isFavorite ? "★ 取消收藏当前页" : "☆ 收藏当前页" }}</el-dropdown-item>
            <el-dropdown-item v-for="favorite in favorites" :key="favorite" :command="favorite" divided><div class="fav-row"><span class="fav-url">{{ favorite }}</span><span class="fav-del" title="删除收藏" @click.stop="removeFavorite(favorite)">✕</span></div></el-dropdown-item>
            <el-dropdown-item v-if="!favorites.length" disabled divided>暂无收藏</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <div class="body">
      <main class="content">
        <VideoView v-show="mode === 'video'" ref="videoViewRef" :url="url" @navigated="onNavigated" @feedback="onFeedback" />
        <div v-show="mode === 'settings'" class="settings-area">
          <div class="urlbar">
            <el-input v-model="urlInput" size="small" placeholder="视频网址，回车打开" @keyup.enter="openUrl" />
            <el-button size="small" @click="openUrl">打开</el-button>
            <el-button size="small" type="primary" @click="goVideo">返回视频</el-button>
          </div>
          <SettingsPanel />
        </div>
      </main>
    </div>

    <button v-show="mode === 'video' && frameless" class="vtb-restore" title="显示标题栏" @click="toggleFrameless">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></svg>
    </button>

    <transition name="fade">
      <div v-if="feedbackText" class="hotkey-feedback">{{ feedbackText }}</div>
    </transition>
  </div>
</template>
