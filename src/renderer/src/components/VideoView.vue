<script setup>
import { onMounted, onUnmounted, ref, watch } from "vue";
import { mediaCommandSource } from "../../../shared/media.js";

const props = defineProps({ url: String });
const emit = defineEmits(["navigated", "feedback"]);
const webview = ref(null);
let offCommand = null;

function onNavigated(event) {
  if (event?.url) emit("navigated", event.url);
}

onMounted(() => {
  offCommand = window.mediaApi.onCommand(async (command) => {
    const source = mediaCommandSource(command);
    if (!source || !webview.value) {
      emit("feedback", { ok: false, reason: "no-video", command });
      return;
    }
    try {
      const result = await webview.value.executeJavaScript(source);
      emit("feedback", result ?? { ok: false, reason: "no-video", command });
    } catch {
      emit("feedback", { ok: false, reason: "webview-not-ready", command });
    }
  });
  webview.value?.addEventListener("did-navigate", onNavigated);
  webview.value?.addEventListener("did-navigate-in-page", onNavigated);
});

onUnmounted(() => {
  offCommand?.();
  webview.value?.removeEventListener("did-navigate", onNavigated);
  webview.value?.removeEventListener("did-navigate-in-page", onNavigated);
});

watch(() => props.url, (url) => {
  if (url && webview.value) webview.value.loadURL(url).catch(() => {});
});

function goBack() { webview.value?.goBack(); }
function reload() { webview.value?.reload(); }
function loadURL(url) { webview.value?.loadURL(url).catch(() => {}); }

defineExpose({ goBack, reload, loadURL });
</script>

<template>
  <div class="video-view">
    <webview
      ref="webview"
      :src="props.url"
      webpreferences="contextIsolation=yes,nodeIntegration=no,sandbox=yes"
    ></webview>
  </div>
</template>
