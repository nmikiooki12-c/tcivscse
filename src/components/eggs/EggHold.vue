<script setup>
// 把自己找到的蛋拿起來看：蛋從蛋盒那一格飛到中間變大，換成真的 3D（src/eggs/three/hold3d.js），拖著轉，放手像不倒翁晃回來。
// 下面是名字、第幾顆找到、最高分；右邊一排是自己的其他顆，點了直接換。關掉時飛回蛋盒裡它那一格。
// 飛的時候用的是蛋圖（跟蛋盒同一張），3D 準備好才換上去；3D 載不下來就看圖。沒有 WebGL 的裝置用平面塗色版，一樣能轉。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGame3D } from '@/eggs/three/useGame3D'
import { reducedMotion } from '@/utils/motion'
import { buzz, tapFeel } from '@/utils/haptics'
import EggArt from './EggArt.vue'

const props = defineProps({
  id: { type: String, required: true },
  items: { type: Array, required: true }, // 拿得起來的：{ id, name, line, best, act, game }（act 是按鈕上的字，沒有就沒按鈕；game = 按了會進遊戲）
  cellOf: { type: Function, required: true } // 蛋盒裡那一格的蛋圖
})
const emit = defineEmits(['update:id', 'close', 'act'])
const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const reduced = reducedMotion()
const touch = matchMedia('(pointer: coarse)').matches

const root = ref(null)
const canvas = ref(null)
const frame = ref(null)
const flyer = ref(null)
const strip = ref(null)
const landed = ref(false) // 蛋圖飛到定位了
const live = ref(false) // 換成 3D 了
const leaving = ref(false)
const stay = ref(false) // 進遊戲：底色留著，等遊戲蓋過來
const grabbing = ref(false)
const HINT = 'egg-hold-turned'
const hint = ref(!seen())
function seen() {
  try {
    return !!localStorage.getItem(HINT)
  } catch {
    return false
  }
}
const egg = computed(() => props.items.find((e) => e.id === props.id) ?? props.items[0])

const place = (v) => {
  const f = frame.value.getBoundingClientRect()
  const c = canvas.value.getBoundingClientRect()
  v?.frame(f.left - c.left, f.top - c.top, f.width, f.height)
}
const { mode, view } = useGame3D(
  async () => {
    const m = await import('@/eggs/three/hold3d')
    const v = m.createHold3D(canvas.value, { id: props.id, reduced })
    place(v)
    v.render(0) // 先畫一次，飛到的時候才不會頓一下
    return v
  },
  (dt, now, v) => {
    if (landed.value && !live.value && !leaving.value) {
      live.value = true
      // 落地：裡面沉一下，再轉一圈停在正面（看得出來可以轉）
      v.jolt(1.6, -0.9)
      v.spin(15)
    }
    v.render(live.value ? dt : 0)
  },
  { actor: false }
)
const say = computed(() => (mode.value === 'failed' ? '3D 沒有載入，先看圖' : touch ? '拖著轉，兩指放大' : '拖著轉，滾輪放大'))

// ---------- 從蛋盒飛出來、飛回去 ----------
function flight(cell, back) {
  const a = cell?.getBoundingClientRect()
  const b = frame.value.getBoundingClientRect()
  if (!a?.width) return null
  const dx = a.left + a.width / 2 - (b.left + b.width / 2)
  const dy = a.top + a.height / 2 - (b.top + b.height / 2)
  const k = a.width / b.width
  const n = 24
  const arc = Math.min(70, 24 + Math.abs(dy) * 0.12)
  const steps = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    // 1 = 在蛋盒裡，0 = 在中間
    const far = back ? t * t * (3 - 2 * t) : Math.pow(1 - t, 3)
    const grow = back ? far : Math.max(0, Math.pow(1 - t, 2.4) - Math.sin(t * Math.PI) * 0.05)
    const lift = -4 * arc * far * (1 - far)
    const tilt = Math.sin(t * Math.PI) * (dx > 0 ? -9 : 9)
    return { transform: `translate(${(dx * far).toFixed(1)}px, ${(dy * far + lift).toFixed(1)}px) rotate(${tilt.toFixed(1)}deg) scale(${(1 + (k - 1) * grow).toFixed(4)})` }
  })
  return flyer.value.animate(steps, { duration: back ? 400 : 560, easing: 'linear', fill: 'both' })
}
async function open() {
  await nextTick()
  root.value?.focus({ preventScroll: true })
  const fly = !reduced && flight(props.cellOf(props.id), false)
  buzz('tap')
  if (fly) {
    await fly.finished.catch(() => {})
    fly.cancel()
  }
  landed.value = true
}
let closing = false
/** instant：遊戲已經蓋上來了，不用飛 */
async function close(instant = false) {
  if (closing) return
  closing = true
  leaving.value = true
  live.value = false
  if (!instant && !reduced) {
    const cell = props.cellOf(props.id)
    const r = cell?.getBoundingClientRect()
    const fly = r && r.bottom > 0 && r.top < innerHeight && flight(cell, true)
    if (fly) await fly.finished.catch(() => {})
    else await new Promise((ok) => setTimeout(ok, 200))
    buzz('tap')
  }
  emit('close')
}
/** 按鈕：遊戲的話，蛋從現在的位置跳進去，這一頁等遊戲蓋上來再收（EggProgress.vue 的 act） */
function act() {
  if (closing) return
  live.value = false
  if (egg.value.game) stay.value = leaving.value = true
  emit('act', props.id, flyer.value.firstElementChild, close)
}

function pick(id) {
  if (id === props.id || closing) return
  tapFeel()
  view()?.show(id)
  emit('update:id', id)
}
watch(
  () => props.id,
  () => nextTick(() => strip.value?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })),
  { immediate: true }
)

// ---------- 手 ----------
const fingers = new Map()
let moved = 0
let gap = 0
const spread = () => {
  const [a, b] = [...fingers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function down(e) {
  if (!live.value || e.button > 0) return
  canvas.value.setPointerCapture?.(e.pointerId)
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (fingers.size === 1) {
    moved = 0
    grabbing.value = true
    view().grab()
  } else if (fingers.size === 2) gap = spread()
}
function move(e) {
  const f = fingers.get(e.pointerId)
  if (!f) return
  const dx = e.clientX - f.x
  const dy = e.clientY - f.y
  f.x = e.clientX
  f.y = e.clientY
  if (fingers.size === 2) {
    const g = spread()
    view().zoom(g / (gap || g))
    gap = g
    moved = 99
    return
  }
  if (fingers.size > 2) return
  moved += Math.abs(dx) + Math.abs(dy)
  view().drag(dx, dy)
  if (moved > 60 && hint.value) learned()
}
function up(e) {
  if (!fingers.delete(e.pointerId) || fingers.size) return
  grabbing.value = false
  view()?.drop()
  // 沒有拖：點到哪一邊就從哪一邊推一下
  if (moved < 6 && e.type === 'pointerup') {
    const r = frame.value.getBoundingClientRect()
    view()?.poke(e.clientX < r.left + r.width / 2 ? 1 : -1)
    tapFeel()
  }
}
const wheel = (e) => view()?.zoom(Math.exp(-e.deltaY * 0.0016))
function learned() {
  hint.value = false
  try {
    localStorage.setItem(HINT, '1')
  } catch {}
}
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
function onKey(e) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close()
  } else if (ARROWS[e.key] && live.value) {
    e.preventDefault()
    view().nudge(...ARROWS[e.key])
    if (hint.value) learned()
  } else if (e.key === 'Tab') {
    // 焦點留在這一頁裡
    const all = [...root.value.querySelectorAll('button')]
    const at = all.indexOf(document.activeElement)
    const to = e.shiftKey ? (at <= 0 ? all.length - 1 : at - 1) : at === all.length - 1 ? 0 : at + 1
    e.preventDefault()
    all[to]?.focus()
  }
}

let prev = ''
let ro = null
onMounted(() => {
  prev = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  ro = new ResizeObserver(() => place(view()))
  ro.observe(root.value)
  ro.observe(frame.value)
  open()
})
onBeforeUnmount(() => {
  ro?.disconnect()
  document.documentElement.style.overflow = prev
})
</script>

<template>
  <Teleport to="body">
    <div ref="root" class="hold" :class="{ leaving, stay }" role="dialog" aria-modal="true" :aria-label="egg.name" tabindex="-1" @keydown="onKey">
      <div class="back" aria-hidden="true"></div>
      <canvas
        ref="canvas"
        class="view"
        :class="{ on: live, grabbing }"
        role="img"
        aria-label="可以拖著轉的彩蛋"
        data-cursor="拖曳旋轉"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="up"
        @wheel.prevent="wheel"
      ></canvas>
      <div class="space">
        <div ref="frame" class="frame">
          <span ref="flyer" class="flyer" :class="{ off: live }"><EggArt :id="egg.id" :gold="egg.id === 'gold'" /></span>
        </div>
        <p class="say" :class="{ on: mode === 'failed' ? landed : live && hint }" aria-live="polite">{{ say }}</p>
      </div>
      <div class="foot">
        <div class="plate">
          <Transition name="swap" mode="out-in">
            <div :key="egg.id" class="who">
              <h2>{{ egg.name }}</h2>
              <p>{{ egg.line }}</p>
              <p v-if="egg.best" class="num">{{ egg.best }}</p>
            </div>
          </Transition>
          <button v-if="egg.act" type="button" class="btn act" @click="act">{{ egg.act }}</button>
        </div>
        <ul v-if="items.length > 1" ref="strip" class="strip" aria-label="自己的彩蛋">
          <li v-for="e in items" :key="e.id">
            <button type="button" :aria-label="e.name" :aria-current="e.id === egg.id || undefined" @click="pick(e.id)"><EggArt :id="e.id" :gold="e.id === 'gold'" /></button>
          </li>
        </ul>
      </div>
      <button type="button" class="shut" aria-label="放回蛋盒" @click="close()">×</button>
    </div>
  </Teleport>
</template>

<style scoped>
.hold {
  position: fixed;
  inset: 0;
  z-index: 1090; /* 遊戲（1100）的下面：進遊戲時讓遊戲蓋過來 */
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  color: var(--ink);
  outline: 0;
  -webkit-user-select: none;
  user-select: none;
}
/* 底色自己一層，蛋飛的時候只有底色淡進來 */
.back {
  position: absolute;
  inset: 0;
  background: var(--bg);
  animation: hold-in 300ms var(--ease-out);
  transition: opacity 320ms var(--ease-out) 60ms;
}
@keyframes hold-in {
  from {
    opacity: 0;
  }
}
.view {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  background: var(--bg);
  cursor: grab;
  touch-action: none; /* 手指拖曳是轉蛋，不是捲動頁面 */
  transition: opacity 140ms linear;
}
.view.grabbing {
  cursor: grabbing;
}
.view.on {
  opacity: 1;
}
.space {
  position: relative;
  display: grid;
  place-items: center;
  padding-top: calc(env(safe-area-inset-top) + 40px);
  pointer-events: none;
}
.frame {
  width: min(66vw, 400px, calc((100dvh - 330px) * 0.7));
  aspect-ratio: 200 / 256;
}
.flyer {
  position: relative;
  z-index: 2;
  display: block;
  will-change: transform;
}
.flyer.off {
  opacity: 0;
  transition: opacity 120ms linear 140ms; /* 3D 蓋上來之後圖才拿掉，中間不會閃 */
}
.say {
  position: absolute;
  bottom: 4px;
  margin: 0;
  font-size: 0.9375rem;
  color: var(--ink-2);
  opacity: 0;
  transition: opacity 300ms var(--ease-out);
}
.say.on {
  opacity: 1;
}
.foot {
  position: relative;
  display: grid;
  gap: 18px;
  padding: 14px 0 calc(env(safe-area-inset-bottom) + 18px);
  pointer-events: none;
  animation: foot-in 420ms var(--ease-out) 180ms backwards;
  transition: opacity 180ms var(--ease-out);
}
@keyframes foot-in {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
}
.foot button {
  pointer-events: auto;
}
.plate {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  min-height: 84px;
  padding: 0 var(--gutter);
}
.who h2 {
  margin: 0 0 6px;
  font-size: clamp(1.875rem, 8vw, 2.25rem);
  font-weight: 700;
  line-height: 1.15;
}
.who p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.5;
  color: var(--ink-2);
}
.act {
  flex: none;
  min-height: 46px;
}
.swap-enter-active {
  transition: opacity 260ms var(--ease-out), transform 260ms var(--ease-out);
}
.swap-leave-active {
  transition: opacity 100ms linear;
}
.swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.swap-leave-to {
  opacity: 0;
}
/* 自己的其他顆：手上這一顆浮起來，其他的退後 */
.strip {
  display: flex;
  margin: 0;
  padding: 10px calc(var(--gutter) - 6px) 0;
  overflow-x: auto;
  list-style: none;
  scrollbar-width: none;
  pointer-events: auto;
}
.strip::-webkit-scrollbar {
  display: none;
}
.strip button {
  display: block;
  width: 52px;
  padding: 0 6px 6px;
  border: 0;
  background: none;
  opacity: 0.5;
  transform-origin: 50% 90%;
  transition: opacity 200ms var(--ease-out), transform 320ms var(--ease-glass);
}
.strip [aria-current] {
  opacity: 1;
  transform: translateY(-6px) scale(1.12);
}
@media (hover: hover) and (pointer: fine) {
  .strip button:hover {
    opacity: 1;
  }
}
.shut {
  position: absolute;
  top: calc(env(safe-area-inset-top) + 14px);
  right: 16px;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: var(--clear);
  box-shadow: var(--clear-edge);
  color: var(--ink);
  font-size: 1.375rem;
  line-height: 1;
  animation: hold-in 300ms var(--ease-out);
  transition: opacity 160ms var(--ease-out);
}
.leaving .foot,
.leaving .shut,
.leaving .say,
.leaving .back {
  opacity: 0;
  pointer-events: none;
}
/* 進遊戲時底色留著，等遊戲蓋過來 */
.leaving.stay .back {
  opacity: 1;
}
/* 電腦：名字在左下，蛋盒在右下，蛋在正中間 */
@media (min-width: 900px) {
  .foot {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    padding: 0 var(--gutter) 40px;
  }
  .plate {
    display: grid;
    justify-items: start;
    justify-content: start;
    gap: 18px;
    padding: 0;
  }
  .who h2 {
    font-size: 3rem;
  }
  .who p {
    font-size: 1rem;
  }
  .strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, 60px);
    justify-content: end;
    width: 420px;
    padding: 10px 0 0;
    overflow: visible;
  }
  .strip button {
    width: 60px;
  }
  .space {
    padding-top: 24px;
  }
  .frame {
    width: min(420px, calc((100dvh - 300px) * 0.78));
  }
  /* 字和蛋盒在兩邊，中間讓給蛋 */
  .foot {
    margin-top: -90px;
  }
}
@media (max-height: 560px) {
  .who h2 {
    font-size: 1.5rem;
  }
  .frame {
    width: calc((100dvh - 210px) * 0.7);
  }
}
@media (prefers-reduced-motion: reduce) {
  .back,
  .foot,
  .shut {
    animation: none;
  }
}
</style>
