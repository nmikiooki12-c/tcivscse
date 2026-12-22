<script setup>
// 彩蛋：載入畫面時點 logo，開出貪吃蛇（index.html 記下點擊，App.vue 打開這個元件）。
// 樣子跟著網站：黑白為主，蛇頭是紫色（＝「目前所在」），食物是 logo 底下那顆圓點；字型、線條、深淺模式都沿用 base.css。
// 操作：方向鍵／WASD、手機在棋盤上滑；空白鍵暫停；Esc 關閉。最高分記在 localStorage。
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { unlock } from '@/eggs'
import { buzz, tapFeel } from '@/utils/haptics'

const emit = defineEmits(['close'])

const COLS = 21
const ROWS = 21
const BEST_KEY = 'egg-snake-best'

const canvas = ref(null)
const board = ref(null)
const score = ref(0)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const state = ref('ready') // ready | playing | paused | over
const bump = ref(false)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = window.matchMedia('(pointer: coarse)').matches // 手機：說明寫「滑動」，不寫鍵盤
const hit = ref(false) // 撞到時棋盤震一下

let snake = []
let prev = []
let dir = { x: 1, y: 0 }
let queue = [] // 一個 tick 內連按兩個方向也不會吃掉
let food = { x: 0, y: 0 }
let step = 130
let acc = 0
let last = 0
let frame = 0
let eatenAt = -1e9
let eatenPos = null // 剛吃掉的位置：畫一圈往外散的波紋
let diedAt = -1e9
let colors = {}

function reset() {
  const cy = Math.floor(ROWS / 2)
  snake = [
    { x: 6, y: cy },
    { x: 5, y: cy },
    { x: 4, y: cy }
  ]
  prev = snake.map((s) => ({ ...s }))
  dir = { x: 1, y: 0 }
  queue = []
  step = 130
  acc = 0
  score.value = 0
  placeFood()
}

function placeFood() {
  const free = []
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) if (!snake.some((s) => s.x === x && s.y === y)) free.push({ x, y })
  food = free[Math.floor(Math.random() * free.length)]
}

function turn(x, y) {
  if (state.value === 'over') return
  if (state.value !== 'playing') state.value = 'playing'
  const lastDir = queue.length ? queue[queue.length - 1] : dir
  if (lastDir.x === -x && lastDir.y === -y) return // 不能直接回頭
  if (lastDir.x === x && lastDir.y === y) return
  if (queue.length < 3) queue.push({ x, y })
  tapFeel()
}

function tick() {
  if (queue.length) dir = queue.shift()
  prev = snake.map((s) => ({ ...s }))
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y }
  const eats = head.x === food.x && head.y === food.y
  const body = eats ? snake : snake.slice(0, -1)
  if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS || body.some((s) => s.x === head.x && s.y === head.y)) {
    gameOver()
    return
  }
  snake = [head, ...body]
  if (eats) {
    score.value++
    eatenAt = performance.now()
    eatenPos = { ...food }
    buzz('tap')
    bump.value = false
    requestAnimationFrame(() => (bump.value = true))
    step = Math.max(62, 130 - score.value * 3)
    if (snake.length === COLS * ROWS) return gameOver()
    placeFood()
  }
}

function gameOver() {
  state.value = 'over'
  diedAt = performance.now()
  buzz('bad')
  if (!reduced) {
    hit.value = false
    requestAnimationFrame(() => (hit.value = true))
  }
  if (score.value > best.value) {
    best.value = score.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch (e) {}
  }
}

function primary() {
  if (state.value === 'over') {
    reset()
    state.value = 'playing'
  } else if (state.value === 'playing') state.value = 'paused'
  else state.value = 'playing'
}

// ---------- 畫面 ----------
function readColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n) => cs.getPropertyValue(n).trim()
  colors = { ink: v('--ink'), ink3: v('--ink-3'), line: v('--line-strong'), brand: v('--brand'), bg: v('--bg'), bad: v('--exam') }
}

function resize() {
  const c = canvas.value
  if (!c) return
  const size = c.clientWidth
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  c.width = Math.round(size * dpr)
  c.height = Math.round(size * dpr)
  readColors()
}

function draw(t) {
  const c = canvas.value
  const ctx = c.getContext('2d')
  const W = c.width
  const cell = W / COLS
  ctx.clearRect(0, 0, W, W)

  // 格點：每格交叉處一個小點，像方格紙
  ctx.fillStyle = colors.line
  const r0 = Math.max(1, cell * 0.06)
  for (let y = 1; y < ROWS; y++)
    for (let x = 1; x < COLS; x++) {
      ctx.beginPath()
      ctx.arc(x * cell, y * cell, r0, 0, Math.PI * 2)
      ctx.fill()
    }

  // 食物：logo 底下的圓點，剛出現時從小長大、平常輕輕呼吸
  const age = (performance.now() - eatenAt) / 1000
  const grow = reduced ? 1 : Math.min(1, age / 0.35)
  const breathe = reduced ? 1 : 1 + Math.sin(performance.now() / 260) * 0.06
  ctx.fillStyle = colors.ink
  ctx.beginPath()
  ctx.arc((food.x + 0.5) * cell, (food.y + 0.5) * cell, cell * 0.32 * easeOut(grow) * breathe, 0, Math.PI * 2)
  ctx.fill()

  // 吃到的地方：一圈細線往外散開、變淡（0.45 秒）
  if (eatenPos && !reduced && age < 0.45) {
    const p = age / 0.45
    ctx.strokeStyle = colors.brand
    ctx.globalAlpha = 1 - p
    ctx.lineWidth = Math.max(1, cell * 0.08)
    ctx.beginPath()
    ctx.arc((eatenPos.x + 0.5) * cell, (eatenPos.y + 0.5) * cell, cell * (0.4 + easeOut(p) * 0.9), 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // 蛇：兩個 tick 之間做位移補間，看起來是滑過去的
  const k = reduced || state.value !== 'playing' ? 1 : easeInOut(Math.min(1, t))
  const pad = cell * 0.1
  const pos = snake.map((s, i) => {
    const p = prev[i] ?? s
    return { x: p.x + (s.x - p.x) * k, y: p.y + (s.y - p.y) * k }
  })
  // 身體：相鄰兩節之間補一塊，連成一條；撞到之後整條慢慢變淡
  const dead = state.value === 'over' ? Math.min(1, (performance.now() - diedAt) / 600) : 0
  ctx.globalAlpha = 1 - dead * 0.6
  ctx.fillStyle = colors.ink
  for (let i = pos.length - 1; i >= 1; i--) {
    const a = pos[i]
    const b = pos[i - 1]
    const x0 = Math.min(a.x, b.x) * cell + pad
    const y0 = Math.min(a.y, b.y) * cell + pad
    const x1 = (Math.max(a.x, b.x) + 1) * cell - pad
    const y1 = (Math.max(a.y, b.y) + 1) * cell - pad
    roundRect(ctx, x0, y0, x1 - x0, y1 - y0, cell * 0.18)
  }
  // 頭：紫色，前面一條小縫當眼睛，朝著前進方向（撞到變紅）
  const h = pos[0]
  ctx.fillStyle = state.value === 'over' ? colors.bad || colors.brand : colors.brand
  roundRect(ctx, h.x * cell + pad * 0.6, h.y * cell + pad * 0.6, cell - pad * 1.2, cell - pad * 1.2, cell * 0.22)
  ctx.fillStyle = colors.bg
  const cx = (h.x + 0.5) * cell
  const cy = (h.y + 0.5) * cell
  const ex = dir.y !== 0 ? cell * 0.18 : 0
  const ey = dir.x !== 0 ? cell * 0.18 : 0
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(cx + dir.x * cell * 0.16 + ex * s, cy + dir.y * cell * 0.16 + ey * s, cell * 0.075, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
const easeOut = (t) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function loop(now) {
  const dt = Math.min(100, now - (last || now))
  last = now
  if (state.value === 'playing') {
    acc += dt
    while (acc >= step && state.value === 'playing') {
      acc -= step
      tick()
    }
  }
  draw(acc / step)
  frame = requestAnimationFrame(loop)
}

// ---------- 操作 ----------
const KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0]
}
function onKey(e) {
  if (e.key === 'Escape') return emit('close')
  const d = KEYS[e.code]
  if (d) {
    e.preventDefault()
    turn(d[0], d[1])
  } else if (e.code === 'Space' || e.key === 'Enter') {
    e.preventDefault()
    primary()
  }
}

let sx = 0
let sy = 0
function onTouchStart(e) {
  sx = e.touches[0].clientX
  sy = e.touches[0].clientY
}
function onTouchMove(e) {
  e.preventDefault()
  const dx = e.touches[0].clientX - sx
  const dy = e.touches[0].clientY - sy
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
  if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0)
  else turn(0, Math.sign(dy))
  sx = e.touches[0].clientX
  sy = e.touches[0].clientY
}
function onBoardClick() {
  if (state.value !== 'playing') primary()
}

let prevOverflow = ''
let mo = null
onMounted(() => {
  unlock('snake')
  reset()
  resize()
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', resize)
  board.value.addEventListener('touchmove', onTouchMove, { passive: false })
  // 遊戲中切換黑底／白底，顏色跟著換
  mo = new MutationObserver(readColors)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  document.documentElement.style.overflow = prevOverflow
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', resize)
  mo?.disconnect()
})

const pad3 = (n) => String(n).padStart(3, '0')
</script>

<template>
  <div class="egg" role="dialog" aria-modal="true" aria-label="貪吃蛇">
    <header class="egg-top">
      <span class="egg-tag">TCIVS / CSE <b>—</b> SNAKE.EXE</span>
      <button class="egg-close" aria-label="關閉" data-cursor="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
    </header>

    <div class="egg-body">
      <div class="egg-score">
        <span class="label">SCORE</span>
        <strong class="big num" :class="{ bump }" @animationend="bump = false">{{ pad3(score) }}</strong>
        <span class="best num"><span class="label">BEST</span> {{ pad3(best) }}</span>
      </div>

      <div
        ref="board"
        class="egg-board"
        :class="{ 'is-hit': hit }"
        @animationend="hit = false"
        @touchstart.passive="onTouchStart"
        @click="onBoardClick"
      >
        <canvas ref="canvas" class="egg-canvas"></canvas>
        <Transition name="fade">
          <div v-if="state !== 'playing'" class="egg-msg">
            <template v-if="state === 'ready'">
              <strong>貪吃蛇</strong>
              <span v-if="touch">在棋盤上滑動轉彎<br />或用下面的方向鍵</span>
              <span v-else>按「開始」或方向鍵<br />空白鍵 開始／暫停</span>
            </template>
            <template v-else-if="state === 'paused'">
              <strong>暫停</strong>
              <span>{{ touch ? '點一下棋盤繼續' : '按空白鍵或點一下繼續' }}</span>
            </template>
            <template v-else>
              <strong>GAME OVER</strong>
              <span class="num">{{ score }} 分<template v-if="score && score >= best">・新紀錄</template><template v-else-if="best">・最高 {{ best }} 分</template></span>
              <button class="btn" @click.stop="primary">再玩一次</button>
            </template>
          </div>
        </Transition>
      </div>

      <aside class="egg-ctrl">
        <div class="egg-card how desktop-help">
          <span class="label">怎麼玩</span>
          <ul>
            <li>方向鍵或 WASD 移動</li>
            <li>吃到點會變長、加分</li>
            <li>撞到牆或自己就結束</li>
            <li>空白鍵 暫停</li>
          </ul>
        </div>
        <div class="egg-card pad-card">
          <button type="button" class="go" @click="primary">{{ state === 'playing' ? '暫停' : state === 'over' ? '再玩' : '開始' }}</button>
          <div class="dpad" aria-label="方向">
            <button type="button" class="up" aria-label="上" @click="turn(0, -1)">▲</button>
            <button type="button" class="left" aria-label="左" @click="turn(-1, 0)">◀</button>
            <button type="button" class="right" aria-label="右" @click="turn(1, 0)">▶</button>
            <button type="button" class="down" aria-label="下" @click="turn(0, 1)">▼</button>
          </div>
          <span class="pad-note desktop-help">也可以點這裡控制</span>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.egg {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  padding: calc(env(safe-area-inset-top) + 16px) var(--gutter) calc(env(safe-area-inset-bottom) + 20px);
  background: var(--bg);
  color: var(--ink);
  animation: egg-in var(--dur-3) var(--ease-out);
}
@keyframes egg-in {
  from {
    clip-path: circle(0 at 50% 50%);
  }
  to {
    clip-path: circle(150% at 50% 50%);
  }
}
.egg-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 2px solid var(--ink);
}
.egg-tag {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  color: var(--ink-3);
}
.egg-tag b {
  color: var(--ink);
}
.egg-close {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: none;
  font-size: 1.25rem;
  line-height: 1;
}
.egg-close:hover {
  border-color: var(--ink);
}
.key {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.egg-body {
  flex: 1;
  display: grid;
  align-content: center;
  justify-content: center;
  gap: 20px;
  min-height: 0;
}
@media (min-width: 900px) {
  .egg-body {
    grid-template-columns: auto auto auto;
    align-items: center;
    gap: 32px;
  }
}
.egg-score {
  display: grid;
  align-content: end;
}
.label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  color: var(--ink-3);
}
.big {
  font-size: clamp(4rem, 12vw, 9rem);
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: -0.05em;
}
.big.bump {
  animation: bump var(--dur-2) var(--ease-spring);
}
@keyframes bump {
  40% {
    transform: translateY(-6px);
  }
}
.best {
  margin-top: 8px;
  font-family: var(--font-mono);
  font-size: 0.875rem;
}
.egg-help {
  margin-top: 20px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
@media (max-width: 899.98px) {
  .egg-score {
    grid-template-columns: auto 1fr;
    align-items: baseline;
    column-gap: 14px;
  }
  .egg-score .label:first-child {
    grid-column: 1 / -1;
  }
  .big {
    font-size: 3.5rem;
  }
  .best {
    justify-self: end;
  }
  .desktop-help {
    display: none;
  }
}
.egg-board {
  position: relative;
  width: min(86vw, calc(100dvh - 380px), 600px);
  min-width: 260px;
  aspect-ratio: 1;
  overflow: hidden;
  border: 1px solid var(--glass-border, var(--line-strong));
  border-radius: 24px;
  background: var(--glass-bg-strong, var(--surface));
  box-shadow: var(--glass-shadow, none);
  touch-action: none;
}
.egg-board.is-hit {
  animation: board-hit 380ms var(--ease-out);
}
@keyframes board-hit {
  20% { transform: translateX(-6px); }
  45% { transform: translateX(5px); }
  70% { transform: translateX(-2px); }
}
@media (min-width: 900px) {
  .egg-board {
    width: min(48vw, calc(100dvh - 200px), 600px);
  }
}
.egg-ctrl {
  display: grid;
  gap: 14px;
}
.how ul {
  margin: 10px 0 0;
  padding-left: 18px;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--ink-2);
}
.pad-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.go {
  width: 88px;
  height: 88px;
  border: 0;
  border-radius: 26px;
  background: var(--brand);
  color: #fff;
  font: inherit;
  font-weight: 800;
  font-size: 1.0625rem;
  cursor: pointer;
  transition: transform 160ms var(--ease-out);
}
.dpad {
  display: grid;
  grid-template: repeat(3, 48px) / repeat(3, 48px);
  gap: 4px;
}
.dpad button {
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
  color: var(--ink-2);
  font-size: 0.875rem;
  cursor: pointer;
  transition: transform 160ms var(--ease-out), background-color 160ms var(--ease-out);
}
.dpad button:active {
  background: var(--surface-2, var(--line));
}
.go:active,
.dpad button:active {
  transform: scale(0.94);
}
.dpad .up { grid-area: 1 / 2; }
.dpad .left { grid-area: 2 / 1; }
.dpad .right { grid-area: 2 / 3; }
.dpad .down { grid-area: 3 / 2; }
.pad-note {
  font-size: 0.75rem;
  color: var(--ink-3);
}
@media (min-width: 900px) {
  .pad-card {
    flex-direction: column;
  }
}
.egg-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.egg-msg {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  padding: 20px;
  background: color-mix(in srgb, var(--bg) 78%, transparent);
  text-align: center;
}
.egg-msg strong {
  font-size: clamp(1.75rem, 4vw, 2.5rem);
  font-weight: 800;
  letter-spacing: -0.02em;
}
.egg-msg span {
  color: var(--ink-2);
}
.egg-msg .btn {
  margin-top: 12px;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--dur-1);
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .egg,
  .egg-board.is-hit,
  .big.bump {
    animation: none;
  }
}
</style>
