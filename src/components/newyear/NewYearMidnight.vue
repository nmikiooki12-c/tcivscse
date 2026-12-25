<script setup>
// 跨年那一刻：開著網站的人，不管在哪一頁，整個畫面變成夜空、年份從 2026 翻成 2027、放煙火，約 7 秒後自己收起來。
// 點一下就關。只有真的在看（分頁沒有藏起來）的時候才放，之後打開的人不會補放。
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { nyArrived } from '@/constants/newyear'
import { welcomeOpen } from '@/composables/useWelcome'
import { createFireworks, fireworkColors } from '@/utils/fireworks'
import { reducedMotion } from '@/utils/motion'
import YearDigits from './YearDigits.vue'

const open = ref(false)
const turned = ref(false)
const el = ref(null)
const canvas = ref(null)
let fw = null
let timers = []

function close() {
  if (open.value) welcomeOpen.value = false
  open.value = false
  timers.forEach(clearTimeout)
  timers = []
}
watch(nyArrived, async (v, old) => {
  if (!v || old !== false || document.hidden) return
  // 看過這個就不用再播 1/1 的「新年快樂」歡迎畫面
  try {
    localStorage.setItem('cse-welcome-ny', '2027')
  } catch {}
  turned.value = false
  open.value = true
  welcomeOpen.value = true // 提示、更新小卡先讓開
  await nextTick()
  fw = createFireworks(canvas.value, { colors: fireworkColors(el.value, true), still: reducedMotion() })
  fw.resize()
  const { w, h } = fw.size
  const u = Math.min(190, Math.max(84, Math.min(w, h) * 0.2))
  timers.push(setTimeout(() => (turned.value = true), 420))
  // 位置先排好：左右輪流、高低錯開，不會疊在年份上
  const at = [[0.24, 0.24], [0.76, 0.2], [0.48, 0.13], [0.16, 0.42], [0.86, 0.4], [0.34, 0.3], [0.66, 0.29], [0.2, 0.16], [0.82, 0.14], [0.5, 0.38], [0.14, 0.28], [0.72, 0.42], [0.36, 0.14], [0.88, 0.26], [0.52, 0.22]]
  at.forEach(([x, y], i) => fw.launch(w * x, h * y, u * [1, 0.8, 1.15][i % 3], 900 + i * 300))
  timers.push(setTimeout(close, reducedMotion() ? 3500 : 7000))
})
function onLeave() {
  fw?.destroy()
  fw = null
}
function tap(e) {
  if (e.key === 'Escape') close()
}
window.addEventListener('keydown', tap)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', tap)
  close()
  onLeave()
})
</script>

<template>
  <Transition name="ny-mid" @after-leave="onLeave">
    <div v-if="open" ref="el" class="ny-mid ny-night" role="status" aria-label="2027 新年快樂" @click="close">
      <canvas ref="canvas" class="sky" aria-hidden="true"></canvas>
      <p class="hi">新年快樂</p>
      <YearDigits class="year" :arrived="turned" />
    </div>
  </Transition>
</template>

<style scoped>
.ny-mid {
  position: fixed;
  inset: 0;
  z-index: 299;
  isolation: isolate;
  display: grid;
  align-content: end;
  justify-items: center;
  overflow: hidden;
  color: var(--ny-ink);
  background: var(--ny-sky);
}
.sky {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
}
.hi {
  position: relative;
  z-index: 3;
  margin: 0 0 32px;
  font-size: clamp(1.75rem, 5vw, 3rem);
  font-weight: 800;
}
.year {
  margin-bottom: -0.05em;
  font-size: min(37vw, 56vh);
}
.ny-mid-enter-active {
  transition: opacity 360ms var(--ease-out);
}
.ny-mid-leave-active {
  transition: opacity 600ms var(--ease-out);
}
.ny-mid-enter-from,
.ny-mid-leave-to {
  opacity: 0;
}
</style>
