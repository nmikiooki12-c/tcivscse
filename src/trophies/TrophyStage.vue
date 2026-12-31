<script setup>
// 競賽成績最上面：一座全國賽前三名的玻璃獎座站在得獎人的名字前面，可以拖著轉；下面那一排照年份站，名次越前面越高，點了就換上去。
// 先放算好的圖，3D（trophy3d.js）下載好才換上；沒有 WebGL、開省流量的就一直是圖。只有在動的時候才畫。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { theme } from '@/stores/theme'
import { reducedMotion } from '@/utils/motion'
import { canForce } from '@/utils/mobileApp'
import { tapFeel } from '@/utils/haptics'
import { stageLayout, WIDE } from './data'
import TrophyArt from './TrophyArt.vue'

const props = defineProps({ items: { type: Array, required: true } })
// 預覽網址 ?trophy=3：直接看第 3 座
const asked = canForce() && Number(new URLSearchParams(location.search).get('trophy'))
const id = ref(props.items[asked - 1]?.id ?? props.items[0].id)
const now = computed(() => props.items.find((t) => t.id === id.value) ?? props.items[0])
const years = computed(() => {
  const out = []
  for (const t of props.items) {
    if (out.at(-1)?.year !== t.year) out.push({ year: t.year, list: [] })
    out.at(-1).list.push(t)
  }
  return out
})

const stage = ref(null)
const canvas = ref(null)
const row = ref(null)
const size = ref(null)
const layout = computed(() => size.value && stageLayout(size.value.w, size.value.h, now.value.name, size.value.edge))
const px = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, `${v}px`]))

// ---------- 3D ----------
const live = ref(false)
const held = ref(false)
const view = shallowRef(null)
let gone = false
let raf = 0
let last = 0
function frame(t) {
  const v = view.value
  raf = 0
  if (!v) return
  v.render(last ? (t - last) / 1000 : 0)
  last = t
  if (v.moving()) raf = requestAnimationFrame(frame)
  else last = 0
}
const run = () => (raf ||= requestAnimationFrame(frame))
function drop3D() {
  live.value = false
  cancelAnimationFrame(raf)
  raf = 0
  view.value?.dispose()
  view.value = null
}
async function load() {
  if (gone || navigator.connection?.saveData) return
  const item = now.value
  try {
    const { createTrophy3D } = await import('./trophy3d')
    if (gone) return
    const v = await createTrophy3D(canvas.value, { item, layout: layout.value, reduced: reducedMotion() })
    if (gone) return v.dispose()
    canvas.value.addEventListener('webglcontextlost', drop3D, { once: true }) // 手機切走太久會被收走：退回圖
    view.value = v
    v.setLayout(layout.value)
    v.render(0)
    live.value = true
    if (now.value !== item) v.show(now.value, layout.value).then(run)
    else v.spin()
    run()
  } catch (e) {
    console.warn('獎座的 3D 打不開，只放圖', e)
  }
}

function pick(t) {
  if (t.id === id.value) return
  tapFeel()
  id.value = t.id
}
watch(now, async (t, old) => {
  await nextTick()
  const on = row.value?.querySelector('[aria-checked="true"]')
  if (on && t.id !== old?.id) {
    const a = on.getBoundingClientRect()
    const b = row.value.getBoundingClientRect()
    row.value.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  if (view.value && ['id', 'rank', 'name', 'cat'].some((k) => t[k] !== old?.[k])) view.value.show(t, layout.value).then(run)
})
watch(theme, () => {
  view.value?.setColors()
  run()
})
// 方向鍵換一座（一整排只佔一個 Tab）
function onKey(e) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  const next = props.items[props.items.indexOf(now.value) + step]
  if (!next) return
  pick(next)
  nextTick(() => row.value.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }))
}

// ---------- 拖著轉（手機上下滑還是捲頁面） ----------
let from = null
function down(e) {
  if (!view.value || e.button) return
  from = { x: e.clientX, y: e.clientY }
  stage.value.setPointerCapture(e.pointerId)
  held.value = true
  view.value.grab()
  run()
}
function move(e) {
  if (!from) return
  view.value?.drag(e.clientX - from.x, e.pointerType === 'mouse' ? e.clientY - from.y : 0)
  from = { x: e.clientX, y: e.clientY }
}
function up() {
  if (!from) return
  from = null
  held.value = false
  view.value?.drop()
  run()
}

// 往下捲的時候跟著轉一點，不會像貼在頁面上
let top = 0
function onScroll() {
  if (!view.value) return
  const r = stage.value.getBoundingClientRect()
  if (r.bottom < 0) return
  view.value.lean(Math.min(0.7, Math.max(0, (top - r.top) / 700)))
  run()
}

let ro = null
function measure() {
  const el = stage.value
  const next = { w: el.clientWidth, h: el.clientHeight, edge: parseFloat(getComputedStyle(row.value).paddingLeft) || 0 }
  if (size.value?.w === next.w && size.value?.h === next.h) return
  size.value = next
  top = el.getBoundingClientRect().top + scrollY
  view.value?.setLayout(layout.value)
  run()
}
onMounted(() => {
  measure()
  ro = new ResizeObserver(measure)
  ro.observe(stage.value)
  addEventListener('scroll', onScroll, { passive: true })
  // 等頁面其他東西都好了再下載
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 600))
  idle(load, { timeout: 2500 })
})
onBeforeUnmount(() => {
  gone = true
  ro?.disconnect()
  removeEventListener('scroll', onScroll)
  drop3D()
})
</script>

<template>
  <section class="trophies" aria-label="全國賽前三名的獎座">
    <div ref="stage" class="stage" :class="{ live, held, wide: size?.w >= WIDE }" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
      <Transition name="cross">
        <div v-if="layout" :key="now.id" class="still" aria-hidden="true" data-no-i18n>
          <span v-for="w in layout.words" :key="`${w.x}-${w.y}`" class="word" :style="px({ left: w.x, top: w.y - w.size * 0.88, fontSize: w.size })">{{ w.text }}</span>
          <span class="spot" :style="px({ left: layout.box.x, top: layout.box.y, width: layout.box.w })"><TrophyArt :item="now" /></span>
        </div>
      </Transition>
      <canvas ref="canvas" role="img" :aria-label="`${now.name}的獎座`"></canvas>
      <Transition name="cross">
        <div :key="now.id" class="who">
          <h2><span>{{ `第 ${now.rank} 名` }}</span> <span>{{ now.cat }}</span></h2>
          <p><span>{{ `${now.year} 學年度` }}</span> <span>{{ now.event }}</span></p>
          <p v-if="now.teacher"><span>指導</span> <span data-no-i18n>{{ now.teacher }}</span></p>
        </div>
      </Transition>
    </div>

    <div ref="row" class="years" role="radiogroup" aria-label="選一座獎座" @keydown="onKey">
      <div v-for="y in years" :key="y.year" class="year" :class="{ on: y.year === now.year }">
        <div class="group">
          <button
            v-for="t in y.list"
            :key="t.id"
            type="button"
            role="radio"
            :class="`r${t.rank}`"
            :aria-checked="t.id === now.id"
            :tabindex="t.id === now.id ? 0 : -1"
            :aria-label="`${t.year} 學年度${t.event}，${t.cat}第 ${t.rank} 名，${t.name}`"
            data-no-i18n
            @click="pick(t)"
          >
            <TrophyArt :item="t" small />
          </button>
        </div>
        <span class="num" aria-hidden="true" data-no-i18n>{{ y.year }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.trophies {
  --pad: var(--edge, var(--gutter));
  margin: 0 calc(var(--pad) * -1) 28px;
}
.stage {
  position: relative;
  height: min(124vw, 540px); /* 手機第一個畫面就看得到下面那一排 */
  margin-bottom: 72px;
  touch-action: pan-y;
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
  overflow: hidden; /* 圖比獎座大一圈，不要讓整頁可以左右捲 */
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
  color: var(--ink);
}
.spot {
  position: absolute;
}
.who {
  position: absolute;
  top: calc(100% + 8px);
  left: var(--pad);
  pointer-events: none;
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
.who p + p {
  display: none;
}

/* ---------- 照年份站一排 ---------- */
.years {
  --k: 1;
  display: flex;
  gap: 14px;
  padding: 10px var(--pad) 4px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.years::-webkit-scrollbar {
  display: none;
}
.year {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
}
.group {
  display: flex;
  align-items: flex-end;
}
.group button {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 132px;
  min-width: 44px;
  padding: 0 4px 6px;
  border: 0;
  border-radius: 14px;
  background: none;
  -webkit-tap-highlight-color: transparent;
}
.group button > * {
  width: 77px;
  transform-origin: 50% 100%;
  transition: transform 200ms var(--ease-out);
}
.group .r2 > * {
  width: 57px;
}
.group .r3 > * {
  width: 42px;
}
.group button:active > * {
  transform: scale(0.95);
}
.group button:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: -2px;
}
.num {
  position: relative;
  padding-bottom: 14px;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
  color: var(--ink-2);
}
.on .num {
  font-weight: 700;
  color: var(--ink);
}
/* 現在站在上面的那一座 */
.group button {
  position: relative;
}
.group button::after {
  position: absolute;
  bottom: -34px;
  left: 50%;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  border-radius: 50%;
  background: var(--brand);
  content: '';
  opacity: 0;
  transform: scale(0.5);
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}
.group button[aria-checked='true']::after {
  opacity: 1;
  transform: none;
}

.cross-enter-active,
.cross-leave-active {
  transition: opacity 240ms var(--ease-out);
}
.cross-enter-from,
.cross-leave-to {
  opacity: 0;
}

:root.m-app .trophies {
  --edge: 16px;
}
/* 寬的：名字橫著，說明放左下角 */
.wide {
  height: clamp(420px, 48vw, 560px);
  margin-bottom: 20px;
}
.wide .who {
  top: auto;
  bottom: 14px;
}
.wide .who h2 {
  font-size: clamp(1.5rem, 2.6vw, 2.125rem);
}
.wide .who p + p {
  display: block;
}
@media (min-width: 1100px) {
  .trophies {
    margin-bottom: 40px;
  }
  .years {
    gap: 0;
    justify-content: space-between;
  }
  .group button {
    height: 112px;
    min-width: 40px;
    padding-inline: 0;
  }
  .group button > * {
    width: 58px;
  }
  .group .r2 > * {
    width: 42px;
  }
  .group .r3 > * {
    width: 30px;
  }
}
@media (hover: hover) and (pointer: fine) {
  .group button:hover > * {
    transform: translateY(-5px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .group button > *,
  .group button:hover > * {
    transform: none;
  }
}
</style>
