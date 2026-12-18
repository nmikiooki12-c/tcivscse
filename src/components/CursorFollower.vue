<script setup>
// 游標：一個小點緊跟著滑鼠，外圈慢一點跟上（像有重量）。
// 移到可以點的東西上，外圈放大、小點消失；移到輸入框上整個隱藏，不擋住文字游標。
// 元素有 data-cursor="閱讀" 時，外圈變成一顆實心紫色圓，中間寫著那個字（告訴你點下去會做什麼）。
// 移動時：外圈順著移動方向拉長（越快拉越長），後面拖著一串越來越小的點，停下來就收回去。
// 只在有滑鼠的電腦上出現；手機、觸控和「減少動態效果」都不顯示（中途在「我的帳號」打開減少動態，也會馬上換回系統游標）。
// 系統游標整站藏起來（base.css 的 has-cursor），所以這個游標一定要在最上層：
// 2026-12-17 前它的層級是 100，被放大的終端機、彩蛋、通知小卡等蓋住，滑鼠就「不見了」。現在搬到 body 底下、放最高層。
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
let state = 'idle' // idle | hover | label | text | native（用系統游標的互動區）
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

// 可以點的東西：外圈放大（取代系統的手指）。不能點的（停用的按鈕等）維持一般的樣子。
// 不是 a／button 但可以點的元素，加 role="button"／role="link" 或 data-clickable 就好
const CLICKABLE = [
  'a[href]',
  'button',
  'label',
  'select',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="radio"]',
  'input[type="checkbox"]',
  'input[type="radio"]',
  'input[type="range"]',
  'input[type="button"]',
  'input[type="submit"]',
  'input[type="reset"]',
  'input[type="file"]',
  'input[type="color"]',
  '[data-clickable]'
].join(', ')
const DISABLED = ':disabled, [aria-disabled="true"]'
// 打字的地方：自訂游標收起來，換成系統的文字游標（base.css 同一串選擇器）
const TEXT = [
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="file"], [type="color"], [type="image"], :disabled)',
  'textarea:not(:disabled)',
  '[contenteditable="true"]',
  '[contenteditable=""]'
].join(', ')

// 用系統游標的互動區（data-native-cursor，例如消消樂的十字）：在裡面自訂游標收起來，移出去就回來
const NATIVE = '[data-native-cursor]'

let lastTarget = null
function classify(t) {
  if (!t?.closest) return setState('idle')
  if (t.closest(NATIVE)) return setState('native')
  if (t.closest(TEXT)) return setState('text')
  const labeled = t.closest('[data-cursor]')
  if (labeled && !labeled.matches(DISABLED)) return setState('label', labeled.dataset.cursor)
  const hit = t.closest(CLICKABLE)
  setState(hit && !hit.matches(DISABLED) && !hit.closest('[inert]') ? 'hover' : 'idle')
}

const move = (e) => {
  x = e.clientX
  y = e.clientY
  if (!visible) {
    rx = x
    ry = y
    trail.forEach((t) => ((t.x = x), (t.y = y)))
  }
  setVisible(true)
  // 底下的東西換了但沒有 pointerover（例如面板關掉、按鈕變停用），移動時也重新判斷一次，狀態才不會卡住
  if (e.target !== lastTarget) over(e)
  wake()
}
const over = (e) => {
  lastTarget = e.target
  classify(e.target)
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

// 開或關：滑鼠電腦、沒有減少動態才開。設定中途改了（我的帳號的「減少動態效果」、系統設定、接上／拔掉滑鼠）也跟著換，
// 關掉時一定把 has-cursor 拿掉，系統游標才會回來
const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)')
let motionObserver = null

function turnOn() {
  if (enabled.value) return
  enabled.value = true
  state = 'idle'
  visible = false
  lastTarget = null
  document.documentElement.classList.add('has-cursor')
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerover', over, { passive: true })
  window.addEventListener('pointerdown', down)
  window.addEventListener('pointerup', up)
  document.documentElement.addEventListener('pointerleave', leave)
}
function turnOff() {
  document.documentElement.classList.remove('has-cursor')
  cancelAnimationFrame(frame)
  frame = 0
  last = 0
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerover', over)
  window.removeEventListener('pointerdown', down)
  window.removeEventListener('pointerup', up)
  document.documentElement.removeEventListener('pointerleave', leave)
  enabled.value = false
}
const refresh = () => (fine.matches && !reducedMotion() ? turnOn() : turnOff())

onMounted(() => {
  refresh()
  fine.addEventListener('change', refresh)
  reduceMq.addEventListener('change', refresh)
  // 「我的帳號」的減少動態效果改的是 <html data-motion>
  motionObserver = new MutationObserver(refresh)
  motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
})

onBeforeUnmount(() => {
  turnOff()
  fine.removeEventListener('change', refresh)
  reduceMq.removeEventListener('change', refresh)
  motionObserver?.disconnect()
})
</script>

<template>
  <!-- 搬到 body 底下：不受 #app 裡任何層級影響，永遠蓋在面板、彩蛋、放大的終端機上面 -->
  <Teleport to="body">
    <template v-if="enabled">
      <div ref="ring" class="cursor-ring" aria-hidden="true"><span class="cursor-label">{{ label }}</span></div>
      <div ref="dot" class="cursor-dot" aria-hidden="true"></div>
      <div v-for="i in TRAIL" :key="i" ref="trailEls" class="cursor-trail" aria-hidden="true"></div>
    </template>
  </Teleport>
</template>

<style scoped>
/* 最上層：比網站裡任何面板、彩蛋（最高 2000）都高 */
.cursor-ring,
.cursor-dot {
  position: fixed;
  left: 0;
  top: 0;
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
.cursor-dot[data-state='text'],
.cursor-ring[data-state='native'],
.cursor-dot[data-state='native'] {
  opacity: 0;
}
</style>
