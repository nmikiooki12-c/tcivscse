<script setup>
// 「手機通知」開關：我的帳號 → 設定，和鈴鐺面板最下面用同一個。
import { computed, ref } from 'vue'
import { useAuth } from '@/stores/auth'
import { INSTALL_STEPS } from '@/utils/install'
import { disablePush, enablePush, pushAsking, pushDemo, pushOnFor, pushSupport } from '@/utils/push'

const { state } = useAuth()
const uid = computed(() => state.user?.uid ?? '')
const demo = computed(() => !uid.value && pushDemo())
const on = computed(() => pushOnFor(uid.value || (demo.value ? 'demo' : '')))
const busy = ref(false)
const busyNote = computed(() => (pushAsking.value ? '在跳出來的視窗按「允許」。' : '設定中…'))
const error = ref('')

const note = computed(() => {
  if (pushSupport.value === 'install') return `iPhone 要先把科網加到主畫面，從主畫面打開才能開通知。${INSTALL_STEPS.ios}`
  if (pushSupport.value === 'none') return '這個瀏覽器收不到通知，換成 Chrome、Edge 或 Safari 就可以。'
  if (pushSupport.value === 'blocked') return '這台裝置擋住了科網的通知，要到手機或瀏覽器的設定裡允許。'
  if (on.value) return '有新公告或科學會發通知時，這台裝置會跳出來。晚上 11 點到早上 7 點不會吵你。'
  return '有新公告時直接跳出來，不用打開科網看。'
})

async function toggle(e) {
  const want = e.target.checked
  busy.value = true
  error.value = ''
  if (want) error.value = await enablePush(uid.value)
  else await disablePush()
  busy.value = false
  e.target.checked = on.value
}
</script>

<template>
  <label class="push-row">
    <span class="push-text">
      <span class="push-title">手機通知</span>
      <span class="push-note">{{ busy ? busyNote : note }}</span>
      <span v-if="error" class="push-error" role="alert">{{ error }}</span>
    </span>
    <input v-if="pushSupport === 'ok'" type="checkbox" class="switch" :checked="on" :disabled="busy" @change="toggle" />
  </label>
</template>

<style scoped>
.push-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  min-height: 44px;
}
.push-row:has(input) {
  cursor: pointer;
}
.push-text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.push-title {
  font-weight: 800;
  color: var(--ink);
}
.push-note {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.push-error {
  font-size: 0.8125rem;
  color: var(--exam);
}
input {
  flex: none;
}
</style>
