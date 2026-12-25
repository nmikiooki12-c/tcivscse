<script setup>
// 元旦版首頁最上面的卡片（12/31–1/3）：年份站在地平線上，「0」是太陽或月亮。電腦左右排、手機上下排。
// 整片天空都能點，點哪裡煙火就在哪裡散開；12/31 晚上天空偶爾自己放一發小的。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { nyArrived, nyDay, nyLeft, nySun } from '@/constants/newyear'
import { createFireworks, fireworkColors } from '@/utils/fireworks'
import { reducedMotion } from '@/utils/motion'
import YearDigits from './YearDigits.vue'

const card = ref(null)
const canvas = ref(null)
let fw = null
let ro = null
let io = null
let idle = 0
let seen = false

const two = (n) => String(n).padStart(2, '0')
const left = computed(() => [Math.floor(nyLeft.value / 3600), Math.floor(nyLeft.value / 60) % 60, nyLeft.value % 60].map(two))
const sub = computed(() => {
  if (!nyArrived.value) return '明天放假。零點開著科網，整個畫面會放煙火'
  return nyDay.value === 1 ? '今天元旦，放假' : '連假到 1/3（日），星期一上課'
})

function build() {
  fw?.destroy()
  fw = createFireworks(canvas.value, { colors: fireworkColors(card.value, !nySun.value), still: reducedMotion() })
  fw.resize()
}
const unit = () => Math.min(110, Math.max(58, fw.size.w * 0.11))
function onSky(e) {
  if (e.target.closest('button')) return
  const r = canvas.value.getBoundingClientRect()
  fw.launch(e.clientX - r.left, e.clientY - r.top, unit())
}
// 按鈕：三發，散在年份上面那片天空
function fire() {
  const { w, h } = fw.size
  const wide = w > 640
  const u = unit()
  const x0 = wide ? 0.5 : 0.3
  ;[0, 1, 2].forEach((i) => fw.launch(w * (x0 + i * (wide ? 0.19 : 0.27) + Math.random() * 0.06), h * (0.24 + Math.random() * 0.22), u * (0.75 + Math.random() * 0.4), i * 190))
}
function idleFire() {
  idle = setTimeout(idleFire, 4200 + Math.random() * 2600)
  if (!seen || document.hidden || nySun.value || reducedMotion()) return
  const { w, h } = fw.size
  // 手機的字佔了左邊大半，自己放的只在右上角，不擋字
  const x0 = w > 640 ? 0.52 : 0.8
  fw.launch(w * (x0 + Math.random() * (0.94 - x0)), h * (0.13 + Math.random() * 0.16), unit() * 0.5)
}

onMounted(() => {
  build()
  ro = new ResizeObserver(() => fw.resize())
  ro.observe(canvas.value)
  io = new IntersectionObserver(([e]) => (seen = e.isIntersecting))
  io.observe(card.value)
  idle = setTimeout(idleFire, 2600)
})
// 日夜交替、黑白底切換：煙火的顏色跟著換
const theme = new MutationObserver(() => fw && build())
onMounted(() => theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }))
watch(nySun, () => build(), { flush: 'post' })
onBeforeUnmount(() => {
  clearTimeout(idle)
  ro?.disconnect()
  io?.disconnect()
  theme.disconnect()
  fw?.destroy()
})
</script>

<template>
  <section ref="card" class="ny-card" :class="nySun ? 'ny-day' : 'ny-night'" aria-labelledby="ny-title" @pointerdown="onSky">
    <canvas ref="canvas" class="sky" aria-hidden="true"></canvas>
    <div class="text">
      <h2 id="ny-title" class="title">{{ nyArrived ? '新年快樂' : '離 2027 年還有' }}</h2>
      <p v-if="!nyArrived" class="clock num" role="timer" data-no-i18n><span v-for="(p, i) in left" :key="i">{{ p }}</span></p>
      <p class="sub">{{ sub }}</p>
      <button type="button" class="fire" @click="fire">放煙火</button>
    </div>
    <YearDigits class="year" :arrived="nyArrived" :sun="nySun" />
  </section>
</template>

<style scoped>
.ny-card {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  margin-top: 20px;
  border-radius: 30px;
  color: var(--ny-ink);
  background: var(--ny-sky);
  box-shadow: var(--rim), 0 14px 36px var(--ny-shade);
  transition: background-color 1.2s ease;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}
.sky {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
}
.text {
  position: relative;
  z-index: 3;
  padding: 22px 22px 0;
  pointer-events: none;
}
.title {
  margin: 0;
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.25;
}
.clock {
  display: flex;
  margin: 2px 0 0;
  font-size: 2.75rem;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.clock span + span::before {
  content: ':';
  margin: 0 0.06em;
  opacity: 0.55;
}
.sub {
  margin: 6px 0 0;
  font-size: 0.875rem;
  color: var(--ny-ink-2);
}
.fire {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-top: 14px;
  padding: 0 20px;
  border: 0;
  border-radius: 22px;
  color: inherit;
  background: var(--ny-btn);
  -webkit-backdrop-filter: blur(12px) saturate(160%);
  backdrop-filter: blur(12px) saturate(160%);
  box-shadow: var(--rim);
  font-size: 0.9375rem;
  font-weight: 700;
  pointer-events: auto;
  transition: transform 160ms var(--ease-out);
}
.fire:active {
  transform: scale(0.97);
}
.fire:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
/* 年份站在卡片底邊，底下切掉一點點：像剛從地平線升上來 */
.year {
  justify-content: center;
  margin: 34px 0 -0.05em;
  font-size: min(35vw, 11rem);
  pointer-events: none;
}
@media (min-width: 720px) {
  .ny-card {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    min-height: 268px;
    margin-top: 24px;
    border-radius: 32px;
  }
  .text {
    align-self: center;
    padding: 28px 0 28px 36px;
  }
  .title {
    font-size: 1.75rem;
  }
  .clock {
    font-size: 4rem;
  }
  .sub {
    font-size: 1rem;
  }
  .year {
    margin: 0 44px -0.05em 0;
    font-size: clamp(9rem, 19vw, 16rem);
  }
}
</style>
