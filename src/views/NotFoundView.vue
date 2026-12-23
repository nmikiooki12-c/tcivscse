<script setup>
// 404 頁。下面那個大大的「404」是用磚塊排的——彩蛋：點一下（或按空白鍵）發球，像打磚塊一樣把 4、0、4 敲掉。
// 網頁上不寫玩法；全部敲完解鎖彩蛋「打磚塊」。球掉下去不扣命，磚塊會留著，慢慢敲。
// 先用平面的畫出來（馬上看得到），3D 版（src/eggs/three/bricks3d.js）下載好再換上去；沒有 WebGL 就一直用平面的。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { unlock } from '@/eggs'
import { buzz, tapFeel } from '@/utils/haptics'
import { reducedMotion } from '@/utils/motion'
import { xmasOn } from '@/constants/xmas'

// 5×7 點陣字
const GLYPH = {
  4: ['10010', '10010', '10010', '11111', '00010', '00010', '00010'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110']
}
const COLS = 17 // 5 + 1 + 5 + 1 + 5
const ROWS = 7

const wrap = ref(null)
const canvas = ref(null)
const canvas3d = ref(null)
const is3d = ref(false)
let stage = null
let pointer = { x: 0, y: 0 }
const cleared = ref(false)
let W = 0
let H = 0
let size = 0 // 一塊磚的邊長
let ox = 0 // 磚塊區的左上角
let oy = 0
let bricks = []
let paddle = { x: 0, w: 0 }
let ball = null // { x, y, vx, vy, r, stuck }
let colors = {}
let raf = 0
let last = 0
let dpr = 1
const reduced = reducedMotion()

function buildBricks() {
  bricks = []
  ;['4', '0', '4'].forEach((d, di) => {
    GLYPH[d].forEach((row, r) => {
      ;[...row].forEach((on, c) => {
        if (on === '1') bricks.push({ c: di * 6 + c, r, alive: true, hit: 0 })
      })
    })
  })
}

// 敲完之後可以再來一次
function replay() {
  buildBricks()
  cleared.value = false
  stage?.rebuild()
  resetBall()
}

function readColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n) => cs.getPropertyValue(n).trim()
  colors = { ink: v('--ink'), ink3: v('--ink-3'), line: v('--line-strong'), brand: v('--brand') }
}

function layout() {
  const c = canvas.value
  if (!c || !wrap.value) return
  W = wrap.value.clientWidth
  size = Math.floor(Math.min(W * 0.9, 540) / COLS)
  H = size * ROWS + size * 6
  dpr = Math.min(2, window.devicePixelRatio || 1)
  c.width = W * dpr
  c.height = H * dpr
  c.style.height = `${H}px`
  ox = Math.round((W - size * COLS) / 2)
  oy = size
  paddle.w = Math.max(64, size * 3.2)
  paddle.x = paddle.x || W / 2
  if (!ball || ball.stuck) resetBall()
  readColors()
  layout3d()
}

function layout3d() {
  stage?.layout({ W, H, size, ox, oy, bricks, paddleW: paddle.w })
}

function resetBall() {
  ball = { x: paddle.x, y: H - size * 0.9 - 10, vx: 0, vy: 0, r: Math.max(5, size * 0.22), stuck: true }
}

function launch() {
  if (cleared.value || !ball?.stuck) return
  tapFeel()
  const speed = Math.max(320, size * 11)
  const a = (-Math.PI / 2) + (Math.random() - 0.5) * 0.8
  ball.vx = Math.cos(a) * speed
  ball.vy = Math.sin(a) * speed
  ball.stuck = false
}

function step(dt) {
  const py = H - size * 0.9
  if (ball.stuck) {
    ball.x = paddle.x
    ball.y = py - ball.r - 2
    return
  }
  ball.x += ball.vx * dt
  ball.y += ball.vy * dt
  if (ball.x < ball.r) (ball.x = ball.r), (ball.vx = Math.abs(ball.vx))
  if (ball.x > W - ball.r) (ball.x = W - ball.r), (ball.vx = -Math.abs(ball.vx))
  if (ball.y < ball.r) (ball.y = ball.r), (ball.vy = Math.abs(ball.vy))
  // 擋板：打在哪裡決定反彈角度
  if (ball.vy > 0 && ball.y + ball.r >= py && ball.y + ball.r <= py + 12 && Math.abs(ball.x - paddle.x) <= paddle.w / 2 + ball.r) {
    const off = (ball.x - paddle.x) / (paddle.w / 2)
    const speed = Math.hypot(ball.vx, ball.vy)
    const a = -Math.PI / 2 + off * 1.05
    ball.vx = Math.cos(a) * speed
    ball.vy = Math.sin(a) * speed
    ball.y = py - ball.r
  }
  if (ball.y > H + ball.r * 2) resetBall()
  // 磚塊
  for (const [i, b] of bricks.entries()) {
    if (!b.alive) continue
    const bx = ox + b.c * size
    const by = oy + b.r * size
    const nx = Math.max(bx, Math.min(ball.x, bx + size))
    const ny = Math.max(by, Math.min(ball.y, by + size))
    const dx = ball.x - nx
    const dy = ball.y - ny
    if (dx * dx + dy * dy > ball.r * ball.r) continue
    b.alive = false
    b.hit = performance.now()
    stage?.knock(i, ball.vx, ball.vy)
    buzz('tap')
    if (Math.abs(dx) > Math.abs(dy)) ball.vx = dx > 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx)
    else ball.vy = dy > 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy)
    if (!bricks.some((x) => x.alive)) {
      cleared.value = true
      ball.stuck = true
      unlock('breakout')
      buzz('big')
    }
    break
  }
}

function draw(now) {
  const ctx = canvas.value.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, W, H)
  const gap = Math.max(1, size * 0.08)
  for (const b of bricks) {
    const x = ox + b.c * size
    const y = oy + b.r * size
    if (b.alive) {
      // 一塊紫色的厚玻璃：中間透、邊緣深，上緣一道反光
      const s = size - gap
      const r = s * 0.28
      ctx.fillStyle = colors.brand
      ctx.globalAlpha = 0.42
      ctx.beginPath()
      ctx.roundRect(x + gap / 2, y + gap / 2, s, s, r)
      ctx.fill()
      ctx.globalAlpha = 0.85
      ctx.strokeStyle = colors.brand
      ctx.lineWidth = Math.max(1, s * 0.05)
      ctx.stroke()
      ctx.globalAlpha = 0.9
      ctx.strokeStyle = '#ffffff'
      ctx.lineCap = 'round'
      ctx.lineWidth = Math.max(1, s * 0.055)
      ctx.beginPath()
      ctx.moveTo(x + gap / 2 + r, y + gap / 2 + s * 0.14)
      ctx.lineTo(x + gap / 2 + s - r, y + gap / 2 + s * 0.14)
      ctx.stroke()
      ctx.globalAlpha = 1
    } else if (b.hit && now - b.hit < 400) {
      // 敲掉的瞬間：外框散開淡出
      const t = (now - b.hit) / 400
      ctx.strokeStyle = colors.brand
      ctx.lineWidth = 1
      ctx.globalAlpha = 1 - t
      const g = t * size * 0.4
      ctx.beginPath()
      ctx.roundRect(x - g + gap / 2, y - g + gap / 2, size - gap + g * 2, size - gap + g * 2, size * 0.28 + g)
      ctx.stroke()
      ctx.globalAlpha = 1
    }
  }
  if (cleared.value) return
  // 擋板與球
  const py = H - size * 0.9
  ctx.fillStyle = colors.brand
  ctx.beginPath()
  ctx.roundRect(paddle.x - paddle.w / 2, py, paddle.w, Math.max(5, size * 0.22), 99)
  ctx.fill()
  ctx.fillStyle = colors.ink
  ctx.beginPath()
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2)
  ctx.fill()
}

function loop() {
  const now = performance.now()
  const dt = Math.min(0.033, (now - (last || now)) / 1000)
  last = now
  const sub = 3
  for (let i = 0; i < sub; i++) step(dt / sub)
  if (is3d.value) {
    try {
      stage.render({ now, ball, paddle: { x: paddle.x, y: H - size * 0.8 }, pointer, cleared: cleared.value })
    } catch (e) {
      console.warn('3D 畫面出錯，換回平面版', e)
      is3d.value = false
      stage = null
    }
  } else draw(now)
  raf = requestAnimationFrame(loop)
}

function onMove(e) {
  const r = canvas.value.getBoundingClientRect()
  pointer = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 }
  paddle.x = Math.max(paddle.w / 2, Math.min(W - paddle.w / 2, e.clientX - r.left))
}
function onKey(e) {
  if (e.target?.closest?.('input, textarea')) return
  if (e.key === ' ' && canvas.value?.matches(':hover, :focus')) {
    e.preventDefault()
    launch()
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    if (document.activeElement !== canvas.value) return
    e.preventDefault()
    paddle.x = Math.max(paddle.w / 2, Math.min(W - paddle.w / 2, paddle.x + (e.key === 'ArrowLeft' ? -1 : 1) * size))
  }
}

let ro
let mo
let gone = false
async function start3d() {
  try {
    const { createBricks3D } = await import('@/eggs/three/bricks3d')
    if (gone) return
    stage = createBricks3D(canvas3d.value, { count: bricks.length, xmas: xmasOn.value })
    layout3d()
    // 下載的這幾秒已經敲掉的，換過去也要不見
    bricks.forEach((b, i) => !b.alive && stage.knock(i, 0, 1))
    is3d.value = true
    mo = new MutationObserver(() => stage.setColors())
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  } catch (e) {
    console.warn('3D 畫面開不起來，用平面版', e)
  }
}
onMounted(() => {
  buildBricks()
  layout()
  ro = new ResizeObserver(layout)
  ro.observe(wrap.value)
  window.addEventListener('keydown', onKey)
  if (reduced) draw(performance.now())
  else {
    raf = requestAnimationFrame(loop)
    start3d()
  }
})
onBeforeUnmount(() => {
  gone = true
  cancelAnimationFrame(raf)
  mo?.disconnect()
  stage?.dispose()
  ro?.disconnect()
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <main class="page">
    <PageHero title="找不到這個頁面">
      <p class="hero-lead">網址可能打錯了，或是頁面已經移除。</p>
    </PageHero>
    <div class="sheet">
      <div ref="wrap" class="bricks">
        <canvas
          ref="canvas"
          class="bricks-canvas"
          tabindex="0"
          role="img"
          aria-label="404"
          :class="{ 'is-under': is3d }"
          @pointermove="onMove"
          @pointerdown="(onMove($event), launch())"
        ></canvas>
        <canvas v-if="!reduced" ref="canvas3d" class="bricks-3d" :class="{ 'is-on': is3d }" aria-hidden="true"></canvas>
        <div v-if="cleared" class="bricks-done">
          <p>404 不見了。這樣就不算迷路了吧？</p>
          <button type="button" class="btn btn--plain" @click="replay">再敲一次</button>
        </div>
      </div>
      <RouterLink to="/" class="btn">回首頁</RouterLink>
    </div>
  </main>
</template>

<style scoped>
.bricks {
  position: relative;
  margin-bottom: 32px;
}
.bricks-canvas {
  display: block;
  width: 100%;
  touch-action: none;
  outline: none;
  cursor: none;
}
.bricks-canvas.is-under {
  opacity: 0;
}
/* 3D 版疊在平面版上面，操作還是落在平面版那塊畫布 */
.bricks-3d {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  pointer-events: none;
}
.bricks-3d.is-on {
  opacity: 1;
}
.bricks-done {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 16px;
  margin: 0;
  font-size: clamp(1.125rem, 2.4vw, 1.5rem);
  font-weight: 800;
  text-align: center;
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
</style>
