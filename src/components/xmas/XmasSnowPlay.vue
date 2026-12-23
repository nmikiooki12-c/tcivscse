<script setup>
// 聖誕卡片上緣的積雪，可以玩：在雪上推，雪球越滾越大；滾去撞另一顆會跳上去；三顆就是雪人（src/utils/snowplay.js）。
// 沒有說明文字：右邊放一顆滾到一半的雪球，自己偶爾晃一下。直的滑還是捲頁面，橫的推才是推雪。
// 沒在動的時候不重畫。父元素要 position: relative。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createSnow } from '@/utils/snowplay'
import { reducedMotion } from '@/utils/motion'
import { buzz } from '@/utils/haptics'

const host = ref(null)
const canvas = ref(null)
const holding = ref(false)
let snow = null
let ctx = null
let raf = 0
let last = 0
let size = { w: 0, head: 0 }
let colors = {}
let played = false
let nudge = 0
let ro, mo

function readColors() {
  const css = getComputedStyle(document.documentElement)
  const v = (n) => css.getPropertyValue(n).trim()
  colors = { snow: v('--xmas-snow'), edge: v('--xmas-snow-line'), shade: v('--xmas-snow-shade'), red: v('--xmas-red'), coal: '#26302c', carrot: '#d9762f', twig: v('--xmas-twig') }
}
function fit() {
  const w = host.value.clientWidth
  const wide = w > 640
  const head = wide ? 110 : 94
  if (!w || (w === size.w && head === size.head)) return
  size = { w, head }
  const dpr = Math.min(devicePixelRatio || 1, 2)
  const c = canvas.value
  c.width = Math.round(w * dpr)
  c.height = Math.round((head + 34) * dpr)
  c.style.height = `${head + 34}px`
  c.style.top = `${-head}px`
  ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  snow = createSnow({ w, head, radius: wide ? 32 : 30, big: wide ? 18 : 15, reduced: reducedMotion(), onEvent: (e) => buzz(e === 'snowman' ? 'good' : 'tap') })
  snow.seed(w * 0.8, wide ? 15 : 13, wide ? 170 : 110)
  paint()
}
function paint() {
  if (!ctx) return
  ctx.clearRect(0, 0, size.w, size.head + 34)
  snow.draw(ctx, colors)
}
function loop(now) {
  const dt = last ? (now - last) / 1000 : 1 / 60
  last = now
  const busy = snow.step(dt)
  paint()
  if (busy) raf = requestAnimationFrame(loop)
  else raf = last = 0
}
const wake = () => !raf && (raf = requestAnimationFrame(loop))

const at = (e) => e.clientX - host.value.getBoundingClientRect().left
function down(e) {
  if (e.button > 0 || !e.isPrimary) return
  played = true
  snow.press(at(e))
  holding.value = snow.holding
  e.currentTarget.setPointerCapture(e.pointerId)
  wake()
}
const move = (e) => holding.value && snow.drag(at(e))
function up() {
  if (!holding.value) return
  holding.value = false
  snow.release()
}
onMounted(() => {
  readColors()
  fit()
  ro = new ResizeObserver(fit)
  ro.observe(host.value)
  mo = new MutationObserver(() => (readColors(), paint()))
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
  // 還沒有人推過：那顆雪球晃三次就不晃了
  let left = 3
  nudge = setInterval(() => {
    if (played || !left-- || document.hidden) return played || left <= 0 ? clearInterval(nudge) : undefined
    snow.nudge()
    wake()
  }, 5200)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearInterval(nudge)
  ro?.disconnect()
  mo?.disconnect()
})
</script>

<template>
  <div ref="host" class="snowplay">
    <canvas ref="canvas" aria-hidden="true"></canvas>
    <span class="hit" role="img" aria-label="積雪，可以推成雪球" :class="{ holding }" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up"></span>
  </div>
</template>

<style scoped>
.snowplay {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
}
canvas {
  position: absolute;
  left: 0;
  width: 100%;
}
.hit {
  position: absolute;
  left: 0;
  right: 0;
  top: -38px;
  height: 58px;
  pointer-events: auto;
  touch-action: pan-y;
  cursor: grab;
  -webkit-user-select: none;
  user-select: none;
}
.hit.holding {
  cursor: grabbing;
}
</style>
