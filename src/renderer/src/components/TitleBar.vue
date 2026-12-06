<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";

defineProps({ isPinned: Boolean });
defineEmits(["toggle-pin"]);

const isMaximized = ref(false);
let offMaxChange = null;

onMounted(() => {
  window.windowApi.isMaximized().then((value) => { isMaximized.value = value; });
  offMaxChange = window.windowApi.onMaximizedChange((value) => { isMaximized.value = value; });
});

onBeforeUnmount(() => offMaxChange?.());

function minimize() { window.windowApi.minimize(); }
function toggleMaximize() { window.windowApi.toggleMaximize().then((value) => { isMaximized.value = value; }); }
function close() { window.windowApi.close(); }
</script>

<template>
  <div class="titlebar">
    <span class="title">媒体热键客户端</span>
    <div class="titlebar-controls">
      <button class="ctl pin" :class="{ active: isPinned }" title="窗口置顶" @click="$emit('toggle-pin')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 17v5" />
          <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
        </svg>
      </button>
      <button class="ctl" title="最小化" @click="minimize">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /></svg>
      </button>
      <button class="ctl" :title="isMaximized ? '还原' : '最大化'" @click="toggleMaximize">
        <svg v-if="!isMaximized" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="8" y="8" width="14" height="14" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
      </button>
      <button class="ctl close" title="关闭" @click="close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 6 6 18" /><path d="m6 6 12 12" />
        </svg>
      </button>
    </div>
  </div>
</template>
