<script setup>
// 統測剩 100 天那天，首頁倒數的大數字換成 100 顆玻璃珠（一顆是一天）。
// 第一次看到時放一次動畫：101 顆掉進卡片排成「101」，少掉一顆，變成「100」（src/exam100/motion.js）。
// 每台裝置放一次（localStorage cse-exam100 記考試日期，日期改了會再放），之後那天就是排好的樣子；點數字可以再看。
// 開了「減少動態效果」就直接是排好的樣子。畫不出來（顯示卡記憶體被收回）時 emit fail，換回平常的數字。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createPainter } from '@/recap/beads'
import { frame, HIGH, LENGTH, WIDE } from '@/exam100/motion'
import { reducedMotion } from '@/utils/motion'
import { splashDone } from '@/utils/splash'
import { canForce } from '@/utils/mobileApp'
import { tourOpen, welcomeOpen } from '@/composables/useWelcome'

const props = defineProps({ value: { type: Number, required: true }, date: { type: Date, required: true } })
const emit = defineEmits(['done', 'fail'])

const KEY = 'cse-exam100'
const calm = reducedMotion()
// 預覽網址加 ?at=2 停在第 2 秒（截圖用）
const at = canForce() ? new URLSearchParams(location.search).get('at') : null
const num = ref(null)
const canvas = ref(null)
const mark = props.date.toDateString()
let painter = null
let place = null
let ink = null
let shade = null
let t = -1 // -1：還沒開始，什麼都不畫
let raf = 0
let gone = false
let ro, io, mo, wait

const seen = () => {
  try {
    return localStorage.getItem(KEY) === mark
  } catch {
    return false
  }
}
function readInk() {
  const s = getComputedStyle(document.documentElement)
  const rgb = (k) => {
    const v = s.getPropertyValue(k).trim()
    return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
  }
  ink = rgb('--rc-bead')
  shade = [...rgb('--rc-shade'), document.documentElement.dataset.theme === 'dark' ? 0.45 : 0.16]
}
function draw() {
  if (!painter || !place) return
  const list = t < 0 ? [] : frame(t, place).map((b) => ({ ...b, rgb: ink }))
  painter.draw(list, place.w, place.h, shade)
}
function fit() {
  // 畫布鋪滿整張倒數卡片，數字畫在 num 的位置
  const w = canvas.value.clientWidth
  const h = canvas.value.clientHeight
  if (!w || !h) return
  const dpr = Math.min(2, devicePixelRatio || 1)
  canvas.value.width = Math.round(w * dpr)
  canvas.value.height = Math.round(h * dpr)
  place = { x0: num.value.offsetLeft, y0: num.value.offsetTop, r: num.value.clientWidth / WIDE, w, h }
  draw()
}
function finish() {
  t = LENGTH
  draw()
  emit('done')
}
// 有東西蓋著倒數：歡迎畫面、教學、面板，或剛好找到彩蛋（半夜打開會遇到）
const covered = () => welcomeOpen.value || tourOpen.value || !!document.querySelector('[aria-modal="true"], .egg-sky')
function play() {
  cancelAnimationFrame(raf)
  clearTimeout(wait)
  let t0 = 0
  const tick = (now) => {
    t0 ||= now
    t = (now - t0) / 1000
    // 還沒掉那顆之前就被蓋住：收起來，等看得到再從頭放
    if (t < 2 && covered()) {
      t = -1
      draw()
      return playWhenClear()
    }
    if (t < LENGTH) {
      draw()
      raf = requestAnimationFrame(tick)
      return
    }
    finish()
    try {
      localStorage.setItem(KEY, mark)
    } catch {
      /* 存不了就下次再放一次 */
    }
  }
  raf = requestAnimationFrame(tick)
}
// 數字真的看得到才放
function playWhenClear() {
  if (gone) return
  if (covered()) wait = setTimeout(playWhenClear, 500)
  else play()
}

onMounted(async () => {
  try {
    readInk()
    const host = canvas.value.parentNode
    painter = createPainter(canvas.value, { keep: true })
    canvas.value = host.querySelector('canvas.c100-beads')
    canvas.value.addEventListener('webglcontextlost', () => gone || emit('fail'))
    if (at !== null) t = Number(at)
    else if (calm || seen()) t = LENGTH
    ro = new ResizeObserver(fit)
    ro.observe(canvas.value)
    ro.observe(num.value)
    mo = new MutationObserver(() => (readInk(), draw()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  } catch (e) {
    console.warn('珠子畫不出來，換回平常的數字', e)
    emit('fail')
    return
  }
  if (t >= 0) return emit('done')
  await splashDone()
  if (gone) return
  io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      playWhenClear()
    },
    { threshold: 0.6, rootMargin: '0px 0px -80px 0px' }
  )
  io.observe(num.value)
})
onBeforeUnmount(() => {
  gone = true
  cancelAnimationFrame(raf)
  clearTimeout(wait)
  ro?.disconnect()
  io?.disconnect()
  mo?.disconnect()
  setTimeout(() => painter?.dispose(), 900)
})
</script>

<template>
  <component
    :is="calm ? 'span' : 'button'"
    ref="num"
    class="c100"
    :type="calm ? undefined : 'button'"
    :aria-label="calm ? undefined : '再看一次 100 天的動畫'"
    :style="{ aspectRatio: `${WIDE} / ${HIGH}` }"
    @click="calm || play()"
  ></component>
  <!-- 畫布不放在按鈕裡：按鈕按下去會縮一點，畫布會跟著跑掉 -->
  <canvas ref="canvas" class="c100-beads" aria-hidden="true"></canvas>
</template>

<style scoped>
/* 這裡和外面幾層都不能有 position：畫布要對齊整張倒數卡片（.countdown.is-100） */
.c100 {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: 16px;
  background: none;
  -webkit-tap-highlight-color: transparent;
}
.c100-beads {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
