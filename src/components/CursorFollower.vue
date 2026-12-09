<script setup>
// 游標：一個小點緊跟著滑鼠，外圈慢一點跟上（像有重量）。
// 移到可以點的東西上，外圈放大、小點消失；移到輸入框上整個隱藏，不擋住文字游標。
// 元素有 data-cursor="閱讀" 時，外圈變成一顆實心紫色圓，中間寫著那個字（告訴你點下去會做什麼）。
// 只在有滑鼠的電腦上出現；手機、觸控和「減少動態效果」都不顯示。
import { onMounted, onBeforeUnmount, ref } from 'vue'

const ring = ref(null)
const dot = ref(null)
const label = ref('')
const enabled = ref(false)

let x = -100
let y = -100
let rx = -100
let ry = -100
let scale = 1
let frame = 0
let last = 0
let state = 'idle' // idle | hover | label | text
let pressed = false
let visible = false

// 依照經過的時間計算跟上的比例：60Hz、120Hz 螢幕看起來一樣快
const follow = (dt, speed) => 1 - Math.exp(-speed * dt)

function loop(now) {
  if (!ring.value) return (frame = 0)
  const dt = Math.min(0.05, (now - (last || now)) / 1000)
  last = now
  rx += (x - rx) * follow(dt, 16)
  ry += (y - ry) * follow(dt, 16)
  const target = (state === 'hover' ? 1.8 : 1) * (pressed ? 0.85 : 1)
  scale += (target - scale) * follow(dt, 14)

  ring.value.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scale})`
  dot.value.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`

  // 追上了就先停，下次滑鼠動再開始（省電）
  const settled = Math.abs(x - rx) < 0.1 && Math.abs(y - ry) < 0.1 && Math.abs(target - scale) < 0.001
  frame = settled ? 0 : requestAnimationFrame(loop)
  if (settled) last = 0
}
const wake = () => {
  if (!frame) frame = requestAnimationFrame(loop)
}

function setState(next, text = '') {
  if (text) label.value = text
  if (next === state || !ring.value) return
  state = next
  ring.value.dataset.state = next
  dot.value.dataset.state = next
  wake()
}
function setVisible(v) {
  if (v === visible || !ring.value) return
  visible = v
  ring.value.classList.toggle('is-visible', v)
  dot.value.classList.toggle('is-visible', v)
}

const CLICKABLE = 'a, button, [role="tab"], label, select, summary'
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]'

const move = (e) => {
  x = e.clientX
  y = e.clientY
  if (!visible) {
    rx = x
    ry = y
  }
  setVisible(true)
  wake()
}
const over = (e) => {
  const t = e.target
  const labeled = t.closest?.('[data-cursor]')
  if (labeled) return setState('label', labeled.dataset.cursor)
  setState(t.closest?.(TEXT) ? 'text' : t.closest?.(CLICKABLE) ? 'hover' : 'idle')
}
const down = () => {
  pressed = true
  wake()
}
const up = () => {
  pressed = false
  wake()
}
const leave = () => setVisible(false)

onMounted(() => {
  const ok =
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!ok) return
  enabled.value = true
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerover', over, { passive: true })
  window.addEventListener('pointerdown', down)
  window.addEventListener('pointerup', up)
  document.documentElement.addEventListener('pointerleave', leave)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerover', over)
  window.removeEventListener('pointerdown', down)
  window.removeEventListener('pointerup', up)
  document.documentElement.removeEventListener('pointerleave', leave)
})
</script>

<template>
  <template v-if="enabled">
    <div ref="ring" class="cursor-ring" aria-hidden="true"><span class="cursor-label">{{ label }}</span></div>
    <div ref="dot" class="cursor-dot" aria-hidden="true"></div>
  </template>
</template>

<style scoped>
.cursor-ring,
.cursor-dot {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 100;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0;
  transition:
    opacity var(--dur-1),
    width 0.5s var(--ease-out),
    height 0.5s var(--ease-out),
    background-color var(--dur-2) var(--ease-out),
    border-color var(--dur-2) var(--ease-out);
}
/* 淡紫色：在深色頁首和白色內容上都看得到，也維持「紫色＝可以點」的意思 */
.cursor-ring {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 1.5px solid color-mix(in srgb, var(--brand-light) 60%, transparent);
}
.cursor-label {
  font-size: 0.8125rem;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 0.25s, transform 0.5s var(--ease-out);
}
/* 有字的狀態：實心紫色圓，字從中間放大出現 */
.cursor-ring[data-state='label'] {
  width: 84px;
  height: 84px;
  border-color: transparent;
  background: var(--brand);
  box-shadow: 0 10px 30px -10px color-mix(in srgb, var(--brand) 70%, transparent);
}
.cursor-ring[data-state='label'] .cursor-label {
  opacity: 1;
  transform: none;
}
.cursor-dot {
  width: 5px;
  height: 5px;
  background: var(--brand-light);
}
.is-visible {
  opacity: 1;
}
.cursor-ring[data-state='hover'] {
  border-color: color-mix(in srgb, var(--brand-light) 35%, transparent);
  background: color-mix(in srgb, var(--brand-light) 12%, transparent);
}
.cursor-dot[data-state='hover'],
.cursor-dot[data-state='label'],
.cursor-ring[data-state='text'],
.cursor-dot[data-state='text'] {
  opacity: 0;
}
</style>
