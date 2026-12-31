<script setup>
// 把一座獎座拿起來看：從架上那一格飛到中間變大，換成真的 3D（src/trophies/trophy3d.js），拖著轉，放手會自己慢慢停。
// 關掉時轉回正面、飛回架上。飛的時候用架上的圖；3D 載不下來就看圖。做法跟 EggHold.vue 一樣。
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useGame3D } from '@/eggs/three/useGame3D'
import { reducedMotion } from '@/utils/motion'
import { buzz } from '@/utils/haptics'
import TrophyArt from './TrophyArt.vue'

const props = defineProps({
  item: { type: Object, required: true },
  cellOf: { type: Function, required: true } // 架上那一座的圖
})
const emit = defineEmits(['close'])
const reduced = reducedMotion()
const touch = matchMedia('(pointer: coarse)').matches

const root = ref(null)
const canvas = ref(null)
const frame = ref(null)
const flyer = ref(null)
const landed = ref(false)
const live = ref(false)
const leaving = ref(false)
const grabbing = ref(false)
const turned = ref(false)

const place = (v) => {
  const f = frame.value.getBoundingClientRect()
  const c = canvas.value.getBoundingClientRect()
  v?.frame(f.left - c.left, f.top - c.top, f.width, f.height)
}
const { mode, view } = useGame3D(
  async () => {
    const m = await import('./trophy3d')
    const v = await m.createTrophy3D(canvas.value, { item: props.item, reduced })
    place(v)
    v.render(0)
    return v
  },
  (dt, now, v) => {
    if (landed.value && !live.value && !leaving.value) {
      live.value = true
      v.spin() // 轉一圈停在正面，看得出來可以轉
    }
    v.render(live.value ? dt : 0)
  },
  { actor: false }
)

// ---------- 從架上飛出來、飛回去 ----------
function flight(back) {
  const a = props.cellOf(props.item.id)?.getBoundingClientRect()
  const b = frame.value.getBoundingClientRect()
  if (!a?.width || a.bottom < 0 || a.top > innerHeight) return null
  const dx = a.left + a.width / 2 - (b.left + b.width / 2)
  const dy = a.top + a.height / 2 - (b.top + b.height / 2)
  const k = a.width / b.width
  const steps = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24
    const far = back ? t * t * (3 - 2 * t) : Math.pow(1 - t, 3) // 1 = 在架上，0 = 在中間
    return { transform: `translate(${(dx * far).toFixed(1)}px, ${(dy * far - 90 * far * (1 - far)).toFixed(1)}px) scale(${(1 + (k - 1) * far).toFixed(4)})` }
  })
  return flyer.value.animate(steps, { duration: back ? 380 : 520, easing: 'linear', fill: 'both' })
}
onMounted(async () => {
  document.documentElement.classList.add('egg-held') // 後面的頁面不要捲
  ro = new ResizeObserver(() => place(view()))
  ro.observe(root.value)
  ro.observe(frame.value)
  await nextTick()
  root.value?.focus({ preventScroll: true })
  buzz('tap')
  const fly = !reduced && flight(false)
  if (fly) {
    await fly.finished.catch(() => {})
    fly.cancel()
  }
  landed.value = true
})
let closing = false
async function close() {
  if (closing) return
  closing = true
  if (live.value && !reduced) await view().home() // 先轉回架上的角度，換回圖才不會跳
  leaving.value = true
  live.value = false
  const fly = !reduced && flight(true)
  if (fly) await fly.finished.catch(() => {})
  emit('close')
}

// ---------- 手 ----------
const fingers = new Map()
let gap = 0
let moved = 0
const spread = () => {
  const [a, b] = [...fingers.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function down(e) {
  if (!live.value || closing || e.button > 0) return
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
  if (!f || closing) return
  const dx = e.clientX - f.x
  const dy = e.clientY - f.y
  f.x = e.clientX
  f.y = e.clientY
  if (fingers.size === 2) {
    const g = spread()
    view().zoom(g / (gap || g))
    gap = g
  } else if (fingers.size === 1) {
    view().drag(dx, dy)
    if ((moved += Math.abs(dx)) > 60) turned.value = true
  }
}
function up(e) {
  if (!fingers.delete(e.pointerId) || fingers.size) return
  grabbing.value = false
  view()?.drop()
}
const wheel = (e) => view()?.zoom(Math.exp(-e.deltaY * 0.0016))
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
function onKey(e) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close()
  } else if (ARROWS[e.key] && live.value && !closing) {
    e.preventDefault()
    view().nudge(...ARROWS[e.key])
    turned.value = true
  }
}

let ro = null
onBeforeUnmount(() => {
  ro?.disconnect()
  document.documentElement.classList.remove('egg-held')
})
</script>

<template>
  <Teleport to="body">
    <div ref="root" class="hold" :class="{ leaving }" role="dialog" aria-modal="true" :aria-label="`${item.name}的獎座`" tabindex="-1" @keydown="onKey">
      <div class="back" aria-hidden="true"></div>
      <canvas
        ref="canvas"
        class="view"
        :class="{ on: live, grabbing }"
        role="img"
        aria-label="可以拖著轉的獎座"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="up"
        @wheel.prevent="wheel"
      ></canvas>
      <div class="space">
        <div ref="frame" class="frame">
          <span ref="flyer" class="flyer" :class="{ off: live }"><TrophyArt :item="item" eager /></span>
        </div>
      </div>
      <div class="foot">
        <p class="say" :class="{ on: mode === 'failed' ? landed : live && !turned }" aria-live="polite">{{ mode === 'failed' ? '3D 沒有載入，先看圖' : touch ? '拖著轉，兩指放大' : '拖著轉，滾輪放大' }}</p>
        <h2 data-no-i18n>{{ item.name }}</h2>
        <p><span>{{ item.year }} 學年度</span> <span>{{ item.event }}</span></p>
        <p><span>{{ item.cat }}</span><template v-if="item.teacher"><span class="gap"></span><span data-no-i18n>指導 {{ item.teacher }}</span></template></p>
      </div>
      <button type="button" class="shut" aria-label="放回去" @click="close">×</button>
    </div>
  </Teleport>
</template>

<style scoped>
.hold {
  position: fixed;
  inset: 0;
  z-index: 1090;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  color: var(--ink);
  outline: 0;
  -webkit-user-select: none;
  user-select: none;
}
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
  touch-action: none; /* 手指拖曳是轉獎座，不是捲動頁面 */
  transition: opacity 180ms linear;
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
  padding-top: calc(env(safe-area-inset-top) + 44px);
  pointer-events: none;
}
.frame {
  width: min(78vw, 420px, calc((100dvh - 260px) * 0.6));
  aspect-ratio: 296 / 470;
}
.flyer {
  position: relative;
  z-index: 2;
  display: block;
  will-change: transform;
}
.flyer.off {
  opacity: 0;
  transition: opacity 160ms linear 160ms;
}
.foot {
  position: relative;
  padding: 8px var(--gutter) calc(env(safe-area-inset-bottom) + 28px);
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
.foot h2 {
  margin: 0 0 6px;
  font-size: clamp(1.875rem, 8vw, 2.25rem);
  font-weight: 700;
  line-height: 1.15;
}
.foot p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--ink-2);
}
.gap {
  display: inline-block;
  width: 1em;
}
.foot .say {
  margin-bottom: 14px;
  text-align: center;
  opacity: 0;
  transition: opacity 300ms var(--ease-out);
}
.foot .say.on {
  opacity: 1;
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
.leaving .back {
  opacity: 0;
  pointer-events: none;
}
/* 電腦：獎座在正中間，名字在左下 */
@media (min-width: 900px) {
  .foot {
    margin-top: -132px;
    padding-bottom: 44px;
  }
  .foot h2 {
    font-size: 3rem;
  }
  .foot p {
    font-size: 1rem;
  }
  .foot .say {
    position: absolute;
    bottom: 44px;
    left: 0;
    right: 0;
    margin: 0;
  }
  .frame {
    width: min(460px, calc((100dvh - 150px) * 0.63));
  }
  .space {
    padding-top: 0;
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
