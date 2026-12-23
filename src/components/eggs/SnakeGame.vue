<script setup>
// 彩蛋：載入畫面時點 logo，開出貪吃蛇（index.html 記下點擊，App.vue 打開這個元件）。
// 樣子跟著網站：黑白為主，蛇頭是紫色（＝「目前所在」），食物是 logo 底下那顆圓點；字型、線條、深淺模式都沿用 base.css。
// 畫面是 3D 的（src/eggs/three/snake3d.js，打開遊戲才下載 three.js）；這裡管規則、操作、分數。裝置跑不動 WebGL 就用下面的平面版。
// 每吃 5 顆會出現一顆加分水晶（+3 分），6 秒內沒吃到就不見。
// 操作：方向鍵／WASD、手機在棋盤上滑；空白鍵暫停；Esc 關閉。最高分記在 localStorage。
import { nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import { arrive, cancel, flying } from '@/eggs/portal'
import { useEggStage } from '@/eggs/stage'
import { unlock } from '@/eggs'
import { buzz, tapFeel } from '@/utils/haptics'
import { reducedMotion } from '@/utils/motion'
import { xmasOn } from '@/constants/xmas'
import { pushRecord } from '@/stores/scores'
import GameBoard from './GameBoard.vue'

const emit = defineEmits(['close'])

const COLS = 17
const ROWS = 17
useEggStage()
const BEST_KEY = 'egg-snake-best'

const canvas = ref(null) // 平面版（備用）
const canvas3d = ref(null)
const mode = ref('loading') // loading | 3d | 2d
const board = ref(null)
const score = ref(0)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const state = ref('ready') // ready | playing | paused | over
const bump = ref(false)
const reduced = reducedMotion()
const touch = window.matchMedia('(pointer: coarse)').matches // 手機：說明寫「滑動」，不寫鍵盤
const record = ref(false) // 這局破紀錄
const hit = ref(false) // 撞到時棋盤震一下

let snake = []
let prev = []
let dir = { x: 1, y: 0 }
let queue = [] // 一個 tick 內連按兩個方向也不會吃掉
let food = { x: 0, y: 0 }
let bonus = null // 加分水晶 { x, y, until }
const BONUS_MS = 6000
let pausedAt = 0
let stage = null
let step = 130
let acc = 0
let last = 0
let frame = 0
let eaten = 0 // 吃了幾顆（決定速度；水晶加的分不算）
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
  bonus = null
  eaten = 0
  record.value = false
  eatenAt = -1e9
  stage?.restore()
  placeFood()
}

function freeCell(...avoid) {
  const free = []
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) if (![...snake, ...avoid].some((s) => s && s.x === x && s.y === y)) free.push({ x, y })
  return free[Math.floor(Math.random() * free.length)]
}
function placeFood() {
  food = freeCell(bonus)
}

function turn(x, y) {
  if (state.value === 'over') return
  if (state.value !== 'playing') resume()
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
  const gem = bonus && head.x === bonus.x && head.y === bonus.y
  const body = eats ? snake : snake.slice(0, -1)
  if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS || body.some((s) => s.x === head.x && s.y === head.y)) {
    gameOver()
    return
  }
  snake = [head, ...body]
  if (gem) {
    score.value += 3
    eatenAt = performance.now()
    eatenPos = { x: bonus.x, y: bonus.y }
    stage?.burstBig(bonus)
    bonus = null
    buzz('good')
    bump.value = false
    requestAnimationFrame(() => (bump.value = true))
  }
  if (eats) {
    score.value++
    eaten++
    eatenAt = performance.now()
    eatenPos = { ...food }
    stage?.burst(food)
    buzz('tap')
    bump.value = false
    requestAnimationFrame(() => (bump.value = true))
    step = Math.max(66, 130 - eaten * 2.6)
    if (snake.length === COLS * ROWS) return gameOver()
    placeFood()
    if (eaten % 5 === 0) {
      const c = freeCell(food)
      if (c) bonus = { ...c, until: performance.now() + BONUS_MS }
    }
  }
}

function gameOver() {
  state.value = 'over'
  diedAt = performance.now()
  buzz('bad')
  stage?.shatter()
  if (!reduced && mode.value === '2d') {
    hit.value = false
    requestAnimationFrame(() => (hit.value = true))
  }
  if (score.value > best.value) {
    record.value = true
    best.value = score.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch (e) {}
    pushRecord('snake', best.value)
  }
}

function pause() {
  if (state.value !== 'playing') return
  state.value = 'paused'
  pausedAt = performance.now()
}
function resume() {
  // 暫停的時間不算進水晶的倒數
  if (state.value === 'paused' && bonus) bonus.until += performance.now() - pausedAt
  state.value = 'playing'
}
function primary() {
  if (state.value === 'over') {
    reset()
    state.value = 'playing'
  } else if (state.value === 'playing') pause()
  else resume()
}
// 切到別的 App 或分頁：自動暫停
function onHide() {
  if (document.hidden) pause()
}

// ---------- 畫面 ----------
function readColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n) => cs.getPropertyValue(n).trim()
  stage?.setColors()
  const isDark = document.documentElement.dataset.theme === 'dark'
  colors = { ink: v('--ink'), ink3: v('--ink-3'), line: v('--line-strong'), brand: v('--brand'), bg: v('--bg'), bad: v('--exam'), tube: isDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.42)' }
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

  if (bonus) {
    const left = Math.max(0, bonusLeft())
    const bx = (bonus.x + 0.5) * cell
    const by = (bonus.y + 0.5) * cell
    ctx.fillStyle = ctx.strokeStyle = colors.brand
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(Math.PI / 4)
    roundRect(ctx, -cell * 0.24, -cell * 0.24, cell * 0.48, cell * 0.48, cell * 0.08)
    ctx.restore()
    ctx.lineWidth = Math.max(1, cell * 0.08)
    ctx.beginPath()
    ctx.arc(bx, by, cell * 0.55, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left)
    ctx.stroke()
  }

  if (flying.value) return // 蛇頭還在飛過來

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
  // 身體連成一條；撞到之後整條慢慢變淡
  const dead = state.value === 'over' ? Math.min(1, (performance.now() - diedAt) / 600) : 0
  ctx.globalAlpha = 1 - dead * 0.6
  // 一條紫色的玻璃管：底色、上緣一道反光
  ctx.lineCap = ctx.lineJoin = 'round'
  const tube = (width, dy, style) => {
    ctx.lineWidth = width
    ctx.strokeStyle = style
    ctx.beginPath()
    pos.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo']((p.x + 0.5) * cell, (p.y + 0.5) * cell + dy))
    ctx.stroke()
  }
  tube(cell - pad * 2, 0, colors.brand)
  tube(cell - pad * 2 - cell * 0.12, 0, colors.tube)
  tube(cell * 0.12, -cell * 0.2, 'rgba(255,255,255,0.65)')
  // 頭：紫色，前面一條小縫當眼睛，朝著前進方向（撞到變紅）
  const h = pos[0]
  ctx.fillStyle = state.value === 'over' ? colors.bad || colors.brand : colors.brand
  roundRect(ctx, h.x * cell + pad * 0.6, h.y * cell + pad * 0.6, cell - pad * 1.2, cell - pad * 1.2, cell * 0.42)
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

const bonusLeft = () => (bonus.until - (state.value === 'paused' ? pausedAt : performance.now())) / BONUS_MS

function loop() {
  const now = performance.now() // 不用瀏覽器給的時間，忙的時候會比現在早
  const dt = Math.min(100, now - (last || now))
  last = now
  if (state.value === 'playing') {
    acc += dt
    while (acc >= step && state.value === 'playing') {
      acc -= step
      tick()
    }
  }
  if (bonus && state.value === 'playing' && now > bonus.until) bonus = null
  if (mode.value === '3d') {
    draw3d(now)
  } else if (mode.value === '2d') draw(acc / step)
  frame = requestAnimationFrame(loop)
}
function draw3d(now) {
  try {
    stage.render({
      now,
      away: flying.value,
      state: state.value,
      snake,
      prev,
      k: Math.min(1, acc / step),
      food,
      eatenAt,
      dir,
      bonus: bonus && { x: bonus.x, y: bonus.y, left: Math.max(0, bonusLeft()) }
    })
  } catch (e) {
    go2d(e)
  }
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
let gone = false
async function start3d() {
  try {
    const { createSnake3D } = await import('@/eggs/three/snake3d')
    if (gone) return
    stage = createSnake3D(canvas3d.value, { reduced, xmas: xmasOn.value })
    mode.value = '3d'
    arrive(() => stage?.spot())
  } catch (e) {
    go2d(e)
  }
}
// 沒有 WebGL、下載失敗、或畫到一半出錯：用平面版，一樣能玩
async function go2d(e) {
  console.warn('3D 畫面開不起來，改用平面版', e)
  if (gone) return
  stage = null
  mode.value = '2d'
  await nextTick()
  resize()
  arrive(() => {
    const r = canvas.value?.getBoundingClientRect()
    const k = r && r.width / COLS
    return r && { x: r.left + (snake[0].x + 0.5) * k, y: r.top + (snake[0].y + 0.5) * k, w: k }
  })
}
onMounted(() => {
  unlock('snake')
  reset()
  resize()
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', onHide)
  start3d()
  board.value.addEventListener('touchmove', onTouchMove, { passive: false })
  // 遊戲中切換黑底／白底，顏色跟著換
  mo = new MutationObserver(readColors)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  gone = true
  cancel()
  cancelAnimationFrame(frame)
  setTimeout(() => stage?.dispose(), 600) // 畫面縮回去之後再收
  document.removeEventListener('visibilitychange', onHide)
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
      <button class="egg-close" aria-label="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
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
        :class="{ 'is-hit': hit, flat: mode === '2d' }"
        @animationend="hit = false"
        @touchstart.passive="onTouchStart"
        @click="onBoardClick"
      >
        <canvas v-if="mode === '2d'" ref="canvas" class="egg-canvas"></canvas>
        <canvas v-else ref="canvas3d" class="egg-canvas" :class="{ 'is-on': mode === '3d' }"></canvas>
        <Transition name="card">
          <div v-if="state !== 'playing' && mode !== 'loading' && !flying" :key="state" class="egg-msg" :class="`is-${state}`">
            <template v-if="state === 'ready'">
              <strong>貪吃蛇</strong>
              <span>{{ touch ? '在棋盤上滑動轉彎' : '按方向鍵出發，空白鍵暫停' }}</span>
              <div class="acts">
                <button class="btn" @click.stop="primary">開始</button>
                <GameBoard game="snake" title="貪吃蛇" />
              </div>
            </template>
            <template v-else-if="state === 'paused'">
              <strong>暫停</strong>
              <span>{{ touch ? '點一下棋盤繼續' : '按空白鍵或點一下繼續' }}</span>
            </template>
            <template v-else>
              <strong>{{ record ? '新紀錄' : '撞到了' }}</strong>
              <span class="final num">{{ score }}<small>分</small></span>
              <span v-if="!record && best" class="num">最高 {{ best }} 分</span>
              <div class="acts">
                <button class="btn" @click.stop="primary">再玩一次</button>
                <GameBoard game="snake" title="貪吃蛇" />
              </div>
            </template>
          </div>
        </Transition>
      </div>

      <aside class="egg-ctrl">
        <div class="egg-card how desktop-help">
          <span class="label">怎麼玩</span>
          <ul>
            <li>方向鍵或 WASD 移動</li>
            <li>吃到圓點會變長、加 1 分</li>
            <li>水晶加 3 分，圈圈縮完就不見</li>
            <li>撞到牆或自己就結束</li>
            <li>空白鍵 暫停</li>
          </ul>
        </div>
        <div class="egg-card pad-card">
          <button type="button" class="btn go" @click="primary">{{ state === 'playing' ? '暫停' : state === 'over' ? '再玩' : '開始' }}</button>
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
    clip-path: circle(0 at var(--egg-x, 50%) var(--egg-y, 50%));
  }
  to {
    clip-path: circle(var(--egg-r, 150%) at var(--egg-x, 50%) var(--egg-y, 50%));
  }
}
.egg-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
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
  /* 棋盤吃掉剩下的高度：分數卡不會往上頂到 ESC，方向鍵也不會掉出畫面 */
  .egg-body {
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
    align-content: stretch;
    justify-content: stretch;
    gap: 14px;
  }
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
  width: min(100vw, calc((100dvh - 372px) * 1.04));
  min-width: 280px;
  aspect-ratio: 1.04;
  justify-self: center;
  margin-inline: calc(var(--gutter) * -1);
  touch-action: none;
}
/* 平面版（沒有 WebGL）：一塊圓角玻璃板 */
.egg-board.flat {
  width: min(86vw, calc(100dvh - 380px), 600px);
  aspect-ratio: 1;
  margin-inline: 0;
  overflow: hidden;
  border: 1px solid var(--glass-border, var(--line-strong));
  border-radius: 24px;
  background: var(--glass-bg-strong, var(--surface));
  box-shadow: var(--glass-shadow, none);
}
.egg-board.is-hit {
  animation: board-hit 380ms var(--ease-out);
}
@keyframes board-hit {
  20% { transform: translateX(-6px); }
  45% { transform: translateX(5px); }
  70% { transform: translateX(-2px); }
}
@media (max-width: 899.98px) {
  .egg-board {
    align-self: center;
    width: 100vw;
    max-width: 640px;
    min-width: 0;
    height: 100%;
    max-height: 100vw;
    aspect-ratio: auto;
  }
  .egg-board.flat {
    width: auto;
    height: min(100%, 86vw);
    aspect-ratio: 1;
  }
}
@media (min-width: 900px) {
  .egg-board {
    width: min(calc(100vw - 2 * var(--gutter) - 500px), calc((100dvh - 130px) * 1.12), 980px);
    aspect-ratio: 1.12;
    margin-inline: 0;
  }
  .egg-board.flat {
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
/* 圓的玻璃大按鈕，旁邊一片浮起來的圓玻璃，四個方向鍵再浮在上面 */
.go {
  width: 92px;
  height: 92px;
  padding: 0;
  font-weight: 800;
  font-size: 1.0625rem;
}
.dpad {
  display: grid;
  grid-template: repeat(3, 48px) / repeat(3, 48px);
  gap: 2px;
  padding: 7px;
  border-radius: 50%;
  background: var(--glass-bg-strong);
  box-shadow: var(--bar-edge);
}
.dpad button {
  border: 0;
  border-radius: 50%;
  background: var(--bead);
  box-shadow: var(--bead-edge);
  color: var(--ink-2);
  font-size: 0.875rem;
  cursor: pointer;
  transition: transform 0.28s var(--ease-glass), color 0.16s ease;
}
.dpad button:active {
  color: var(--brand);
  transform: scale(0.9);
  transition-duration: 0.1s;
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
  opacity: 0;
  transition: opacity var(--dur-3) var(--ease-out);
}
.egg-canvas.is-on,
.flat .egg-canvas {
  opacity: 1;
}
/* 說明和結果：浮在棋盤上的一塊玻璃，棋盤還看得到 */
.egg-msg {
  position: absolute;
  left: 50%;
  bottom: 7%;
  display: grid;
  justify-items: center;
  gap: 4px;
  min-width: min(260px, 72vw);
  padding: 20px 24px 22px;
  border: 1px solid var(--glass-border);
  border-radius: 28px;
  background: var(--glass-bg-strong);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: blur(14px) saturate(1.5);
  backdrop-filter: blur(14px) saturate(1.5);
  text-align: center;
  transform: translateX(-50%);
}
.egg-msg.is-over,
.egg-msg.is-paused {
  bottom: auto;
  top: 50%;
  transform: translate(-50%, -50%);
}
.egg-msg strong {
  font-size: 1.375rem;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.egg-msg span {
  color: var(--ink-2);
  font-size: 0.9375rem;
}
.egg-msg .final {
  font-size: 4rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.05em;
  color: var(--ink);
}
.final small {
  margin-left: 6px;
  font-size: 1rem;
  letter-spacing: 0;
}
.acts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
}
.card-enter-active {
  transition: opacity var(--dur-2) var(--ease-out), scale var(--dur-2) var(--ease-out);
}
.card-enter-active.is-over {
  transition-delay: 650ms; /* 先看完蛇散開 */
}
.card-leave-active {
  transition: opacity 0.14s var(--ease-out);
}
.card-enter-from {
  opacity: 0;
  scale: 0.95;
}
.card-leave-to {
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
