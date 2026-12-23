<script setup>
// 版本日誌的前後對比：同一頁的舊版和新版疊在一起，拖中間的玻璃把手左右看。
// 圖放在 public/images/changelog/<新版本>/<代號>-{before,after}{,-phone}.webp，窄螢幕看手機版的圖。
// 寫法看 src/utils/changelog.js 的「[對比 …]」。
import { computed, ref } from 'vue'

const props = defineProps({
  from: { type: String, required: true },
  to: { type: String, required: true },
  pages: { type: Array, required: true }
})

const i = ref(0)
const page = computed(() => props.pages[i.value])
const src = (id, side, phone) => `/images/changelog/${props.to}/${id}-${side}${phone ? '-phone' : ''}.webp`

const pos = ref(50)
const stage = ref(null)
const held = ref(false)
let drag = null

const clamp = (n) => Math.min(100, Math.max(0, n))
function place(e) {
  const r = stage.value.getBoundingClientRect()
  pos.value = clamp(((e.clientX - r.left) / r.width) * 100)
}
function down(e) {
  if (!e.isPrimary || e.button > 0) return
  drag = e.pointerId
  held.value = true
  stage.value.setPointerCapture(e.pointerId)
  place(e)
}
function move(e) {
  if (e.pointerId === drag) place(e)
}
function up(e) {
  if (e.pointerId !== drag) return
  drag = null
  held.value = false
}
function key(e) {
  const step = { ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 }[e.key]
  if (!step) return
  e.preventDefault()
  pos.value = clamp(pos.value + step)
}
</script>

<template>
  <div class="ba">
    <div v-if="pages.length > 1" class="segmented ba-tabs" role="tablist" aria-label="看哪一頁的對比">
      <button v-for="(p, n) in pages" :key="p.id" type="button" role="tab" :aria-selected="i === n" @click="i = n">{{ p.name }}</button>
    </div>
    <p class="ba-names num"><span>{{ from }}</span><span class="ba-new">{{ to }}</span></p>
    <div ref="stage" class="ba-stage" :class="{ 'is-held': held }" :style="{ '--p': `${pos}%` }" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
      <picture v-for="side in ['after', 'before']" :key="page.id + side" :class="`ba-${side}`">
        <source media="(min-width: 721px)" :srcset="src(page.id, side)" />
        <img :src="src(page.id, side, true)" :alt="`${page.name} ${side === 'before' ? from : to}`" loading="lazy" decoding="async" draggable="false" />
      </picture>
      <span class="ba-line" aria-hidden="true"></span>
      <button type="button" class="ba-handle" role="slider" aria-label="拖曳看新舊對比" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(pos)" @keydown="key">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" /></svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.ba {
  max-width: 760px;
  margin-top: 16px;
}
.ba-names {
  display: flex;
  justify-content: space-between;
  margin: 14px 0 6px;
  font-weight: 700;
  color: var(--ink-3);
}
.ba-new {
  color: var(--brand);
}
.ba-stage {
  position: relative;
  overflow: hidden;
  aspect-ratio: 1162 / 800;
  border-radius: 20px;
  background: var(--clear);
  cursor: ew-resize;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}
.ba-stage::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 0 0 1px var(--line);
  pointer-events: none;
}
.ba-stage img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
  pointer-events: none;
}
.ba-before img {
  clip-path: inset(0 calc(100% - var(--p)) 0 0);
}
.ba-line {
  position: absolute;
  inset: 0 auto 0 var(--p);
  width: 2px;
  margin-left: -1px;
  background: #fff;
  box-shadow: 0 0 8px rgb(20 16 40 / 0.35);
  pointer-events: none;
}
/* 把手：平常是一顆白玻璃，按住變成放大的透明水滴 */
.ba-handle {
  position: absolute;
  top: 50%;
  left: var(--p);
  z-index: 1;
  display: grid;
  place-items: center;
  width: 56px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.72);
  color: #1d1b26;
  -webkit-backdrop-filter: blur(10px) saturate(1.6);
  backdrop-filter: blur(10px) saturate(1.6);
  box-shadow: inset 1.25px 1.25px 0.75px -0.5px #fff, inset -1.25px -1.25px 0.75px -0.5px #fff, 0 8px 22px -6px rgb(20 16 40 / 0.4);
  transform: translate(-50%, -50%);
  transition: transform 200ms var(--ease-out), background-color 200ms ease;
  cursor: ew-resize;
}
.is-held .ba-handle {
  background: rgb(255 255 255 / 0.28);
  transform: translate(-50%, -50%) scale(1.18);
}
@media (max-width: 720px) {
  .ba-tabs {
    display: flex;
  }
  .ba-tabs button {
    flex: 1 1 0;
  }
  .ba-stage {
    aspect-ratio: 485 / 880;
  }
  /* 手機的圖很高，把手放上面一點，一捲到就看得到 */
  .ba-handle {
    top: 34%;
  }
}
</style>
