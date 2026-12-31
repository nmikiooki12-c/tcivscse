<script setup>
// 一座全國賽前三名的玻璃獎座（競賽成績那一列點進來，網址多 ?trophy=）：整個畫面只有得獎人的名字和獎座，可以拖著轉。
// 從被點的那一列展開，關掉縮回那一列（AwardsView.vue 量位置）。
// 先放算好的圖，3D（trophy3d.js）下載好才換上；沒有 WebGL、開省流量的就一直是圖。只有在動的時候才畫。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { theme } from '@/stores/theme'
import { reducedMotion } from '@/utils/motion'
import { stageLayout, WIDE } from './data'
import TrophyArt from './TrophyArt.vue'

const props = defineProps({ item: { type: Object, required: true } })
const emit = defineEmits(['close'])

const root = ref(null)
const stage = ref(null)
const canvas = ref(null)
const who = ref(null)
const size = ref(null)
const layout = computed(() => size.value && stageLayout(size.value.w, size.value.h, props.item.name, size.value.edge))
const px = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, `${v}px`]))

// ---------- 3D ----------
const live = ref(false)
const held = ref(false)
let view = null
let gone = false
let raf = 0
let last = 0
function frame(t) {
  raf = 0
  if (!view) return
  view.render(last ? (t - last) / 1000 : 0)
  last = t
  if (view.moving()) raf = requestAnimationFrame(frame)
  else last = 0
}
const run = () => (raf ||= requestAnimationFrame(frame))
function drop3D() {
  live.value = false
  cancelAnimationFrame(raf)
  raf = 0
  view?.dispose()
  view = null
}
async function load() {
  if (navigator.connection?.saveData) return
  try {
    // 展開的動畫做完才開始算 3D，才不會卡
    const [{ createTrophy3D }] = await Promise.all([import('./trophy3d'), new Promise((r) => setTimeout(r, reducedMotion() ? 0 : 480))])
    if (gone) return
    const v = await createTrophy3D(canvas.value, { item: props.item, layout: layout.value, reduced: reducedMotion() })
    if (gone) return v.dispose()
    canvas.value.addEventListener('webglcontextlost', drop3D, { once: true }) // 手機切走太久會被收走：退回圖
    view = v
    v.setLayout(layout.value)
    v.render(0)
    live.value = true
    v.spin()
    run()
  } catch (e) {
    console.warn('獎座的 3D 打不開，只放圖', e)
  }
}
watch(theme, () => {
  view?.setColors()
  run()
})

// ---------- 拖著轉 ----------
let from = null
function down(e) {
  if (!view || e.button) return
  from = { x: e.clientX, y: e.clientY }
  stage.value.setPointerCapture(e.pointerId)
  held.value = true
  view.grab()
  run()
}
function move(e) {
  if (!from) return
  view?.drag(e.clientX - from.x, e.clientY - from.y)
  from = { x: e.clientX, y: e.clientY }
}
function up() {
  if (!from) return
  from = null
  held.value = false
  view?.drop()
  run()
}

let ro = null
function measure() {
  const el = stage.value
  const next = { w: el.clientWidth, h: el.clientHeight, edge: parseFloat(getComputedStyle(who.value).paddingLeft) }
  if (size.value?.w === next.w && size.value?.h === next.h) return
  size.value = next
  view?.setLayout(layout.value)
  run()
}
function onKey(e) {
  if (e.key === 'Escape') emit('close')
  if (e.key !== 'Tab') return
  e.preventDefault() // 裡面只有關閉一個按鈕
  root.value.querySelector('.shut').focus()
}
onMounted(() => {
  document.documentElement.classList.add('sheet-open')
  root.value.focus({ preventScroll: true })
  measure()
  ro = new ResizeObserver(measure)
  ro.observe(stage.value)
  load()
})
onBeforeUnmount(() => {
  gone = true
  ro?.disconnect()
  document.documentElement.classList.remove('sheet-open')
  drop3D()
})
</script>

<template>
  <div ref="root" class="trophy" :class="{ wide: size?.w >= WIDE }" role="dialog" aria-modal="true" :aria-label="`${item.name}的獎座`" tabindex="-1" @keydown="onKey">
    <div ref="stage" class="stage" :class="{ live, held }" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
      <div v-if="layout" class="still" aria-hidden="true" data-no-i18n>
        <span v-for="w in layout.words" :key="`${w.x}-${w.y}`" class="word" :style="px({ left: w.x, top: w.y - w.size * 0.88, fontSize: w.size })">{{ w.text }}</span>
        <span class="spot" :style="px({ left: layout.box.x, top: layout.box.y, width: layout.box.w })"><TrophyArt :item="item" /></span>
      </div>
      <canvas ref="canvas" aria-hidden="true"></canvas>
    </div>
    <div ref="who" class="who">
      <h2><span>{{ `第 ${item.rank} 名` }}</span> <span>{{ item.cat }}</span></h2>
      <p><span>{{ `${item.year} 學年度` }}</span> <span>{{ item.event }}</span></p>
      <p v-if="item.teacher"><span>指導</span> <span data-no-i18n>{{ item.teacher }}</span></p>
    </div>
    <button type="button" class="shut" aria-label="關閉" @click="emit('close')"><AppIcon name="close" :size="22" /></button>
  </div>
</template>

<style scoped>
.trophy {
  --pad: 20px;
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: calc(env(safe-area-inset-top) + 72px) 0 calc(env(safe-area-inset-bottom) + 28px);
  overflow: hidden;
  background: var(--bg);
  color: var(--ink);
  outline: none;
}
.stage {
  position: relative;
  flex: 0 1 620px;
  min-height: 0;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.stage.live {
  cursor: grab;
}
.stage.held {
  cursor: grabbing;
}
canvas,
.still {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
canvas {
  opacity: 0;
  transition: opacity 240ms var(--ease-out);
}
.live canvas {
  opacity: 1;
}
.still {
  transition: opacity 240ms var(--ease-out);
}
.live .still {
  opacity: 0;
}
.word {
  position: absolute;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}
.spot {
  position: absolute;
}
.who {
  flex: none;
  padding: 20px var(--pad) 0;
}
.who h2 {
  margin: 0 0 4px;
  font-size: 1.5rem;
  line-height: 1.3;
}
.who p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.55;
  color: var(--ink-2);
}
.shut {
  position: absolute;
  top: calc(env(safe-area-inset-top) + 14px);
  right: 16px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--glass-border);
  border-radius: 50%;
  background: var(--glass-bg);
  box-shadow: var(--glass-shadow);
  color: var(--ink);
  transition: transform 160ms var(--ease-out);
}
.shut:active {
  transform: scale(0.95);
}
.shut:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}

/* 寬的：名字橫著撐滿，說明放左下角 */
.wide {
  --pad: clamp(32px, 6vw, 96px);
}
.wide .stage {
  flex-basis: 760px;
}
.wide .who {
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 0; /* 往上疊在舞台的左下角 */
  padding-top: 0;
  pointer-events: none;
}
.wide .who h2 {
  font-size: clamp(1.5rem, 2.6vw, 2.125rem);
}

/* 從那一列展開、縮回那一列；網址直接打開的（沒有那一列）只有淡入 */
.trophy-enter-active {
  transition:
    clip-path 460ms var(--ease-drawer),
    opacity 100ms ease;
}
.trophy-leave-active {
  transition:
    clip-path 300ms var(--ease-drawer),
    opacity 140ms ease 160ms;
}
.trophy-enter-to,
.trophy-leave-from {
  clip-path: inset(0 0 0 0 round 0);
}
.trophy-enter-from,
.trophy-leave-to {
  clip-path: inset(var(--from, 0 0 0 0) round 16px);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .trophy-enter-active,
  .trophy-leave-active {
    transition: opacity 140ms ease;
  }
  .trophy-enter-from,
  .trophy-leave-to {
    clip-path: none;
  }
}
</style>
