<script setup>
import { onMounted, reactive } from "vue";
import { ElMessage } from "element-plus";
import { ACTION_OPTIONS, normalizeMapping } from "../../../shared/media.js";

const ACTIONS = ACTION_OPTIONS.map((item) => ({ ...item, value: item.value || "none" }));
const form = reactive({ middle: "none", x1: "toggle-play", x2: "seek-back" });

function toSend(value) { return value === "none" ? "" : value; }
function currentMapping() {
  return { middle: toSend(form.middle), x1: toSend(form.x1), x2: toSend(form.x2) };
}
function setForm(mapping) {
  const normalized = normalizeMapping(mapping);
  form.middle = normalized.middle || "none";
  form.x1 = normalized.x1 || "none";
  form.x2 = normalized.x2 || "none";
}

async function applyMapping() {
  const mapping = currentMapping();
  window.mediaApi.updateMapping(mapping);
  localStorage.setItem("side-mapping", JSON.stringify(mapping));
  ElMessage.success("鼠标键映射已保存");
}

async function resetDefault() {
  setForm({ middle: "", x1: "toggle-play", x2: "seek-back" });
  await applyMapping();
}

onMounted(async () => {
  try {
    const saved = localStorage.getItem("side-mapping");
    if (saved) {
      setForm(JSON.parse(saved));
      window.mediaApi.updateMapping(currentMapping());
    } else {
      setForm(await window.mediaApi.getMapping());
    }
  } catch {}
});
</script>

<template>
  <div class="settings-panel">
    <h3>鼠标键映射</h3>
    <p style="color: var(--el-text-color-secondary); font-size: 13px; margin-top: -4px">
      全局生效：即使窗口在后台或游戏前台，按下鼠标键也会控制网页内正在播放的视频。
    </p>

    <div class="sec-title">鼠标中键</div>
    <el-select v-model="form.middle" placeholder="选择动作" style="width: 100%">
      <el-option v-for="action in ACTIONS" :key="action.value" :label="action.label" :value="action.value" />
    </el-select>

    <div class="sec-title">鼠标前侧键（X1）</div>
    <el-select v-model="form.x1" placeholder="选择动作" style="width: 100%">
      <el-option v-for="action in ACTIONS" :key="action.value" :label="action.label" :value="action.value" />
    </el-select>

    <div class="sec-title">鼠标后侧键（X2）</div>
    <el-select v-model="form.x2" placeholder="选择动作" style="width: 100%">
      <el-option v-for="action in ACTIONS" :key="action.value" :label="action.label" :value="action.value" />
    </el-select>

    <div style="margin-top: 24px; display: flex; gap: 12px">
      <el-button type="primary" @click="applyMapping">保存</el-button>
      <el-button @click="resetDefault">恢复默认</el-button>
    </div>

    <p style="color: var(--el-text-color-secondary); font-size: 12px; margin-top: 20px">
      注：若游戏以管理员运行、本应用未提权，非提权钩子可能收不到游戏前台时的按键——请以管理员运行本应用。
    </p>
  </div>
</template>
