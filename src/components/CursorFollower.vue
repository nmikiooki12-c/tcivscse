<script setup>
// 游標：一個小點緊跟著滑鼠，外圈慢一點跟上（像有重量）。
// 移到可以點的東西上，外圈放大、小點消失；移到輸入框上整個隱藏，不擋住文字游標。
// 元素有 data-cursor="閱讀" 時，外圈變成一顆實心紫色圓，中間寫著那個字（告訴你點下去會做什麼）。
// 移動時：外圈順著移動方向拉長（越快拉越長），後面拖著一串越來越小的點，停下來就收回去。
// 只在有滑鼠的電腦上出現；手機、觸控和「減少動態效果」都不顯示。
import { reducedMotion } from '@/utils/motion'
import { onMounted, onBeforeUnmount, ref } from 'vue'

const ring = ref(null)
const dot = ref(null)
const TRAIL = 6
const trailEls = ref([])
const trail = Array.from({ length: TRAIL }, () => ({ x: -100, y: -100 }))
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

  // 拉長：外圈落後滑鼠越多（移動越快），就順著方向拉得越長、變得越扁
  const dx = x - rx
  const dy = y - ry
  const dist = Math.hypot(dx, dy)
  const stretch = state === 'label' ? 0 : Math.min(dist / 70, 0.7)
  const angle = Math.atan2(dy, dx)
  ring.value.style.transform =
    `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) rotate(${angle}rad) ` +
    `scale(${scale * (1 + stretch)}, ${scale * (1 - stretch * 0.45)}) rotate(${-angle}rad)`
  dot.value.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`

  // 尾巴：每一顆追前一顆，速度越快尾巴越清楚
  let px = x
  let py = y
  let trailMoving = false
  trail.forEach((t, i) => {
    t.x += (px - t.x) * follow(dt, 22 - i * 2)
    t.y += (py - t.y) * follow(dt, 22 - i * 2)
    const el = trailEls.value[i]
    if (el) {
      const k = 1 - i / TRAIL
      el.style.transform = `translate3d(${t.x}px, ${t.y}px, 0) translate(-50%, -50%) scale(${k})`
      el.style.opacity = state === 'idle' ? Math.min(1, dist / 30) * k * 0.6 : 0
    }
    if (Math.abs(px - t.x) > 0.2 || Math.abs(py - t.y) > 0.2) trailMoving = true
    px = t.x
    py = t.y
  })

  // 追上了就先停，下次滑鼠動再開始（省電）
  const settled = !trailMoving && Math.abs(x - rx) < 0.1 && Math.abs(y - ry) < 0.1 && Math.abs(target - scale) < 0.001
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
  trailEls.value.forEach((el) => el.classList.toggle('is-gone', !v))
}

const CLICKABLE = 'a, button, [role="tab"], label, select, summary'
const TEXT = 'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]'

const move = (e) => {
  x = e.clientX
  y = e.clientY
  if (!visible) {
    rx = x
    ry = y
    trail.forEach((t) => ((t.x = x), (t.y = y)))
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
    !reducedMotion()
  if (!ok) return
  enabled.value = true
  document.documentElement.classList.add('has-cursor')
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerover', over, { passive: true })
  window.addEventListener('pointerdown', down)
  window.addEventListener('pointerup', up)
  document.documentElement.addEventListener('pointerleave', leave)
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('has-cursor')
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
    <div v-for="i in TRAIL" :key="i" ref="trailEls" class="cursor-trail" aria-hidden="true"></div>
  </template>
</template>

<style scoped>
.cursor-ring,
.cursor-dot {
  position: fixed;
  left: 0;
  top: 0;
  /* 要蓋在所有東西之上（彩蛋視窗、面板、通知等 z-index 1100~1200），
     否則游標會被那些高層視窗遮住、彩蛋頁就看起來「沒有游標」 */
  z-index: 2147483647;
  border-radius: 50%;
  pointer-events: none;
  opacity: 0;
  transition:
    opacity var(--dur-1),
    width var(--dur-2) var(--ease-out),
    height var(--dur-2) var(--ease-out),
    background-color var(--dur-2) var(--ease-out),
    border-color var(--dur-2) var(--ease-out);
}
/* 紫色（輔色）：游標是網站裡少數用紫色的地方 */
.cursor-ring {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1.5px solid var(--brand);
}
.cursor-label {
  font-size: 0.8125rem;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
  opacity: 0;
  transform: scale(0.6);
  transition: opacity var(--dur-1), transform var(--dur-2) var(--ease-out);
}
/* 有字的狀態：實心紫色圓，字從中間放大出現 */
.cursor-ring[data-state='label'] {
  width: 84px;
  height: 84px;
  border-color: transparent;
  background: var(--brand);
}
.cursor-ring[data-state='label'] .cursor-label {
  opacity: 1;
  transform: none;
}
.cursor-dot {
  width: 7px;
  height: 7px;
  background: var(--brand);
}
.cursor-trail {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 2147483646;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brand);
  pointer-events: none;
  opacity: 0;
}
.cursor-trail.is-gone {
  display: none;
}
.is-visible {
  opacity: 1;
}
.cursor-ring[data-state='hover'] {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 14%, transparent);
}
.cursor-dot[data-state='hover'],
.cursor-dot[data-state='label'],
.cursor-ring[data-state='text'],
.cursor-dot[data-state='text'] {
  opacity: 0;
}
</style>
