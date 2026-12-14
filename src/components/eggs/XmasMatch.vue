<script setup>
// 彩蛋：點亮聖誕樹（聖誕節期間點首頁報頭的星星，或在終端機打 unwrap，見 src/eggs/index.js 的 openXmas）。
// 玩法是三消：相鄰兩格交換，連成 3 個一樣的聖誕飾品就消掉。25 步內拿到 2400 分，旁邊那棵樹的 10 顆燈泡就會全亮、頂端的星星點起來。
// 規則（雪花、星星、連鎖加倍）寫在 src/eggs/xmasBoard.js，這裡只管畫面和操作。
// 樣子跟著網站：飾品全部用黑白的線條和實心圖形畫，特殊飾品反白；紫色只用在「目前選到的那一格」。
// 操作：拖一格到旁邊（手機用滑的），或點一格再點旁邊那格；方向鍵移動、空白鍵選取；Esc 關閉。最高分記在 localStorage。
// 「減少動態效果」開著時：沒有交換、掉落的動畫，也不噴碎片，結果直接出現。
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { unlock } from '@/eggs'
import { reducedMotion } from '@/utils/motion'
import { previewFlag } from '@/constants/seasons'
import { SIZE, createBoard, findRuns, findMove, trySwap, swapCells, clearRuns, blastStar, settle, shuffle, isAdjacent } from '@/eggs/xmasBoard'

const emit = defineEmits(['close'])

const MOVES = 25
const GOAL = 2400
const BULBS = 10
const BEST_KEY = 'egg-xmas-best'
// 預覽網址加 ?xmasdemo：從差 60 分、剩 2 步開始，方便看「樹點亮了」的畫面（正式站沒有作用）
const DEMO = previewFlag('xmasdemo')

const canvas = ref(null)
const score = ref(0)
const shown = ref(0) // 畫面上的分數（往上數）
const moves = ref(MOVES)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const over = ref(false)
const combo = ref(0)
const reduced = reducedMotion()

const lit = computed(() => Math.min(BULBS, Math.floor(score.value / (GOAL / BULBS))))
const won = computed(() => score.value >= GOAL)
const left = computed(() => Math.max(0, GOAL - score.value))

// 樹上的燈泡：由上往下 1、2、3、4 顆，排在三角形裡（座標是 0–100 的方格）
const bulbs = [
  [50, 38],
  [41, 52], [59, 52],
  [32, 66], [50, 66], [68, 66],
  [23, 80], [41, 80], [59, 80], [77, 80]
]
// 燈串：從頂端一路左右來回串到最下面
const garland = 'M50 38 L41 52 L59 52 L68 66 L50 66 L32 66 L23 80 L41 80 L59 80 L77 80'

let grid = []
let busy = false
let selected = null // [x, y]
let cursor = [3, 3]
let showCursor = false
let hint = null
let idleSince = 0
const disp = new Map() // 飾品 id → 畫面上的 { x, y, s, a }
let ghosts = [] // 消掉、還在播動畫的
let bits = [] // 碎片
let floats = [] // 「+30」這種浮起來的分數
let tweens = []
let frame = 0
let colors = {}

// ---------- 補間動畫：tween(物件, { 屬性: 目標 }, 毫秒) 回傳 Promise ----------
const easeOut = (t) => 1 - Math.pow(1 - t, 3)
const easeIn = (t) => t * t * t
const easeSpring = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2)
function tween(o, to, dur, ease = easeOut) {
  if (reduced || dur <= 0) {
    Object.assign(o, to)
    return Promise.resolve()
  }
  return new Promise((done) => {
    const from = {}
    for (const k in to) from[k] = o[k]
    tweens.push({ o, from, to, t0: performance.now(), dur, ease, done })
  })
}
function stepTweens(now) {
  tweens = tweens.filter((tw) => {
    const t = Math.min(1, (now - tw.t0) / tw.dur)
    const e = tw.ease(t)
    for (const k in tw.to) tw.o[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e
    if (t >= 1) tw.done()
    return t < 1
  })
}
const wait = (ms) => (reduced ? Promise.resolve() : new Promise((r) => setTimeout(r, ms)))

function d(p) {
  let o = disp.get(p.id)
  if (!o) {
    o = { x: 0, y: 0, s: 1, a: 1 }
    disp.set(p.id, o)
  }
  return o
}

function reset() {
  grid = createBoard()
  disp.clear()
  ghosts = []
  bits = []
  floats = []
  tweens = []
  selected = null
  hint = null
  score.value = 0
  shown.value = 0
  moves.value = MOVES
  if (DEMO) {
    score.value = shown.value = GOAL - 60
    moves.value = 2
  }
  combo.value = 0
  over.value = false
  busy = false
  idleSince = performance.now()
  // 開場：一列一列從上面掉進來（掉完才能動）
  const intro = []
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const o = d(grid[y][x])
      o.x = x
      o.y = y - SIZE - 1
      intro.push(tween(o, { y }, 380 + y * 30 + x * 12))
    }
  busy = true
  Promise.all(intro).then(() => {
    busy = false
    idleSince = performance.now()
  })
}

// ---------- 一步 ----------
async function attempt(a, b) {
  if (busy || over.value || !isAdjacent(a, b)) return
  busy = true
  selected = null
  hint = null
  const pa = grid[a[1]][a[0]]
  const pb = grid[b[1]][b[0]]
  const ok = trySwap(grid, a, b)
  // 不管成不成功都先換過去
  swapCells(grid, a, b)
  await Promise.all([tween(d(pa), { x: b[0], y: b[1] }, 170), tween(d(pb), { x: a[0], y: a[1] }, 170)])
  swapCells(grid, a, b)
  if (!ok) {
    // 換了也沒有連成：彈回去
    await Promise.all([tween(d(pa), { x: a[0], y: a[1] }, 170), tween(d(pb), { x: b[0], y: b[1] }, 170)])
    busy = false
    idleSince = performance.now()
    return
  }
  // ok 的時候 trySwap 已經換好了，上面又換了兩次，等於還是換好的狀態
  moves.value--
  let level = 1
  if (pa.sp === 'star' || pb.sp === 'star') {
    const [s, o] = pa.sp === 'star' ? [b, a] : [a, b]
    await play(blastStar(grid, s, o, level), level)
    await drop()
    level++
  }
  let runs
  while ((runs = findRuns(grid)).length) {
    await play(clearRuns(grid, runs, level === 1 ? [a, b] : [], level), level)
    await drop()
    level++
  }
  combo.value = 0
  if (!findMove(grid)) {
    await wait(200)
    shuffle(grid)
    await Promise.all(grid.flatMap((row, y) => row.map((p, x) => tween(d(p), { x, y }, 420, easeOut))))
  }
  busy = false
  idleSince = performance.now()
  if (moves.value <= 0) finish()
}

// 播一層消除：消掉的縮小、噴碎片，新的特殊飾品彈出來，分數浮起來
async function play(res, level) {
  if (!res.cleared.length) return
  combo.value = level
  score.value += res.points
  countUp()
  let cx = 0
  let cy = 0
  for (const c of res.cleared) {
    const o = d(c.p)
    disp.delete(c.p.id)
    const g = { p: c.p, ...o }
    ghosts.push(g)
    cx += c.x
    cy += c.y
    spray(c.x, c.y, c.p.sp ? 10 : 6)
    tween(g, { s: 0, a: 0 }, 220, easeIn).then(() => (ghosts = ghosts.filter((x) => x !== g)))
  }
  floatText(`+${res.points}`, cx / res.cleared.length, cy / res.cleared.length, level)
  for (const c of res.created) {
    const o = d(c.p)
    Object.assign(o, { x: c.x, y: c.y, s: 0.3, a: 1 })
    tween(o, { s: 1 }, 420, easeSpring)
  }
  await wait(230)
}

async function drop() {
  const falls = settle(grid)
  await Promise.all(
    falls.map((f) => {
      const o = d(f.p)
      if (f.from < 0) Object.assign(o, { x: f.x, y: f.from, s: 1, a: 1 })
      return tween(o, { y: f.to }, Math.min(520, 160 + (f.to - f.from) * 55), easeOut)
    })
  )
}

let counting = 0
function countUp() {
  cancelAnimationFrame(counting)
  if (reduced) return (shown.value = score.value)
  const step = () => {
    const diff = score.value - shown.value
    if (diff <= 0) return
    shown.value += Math.max(1, Math.ceil(diff * 0.18))
    counting = requestAnimationFrame(step)
  }
  counting = requestAnimationFrame(step)
}

function finish() {
  over.value = true
  if (!DEMO && score.value > best.value) {
    best.value = score.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch (e) {}
  }
}

function restart() {
  reset()
}

// ---------- 小特效 ----------
function spray(x, y, n) {
  if (reduced || bits.length > 360) return
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const v = 1.6 + Math.random() * 2.6
    bits.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: 1, size: 0.07 + Math.random() * 0.07, r: Math.random() * 6 })
  }
}
function floatText(text, x, y, level) {
  if (reduced) return
  const f = { text: level > 1 ? `${text} ×${level}` : text, x: x + 0.5, y: y + 0.5, a: 1 }
  floats.push(f)
  tween(f, { y: f.y - 0.9, a: 0 }, 900, easeOut).then(() => (floats = floats.filter((x) => x !== f)))
}

// ---------- 畫面 ----------
function readColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n) => cs.getPropertyValue(n).trim()
  colors = { ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'), line: v('--line-strong'), brand: v('--brand'), bg: v('--bg'), mono: v('--font-mono') }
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

// 六種飾品：c 是一格的寬度，畫在 (0, 0) 為中心、大約 ±0.3c 的範圍
// 實心：樹、鈴鐺、襪子；線條：禮物、彩球（下半實心）、蠟燭（火焰實心）——用形狀和實心／線條分得出來，不靠顏色
const GLYPHS = [
  // 0 樹
  (x, c) => {
    x.beginPath()
    x.moveTo(0, -0.34 * c)
    x.lineTo(0.17 * c, -0.1 * c)
    x.lineTo(0.09 * c, -0.1 * c)
    x.lineTo(0.27 * c, 0.15 * c)
    x.lineTo(-0.27 * c, 0.15 * c)
    x.lineTo(-0.09 * c, -0.1 * c)
    x.lineTo(-0.17 * c, -0.1 * c)
    x.closePath()
    x.fill()
    x.fillRect(-0.05 * c, 0.15 * c, 0.1 * c, 0.15 * c)
  },
  // 1 鈴鐺
  (x, c) => {
    x.beginPath()
    x.moveTo(-0.28 * c, 0.17 * c)
    x.quadraticCurveTo(-0.2 * c, 0.1 * c, -0.2 * c, -0.04 * c)
    x.bezierCurveTo(-0.2 * c, -0.3 * c, 0.2 * c, -0.3 * c, 0.2 * c, -0.04 * c)
    x.quadraticCurveTo(0.2 * c, 0.1 * c, 0.28 * c, 0.17 * c)
    x.closePath()
    x.fill()
    x.beginPath()
    x.arc(0, 0.25 * c, 0.065 * c, 0, Math.PI * 2)
    x.fill()
    x.beginPath()
    x.arc(0, -0.29 * c, 0.045 * c, 0, Math.PI * 2)
    x.fill()
  },
  // 2 禮物盒
  (x, c) => {
    x.lineWidth = 0.065 * c
    x.strokeRect(-0.24 * c, -0.1 * c, 0.48 * c, 0.38 * c)
    x.beginPath()
    x.moveTo(-0.27 * c, -0.1 * c)
    x.lineTo(0.27 * c, -0.1 * c)
    x.moveTo(0, -0.1 * c)
    x.lineTo(0, 0.28 * c)
    x.stroke()
    // 蝴蝶結
    x.beginPath()
    x.ellipse(-0.08 * c, -0.19 * c, 0.08 * c, 0.05 * c, -0.5, 0, Math.PI * 2)
    x.moveTo(0.16 * c, -0.19 * c)
    x.ellipse(0.08 * c, -0.19 * c, 0.08 * c, 0.05 * c, 0.5, 0, Math.PI * 2)
    x.stroke()
  },
  // 3 襪子
  (x, c) => {
    x.beginPath()
    x.moveTo(-0.12 * c, -0.18 * c)
    x.lineTo(0.1 * c, -0.18 * c)
    x.lineTo(0.1 * c, 0.08 * c)
    x.lineTo(0.22 * c, 0.14 * c)
    x.quadraticCurveTo(0.3 * c, 0.3 * c, 0.12 * c, 0.3 * c)
    x.lineTo(-0.02 * c, 0.3 * c)
    x.quadraticCurveTo(-0.14 * c, 0.3 * c, -0.13 * c, 0.15 * c)
    x.closePath()
    x.fill()
    x.lineWidth = 0.055 * c
    x.strokeRect(-0.16 * c, -0.32 * c, 0.3 * c, 0.1 * c)
  },
  // 4 彩球（下半實心）
  (x, c) => {
    const r = 0.23 * c
    x.lineWidth = 0.065 * c
    x.beginPath()
    x.arc(0, 0.06 * c, r, 0, Math.PI * 2)
    x.stroke()
    x.beginPath()
    x.arc(0, 0.06 * c, r, 0, Math.PI)
    x.closePath()
    x.fill()
    x.fillRect(-0.06 * c, -0.27 * c, 0.12 * c, 0.08 * c)
  },
  // 5 蠟燭
  (x, c) => {
    x.lineWidth = 0.065 * c
    x.strokeRect(-0.11 * c, -0.06 * c, 0.22 * c, 0.36 * c)
    x.beginPath()
    x.moveTo(0, -0.34 * c)
    x.quadraticCurveTo(0.11 * c, -0.2 * c, 0, -0.12 * c)
    x.quadraticCurveTo(-0.11 * c, -0.2 * c, 0, -0.34 * c)
    x.fill()
  }
]

function starPath(x, r) {
  x.beginPath()
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  x.closePath()
}

function drawPiece(ctx, p, o, c) {
  if (o.a <= 0.01 || o.s <= 0.01) return
  ctx.save()
  ctx.globalAlpha = o.a
  ctx.translate((o.x + 0.5) * c, (o.y + 0.5) * c)
  ctx.scale(o.s, o.s)
  if (p.sp) {
    // 特殊飾品：反白的方塊
    ctx.fillStyle = colors.ink
    ctx.beginPath()
    ctx.roundRect(-0.44 * c, -0.44 * c, 0.88 * c, 0.88 * c, 0.16 * c)
    ctx.fill()
    ctx.fillStyle = colors.bg
    ctx.strokeStyle = colors.bg
    if (p.sp === 'flake') {
      GLYPHS[p.t](ctx, c * 0.86)
      // 四邊中間的小刻度：消掉時整排、整列一起消
      ctx.lineWidth = 0.05 * c
      ctx.beginPath()
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        ctx.moveTo(dx * 0.42 * c, dy * 0.42 * c)
        ctx.lineTo(dx * 0.33 * c, dy * 0.33 * c)
      }
      ctx.stroke()
    } else {
      starPath(ctx, 0.3 * c)
      ctx.fill()
    }
  } else {
    ctx.fillStyle = colors.ink
    ctx.strokeStyle = colors.ink
    ctx.lineJoin = 'round'
    GLYPHS[p.t](ctx, c)
  }
  ctx.restore()
}

function ring(ctx, cell, c, color, dash) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(2, c * 0.055)
  if (dash) ctx.setLineDash([c * 0.12, c * 0.08])
  ctx.beginPath()
  ctx.roundRect(cell[0] * c + c * 0.05, cell[1] * c + c * 0.05, c * 0.9, c * 0.9, c * 0.18)
  ctx.stroke()
  ctx.restore()
}

let last = 0
function loop(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000)
  last = now
  stepTweens(now)
  const cv = canvas.value
  if (!cv) return
  const ctx = cv.getContext('2d')
  const W = cv.width
  const c = W / SIZE
  ctx.clearRect(0, 0, W, W)

  // 格點：跟貪吃蛇一樣，像方格紙
  ctx.fillStyle = colors.line
  const r0 = Math.max(1, c * 0.035)
  for (let y = 1; y < SIZE; y++)
    for (let x = 1; x < SIZE; x++) {
      ctx.beginPath()
      ctx.arc(x * c, y * c, r0, 0, Math.PI * 2)
      ctx.fill()
    }

  // 閒著 6 秒：把可以走的那一步框起來
  if (!busy && !over.value && !hint && now - idleSince > 6000) hint = findMove(grid)
  if (hint && !busy) {
    const pulse = reduced ? 1 : 0.55 + 0.45 * Math.sin(now / 220)
    ctx.globalAlpha = pulse
    for (const h of hint) ring(ctx, h, c, colors.ink3, true)
    ctx.globalAlpha = 1
  }
  if (selected) ring(ctx, selected, c, colors.brand)
  if (showCursor && !selected) ring(ctx, cursor, c, colors.ink3, true)

  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const p = grid[y]?.[x]
      if (p) drawPiece(ctx, p, d(p), c)
    }
  for (const g of ghosts) drawPiece(ctx, g.p, g, c)

  // 碎片：小方塊往外噴、往下掉
  if (bits.length) {
    ctx.fillStyle = colors.ink
    bits = bits.filter((b) => {
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.vy += 9 * dt
      b.life -= dt * 1.8
      if (b.life <= 0) return false
      ctx.globalAlpha = b.life
      ctx.save()
      ctx.translate(b.x * c, b.y * c)
      ctx.rotate(b.r + b.life * 3)
      ctx.fillRect((-b.size * c) / 2, (-b.size * c) / 2, b.size * c, b.size * c)
      ctx.restore()
      return true
    })
    ctx.globalAlpha = 1
  }

  // 浮起來的分數
  if (floats.length) {
    ctx.font = `700 ${Math.round(c * 0.32)}px ${colors.mono || 'monospace'}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const f of floats) {
      ctx.globalAlpha = f.a
      ctx.lineWidth = c * 0.12
      ctx.strokeStyle = colors.bg
      ctx.strokeText(f.text, f.x * c, f.y * c)
      ctx.fillStyle = colors.ink
      ctx.fillText(f.text, f.x * c, f.y * c)
    }
    ctx.globalAlpha = 1
  }
  frame = requestAnimationFrame(loop)
}

// ---------- 操作 ----------
let down = null // { cell, x, y, moved }
function cellAt(e) {
  const r = canvas.value.getBoundingClientRect()
  const x = Math.floor(((e.clientX - r.left) / r.width) * SIZE)
  const y = Math.floor(((e.clientY - r.top) / r.height) * SIZE)
  return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? [x, y] : null
}
function onDown(e) {
  if (busy || over.value) return
  const cell = cellAt(e)
  if (!cell) return
  canvas.value.setPointerCapture?.(e.pointerId)
  showCursor = false
  down = { cell, x: e.clientX, y: e.clientY, moved: false }
}
function onMove(e) {
  if (!down || down.moved) return
  const dx = e.clientX - down.x
  const dy = e.clientY - down.y
  const cw = canvas.value.getBoundingClientRect().width / SIZE
  if (Math.max(Math.abs(dx), Math.abs(dy)) < cw * 0.3) return
  down.moved = true
  const dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]
  attempt(down.cell, [down.cell[0] + dir[0], down.cell[1] + dir[1]])
}
function onUp() {
  if (down && !down.moved) tap(down.cell)
  down = null
}
function tap(cell) {
  idleSince = performance.now()
  hint = null
  if (!selected) selected = cell
  else if (selected[0] === cell[0] && selected[1] === cell[1]) selected = null
  else if (isAdjacent(selected, cell)) attempt(selected, cell)
  else selected = cell
}

const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
function onKey(e) {
  if (e.key === 'Escape') return emit('close')
  const k = KEYS[e.key]
  if (k) {
    e.preventDefault()
    showCursor = true
    const next = [Math.min(SIZE - 1, Math.max(0, cursor[0] + k[0])), Math.min(SIZE - 1, Math.max(0, cursor[1] + k[1]))]
    // 已經選了一格：方向鍵直接往那個方向換
    if (selected && isAdjacent(selected, next) && selected[0] === cursor[0] && selected[1] === cursor[1]) {
      cursor = next
      return attempt(selected, next)
    }
    cursor = next
  } else if ((e.code === 'Space' || e.key === 'Enter') && !over.value) {
    e.preventDefault()
    showCursor = true
    tap([...cursor])
  }
}

let prevOverflow = ''
let mo = null
let prevFocus = null
const root = ref(null)
onMounted(() => {
  // 焦點移進遊戲，不然方向鍵、Enter 會同時打到後面的終端機
  prevFocus = document.activeElement
  root.value?.focus({ preventScroll: true })
  unlock('xmas')
  resize()
  reset()
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', resize)
  mo = new MutationObserver(readColors)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  cancelAnimationFrame(counting)
  document.documentElement.style.overflow = prevOverflow
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', resize)
  mo?.disconnect()
  if (prevFocus?.isConnected) prevFocus.focus({ preventScroll: true })
})

const pad4 = (n) => String(n).padStart(4, '0')
</script>

<template>
  <div ref="root" class="egg" role="dialog" aria-modal="true" aria-label="點亮聖誕樹" tabindex="-1">
    <header class="egg-top">
      <span class="egg-tag">TCIVS / CSE <b>—</b> LIGHTS.EXE</span>
      <button class="egg-close" aria-label="關閉" data-cursor="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
    </header>

    <div class="egg-body">
      <aside class="egg-side">
        <div class="egg-score">
          <span class="label">SCORE</span>
          <strong class="big num">{{ pad4(shown) }}</strong>
          <span class="best num"><span class="label">BEST</span> {{ pad4(best) }}</span>
        </div>

        <div class="egg-tree" :class="{ won }">
          <svg viewBox="0 0 100 100" class="tree" aria-hidden="true">
            <path class="tree-wire" :d="garland" />
            <path class="tree-trunk" d="M45 86 H55 V96 H45 Z" />
            <path class="tree-star" d="M50 5 L53.5 14.2 L63.3 14.7 L55.6 20.8 L58.2 30.3 L50 24.9 L41.8 30.3 L44.4 20.8 L36.7 14.7 L46.5 14.2 Z" />
            <circle v-for="(b, i) in bulbs" :key="i" class="bulb" :class="{ on: i < lit }" :cx="b[0]" :cy="b[1]" r="5" />
          </svg>
          <div class="tree-text">
            <span class="label">MOVES</span>
            <strong class="moves num">剩 {{ moves }} 步</strong>
            <span class="goal">{{ won ? '樹點亮了' : `還差 ${left} 分點亮` }}</span>
          </div>
        </div>

        <p class="egg-help">把一格拖到旁邊交換，連成 3 個一樣的就消掉。連成 4 個留下雪花（整排整列一起消），5 個留下星星（換到哪一種，那一種全消）。</p>
      </aside>

      <div class="egg-board">
        <canvas
          ref="canvas"
          class="egg-canvas"
          @pointerdown="onDown"
          @pointermove="onMove"
          @pointerup="onUp"
          @pointercancel="down = null"
        ></canvas>
        <p v-if="combo > 1" :key="combo" class="egg-combo num" aria-live="polite">連鎖 ×{{ combo }}</p>
        <Transition name="fade">
          <div v-if="over" class="egg-msg">
            <strong>{{ won ? '樹點亮了' : '步數用完了' }}</strong>
            <span class="num">{{ score }} 分{{ score && score >= best ? '・新紀錄' : '' }}</span>
            <span v-if="!won">還差 {{ left }} 分，{{ BULBS - lit }} 顆燈泡沒亮</span>
            <span v-else>聖誕快樂</span>
            <button class="btn" @click="restart">再玩一次</button>
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
.egg {
  outline: none;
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
    clip-path: circle(0 at 50% 20%);
  }
  to {
    clip-path: circle(150% at 50% 20%);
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
  justify-content: center;
  align-content: center;
  gap: 16px;
  min-height: 0;
  padding-top: 12px;
}
@media (min-width: 900px) {
  .egg-body {
    grid-template-columns: 260px auto;
    align-items: end;
    gap: 56px;
  }
}
.egg-side {
  display: grid;
  gap: 20px;
  align-content: end;
}
.label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  color: var(--ink-3);
}
.egg-score {
  display: grid;
}
.big {
  font-size: clamp(3.5rem, 8vw, 6.5rem);
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: -0.05em;
}
.best {
  margin-top: 8px;
  font-family: var(--font-mono);
  font-size: 0.875rem;
}

/* 旁邊那棵樹：燈泡跟著分數一顆一顆亮，全亮時頂端的星星點起來 */
.egg-tree {
  display: grid;
  grid-template-columns: 112px 1fr;
  align-items: end;
  gap: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
.tree {
  display: block;
  width: 112px;
  height: 112px;
  overflow: visible;
}
.tree-wire {
  fill: none;
  stroke: var(--line-strong);
  stroke-width: 1.2;
  stroke-linejoin: round;
}
.tree-trunk {
  fill: var(--ink);
}
.tree-star {
  fill: none;
  stroke: var(--ink-3);
  stroke-width: 1.4;
  stroke-linejoin: round;
  transform-box: fill-box;
  transform-origin: center;
  transition: fill var(--dur-2), stroke var(--dur-2), transform var(--dur-3) var(--ease-spring);
}
.won .tree-star {
  fill: var(--ink);
  stroke: var(--ink);
  transform: scale(1.25) rotate(72deg);
}
.bulb {
  fill: var(--bg);
  stroke: var(--line-strong);
  stroke-width: 1.4;
  transform-box: fill-box;
  transform-origin: center;
  transition: fill var(--dur-1), stroke var(--dur-1), transform var(--dur-2) var(--ease-spring);
}
.bulb.on {
  fill: var(--ink);
  stroke: var(--ink);
  transform: scale(1.18);
}
.tree-text {
  display: grid;
  gap: 2px;
  padding-bottom: 4px;
}
.moves {
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.goal {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.won .goal {
  color: var(--ink);
  font-weight: 700;
}
.egg-help {
  font-size: 0.8125rem;
  color: var(--ink-3);
  line-height: 1.6;
}
@media (max-width: 899.98px) {
  .egg-side {
    grid-template-columns: auto 1fr;
    align-items: end;
    gap: 8px 16px;
  }
  .big {
    font-size: 2.75rem;
  }
  .best {
    margin-top: 2px;
    font-size: 0.75rem;
  }
  .egg-tree {
    grid-template-columns: 1fr 64px;
    gap: 10px;
    padding-top: 0;
    border: 0;
  }
  .tree {
    grid-column: 2;
    grid-row: 1;
    width: 64px;
    height: 64px;
  }
  .tree-text {
    grid-column: 1;
    grid-row: 1;
    justify-items: end;
    text-align: right;
  }
  .tree-text .label {
    display: none;
  }
  .moves {
    font-size: 1.125rem;
  }
  .goal {
    font-size: 0.75rem;
  }
  .egg-help {
    display: none;
  }
}
.egg-board {
  position: relative;
  width: min(86vw, calc(100dvh - 250px), 600px);
  min-width: 260px;
  aspect-ratio: 1;
  border: 1px solid var(--line-strong);
}
@media (max-width: 899.98px) {
  .egg-board {
    width: min(calc(100vw - var(--gutter) * 2), calc(100dvh - 210px));
  }
}
.egg-canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: pointer;
}
.egg-combo {
  position: absolute;
  top: -1px;
  right: -1px;
  margin: 0;
  padding: 4px 10px;
  background: var(--ink);
  color: var(--bg);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  animation: combo-in var(--dur-2) var(--ease-spring);
  pointer-events: none;
}
@keyframes combo-in {
  from {
    transform: translateY(-6px);
    opacity: 0;
  }
}
.egg-msg {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  padding: 20px;
  background: color-mix(in srgb, var(--bg) 82%, transparent);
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
  .egg-combo {
    animation: none;
  }
}
:root[data-motion='reduce'] .egg,
:root[data-motion='reduce'] .egg-combo {
  animation: none;
}
</style>
