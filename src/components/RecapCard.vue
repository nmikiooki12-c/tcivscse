<script setup>
// 首頁最上面的「學期回顧」入口：休業式那天中午出現，下學期開學前收起來（src/recap/data.js）。
// 整張卡就是一顆按鈕。右邊的珠子跟回顧裡是同一種，出現時飛進來一次就停住，不會一直動。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createPainter } from '@/recap/beads'
import { ring, rnd } from '@/recap/layouts'
import { reducedMotion } from '@/utils/motion'

const props = defineProps({ label: { type: String, required: true }, days: { type: Number, required: true } })
const box = ref(null)
const canvas = ref(null)
let painter = null
let ro = null
let raf = 0
let at = 0
function draw(k) {
  const w = box.value.clientWidth
  const h = box.value.clientHeight
  const wide = w > 640
  const size = wide ? h * 2.3 : w * 1.15
  const list = ring(props.days, { x: w - size * (wide ? 0.72 : 0.66), y: h * 0.62 - size * 0.42, w: size, h: size })
  painter.draw(
    list.map((b, i) => {
      const u = Math.max(0, Math.min(1, k * 1.5 - rnd(i, 6) * 0.5))
      const e = 1 - (1 - u) ** 4
      return { ...b, x: b.x + (1 - e) * w * 0.5, r: b.r * (wide ? 1.1 : 1), rgb: [1, 1, 1], a: b.x < w * (wide ? 0.42 : 0.5) && b.y < h * 0.9 ? 0 : 1 }
    }).filter((b) => b.a),
    w,
    h,
    [0.1, 0.06, 0.24, 0.3]
  )
}
function fit() {
  const dpr = Math.min(2, devicePixelRatio || 1)
  canvas.value.width = Math.round(box.value.clientWidth * dpr)
  canvas.value.height = Math.round(box.value.clientHeight * dpr)
  draw(at)
}
onMounted(() => {
  painter = createPainter(canvas.value, { keep: true })
  canvas.value = box.value.querySelector('canvas')
  at = reducedMotion() ? 1 : 0
  ro = new ResizeObserver(fit)
  ro.observe(box.value)
  if (at) return
  const t0 = performance.now()
  const tick = (t) => {
    at = Math.min(1, Math.max(0, (t - t0) / 1400))
    draw(at)
    if (at < 1) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
  setTimeout(() => painter?.dispose(), 900)
})
</script>

<template>
  <RouterLink to="/recap" class="rc-card">
    <span ref="box" class="sky" aria-hidden="true"><canvas ref="canvas"></canvas></span>
    <span class="body">
      <strong class="title">學期回顧</strong>
      <span class="sub">{{ label }}，學校上課 {{ days }} 天</span>
      <span class="go">看這學期</span>
    </span>
  </RouterLink>
</template>

<style scoped>
.rc-card {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: block;
  margin-top: 20px;
  border-radius: 30px;
  color: var(--rc-white);
  background: var(--rc-violet);
  box-shadow: var(--rim), 0 14px 36px -10px rgb(var(--brand-rgb) / 0.5);
  transition: transform 200ms var(--ease-out);
}
.rc-card:active {
  transform: scale(0.985);
}
.sky,
.sky canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.body {
  position: relative;
  display: grid;
  justify-items: start;
  padding: 24px 24px 24px;
}
.title {
  font-size: 1.875rem;
  font-weight: 800;
  line-height: 1.2;
}
.sub {
  max-width: 9.5em;
  margin-top: 6px;
  font-size: 1rem;
  line-height: 1.5;
}
.go {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-top: 18px;
  padding: 0 22px;
  border-radius: 22px;
  font-weight: 700;
  color: var(--rc-violet);
  background: var(--rc-white);
}
@media (min-width: 720px) {
  .rc-card {
    margin-top: 24px;
    border-radius: 32px;
  }
  .body {
    padding: 34px 36px;
  }
  .title {
    font-size: 2.5rem;
  }
  .sub {
    max-width: none;
    font-size: 1.0625rem;
  }
}
</style>
