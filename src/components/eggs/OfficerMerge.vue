<script setup>
// 彩蛋：在科學會頁的團體照上一直左右滑（8 秒內換 6 次，見 CouncilView.vue），開出「科幹合成」。
// 玩法像合成大西瓜：從上面丟下科幹，兩顆一樣的碰在一起就合成下一位、變大一號；堆過虛線就結束。
// 合成順序是本屆科幹倒過來排（order 越後面越小顆），最大顆是排第一位的（總幹／會長）。
// 物理是自己寫的簡單版本（重力、圓和圓碰撞），不用另外裝套件。
// 兩顆最大的（排第一位的科幹）合在一起 → 變成林居利（循環影片 public/eggs/lin.mp4），遊戲正式結束，解鎖第 12 個彩蛋 lin。
// 2026-12-20 調簡單：球小一點（最大顆從寬度約 1/4 縮成約 1/5）、只掉前 4 種、過線 3 秒才結束。
// 隱藏作弊（不寫在畫面、CHANGELOG）：一局內 2 秒連點右邊「NEXT」那顆 5 下，手上這顆變成最大顆（總幹）；作弊的那局不記最高分。
// 後面變簡單（同學留言）：合出第 7 位以後不掉最小的，第 9 位以後前四小都不掉，場上剩下的小顆一起升級，不會卡在下面沒得合（規則在 STAGES）。
// 2026-12-16 修：堆滿了還能一直玩（球被擠到棋盤外面、一直抖，速度判斷永遠不成立）→ 不看速度，頂端過虛線 1.2 秒就結束，超出棋盤立刻結束。
import { pushRecord } from '@/stores/scores'
import GameBoard from './GameBoard.vue'
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useEggStage } from '@/eggs/stage'
import { arrive, cancel, dress, flying } from '@/eggs/portal'
import { unlock } from '@/eggs'
import { buzz, tapFeel } from '@/utils/haptics'
import { xmasOn } from '@/constants/xmas'

const props = defineProps({
  officers: { type: Array, default: () => [] },
  term: { type: String, default: '' },
  loading: { type: Boolean, default: false }, // 科幹資料還在讀
  previewWin: { type: Boolean, default: false } // 預覽用：直接顯示合出林居利的畫面
})
const emit = defineEmits(['close'])

// 立體感（2026-12-23）：球的光影、碰撞時壓扁、歪一下再擺正、合成時的碎粒和加分數字、連續合成的倍數字。
// 只加在球上，容器和版面沒有動；不要的話改成 false 就回到原本的樣子。
const DEPTH = true

const W = 400 // 棋盤寬度（邏輯單位），畫的時候再依實際大小縮放
const H = 560
// 地板：聖誕節（12/23–12/25）容器底有一層雪（.egg-snow，高 7%），科幹停在雪面上，不會沉進雪裡
const SNOW = 28
const floorY = () => (xmasOn.value ? H - SNOW : H)
const DANGER = 96 // 虛線的高度：球的頂端停在這條線上面超過 3 秒就結束
const SHAKE_EVERY = 200 // 每拿 200 分可以搖一次容器（最多存 3 次）
const MAX_LEVELS = 11
useEggStage()
const BEST_KEY = 'egg-merge-best'
// 個別科幹的球調小（乘上這個倍數），但一定比前一級大一點，合成起來還是越來越大
const BALL_SCALE = { 曾子瑜: 0.85 }

// 合成順序：本屆科幹倒過來（最後一位最小），最多 11 級
const levels = computed(() => {
  const list = props.officers.slice(0, MAX_LEVELS).reverse()
  const n = list.length
  let prevR = 0
  return list.map((o, i) => {
    // 半徑從 16 長到大約棋盤寬度的 1/4，越後面長得越快（像水果一樣越大越難合）
    const base = 16 + (n > 1 ? Math.pow(i / (n - 1), 1.25) : 0) * 74
    const r = Math.round(Math.max(prevR + 2, base * (BALL_SCALE[o.name] ?? 1)))
    prevR = r
    return { name: o.name, position: o.position, photo: o.photo, r, points: ((i + 1) * (i + 2)) / 2 }
  })
})
const dropLevels = computed(() => Math.min(4, Math.max(1, levels.value.length - 2)))

// 合得越大，掉下來的球也跟著變大：[合到第幾級, 最小掉哪一級, 最大掉哪一級, 合成分數乘幾倍]（級數從 0 算，人太少的屆別不用）
// 最後一段不掉前四小的，合成次數變少，分數加倍才跟得上以前的最高分
const STAGES = [[0, 0, 3, 1], [6, 1, 3, 1], [8, 4, 5, 2]]
const LAST_STAGE = STAGES[STAGES.length - 1]
const staged = computed(() => levels.value.length > LAST_STAGE[0] + 1)
const stage = computed(() => (staged.value ? STAGES.filter((s) => topReached.value >= s[0]).pop() : [0, 0, dropLevels.value - 1, 1]))
const minDrop = computed(() => stage.value[1])

const canvas = ref(null)
const score = ref(0)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const over = ref(false)
const won = ref(false) // 合出林居利
const nextLevel = ref(0)
const topReached = ref(0) // 目前合成到第幾級（給下面的合成路線標示）
const shakesUsed = ref(0)
const shakes = computed(() => Math.min(3, Math.floor(score.value / SHAKE_EVERY) - shakesUsed.value))
const shaking = ref(false)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

let balls = []
let pops = [] // 合成時的圓圈擴散
let bits = [] // 合成時噴出來的碎粒
let floats = [] // 往上飄的加分數字
let chain = 0 // 1.2 秒內連續合成幾次
let chainAt = 0
let current = 0 // 手上這顆的等級
let aimX = W / 2
let canDropAt = 0
let frame = 0
let last = 0
let acc = 0
let dangerSince = 0
let graceUntil = 0
let colors = {}
let id = 0
const images = new Map()

function loadImages() {
  for (const l of levels.value) {
    if (!l.photo || images.has(l.photo)) continue
    const img = new Image()
    img.src = l.photo
    images.set(l.photo, img)
  }
}

// 科幹資料比遊戲晚讀到（直接從「我的帳號」再玩）：讀到再下載照片、重新發一顆
watch(levels, () => {
  loadImages()
  if (!balls.length && !score.value) reset()
})

function randomDrop() {
  const [, min, max] = stage.value
  return min + Math.floor(Math.random() * (max - min + 1))
}

function reset() {
  balls = []
  pops = []
  bits = []
  floats = []
  chain = 0
  score.value = 0
  shakesUsed.value = 0
  over.value = false
  won.value = false
  topReached.value = 0
  cheated.value = false
  cheatTaps = []
  current = randomDrop()
  nextLevel.value = randomDrop()
  dangerSince = 0
  canDropAt = 0
}

function drop() {
  if (over.value || !levels.value.length) return
  const now = performance.now()
  if (now < canDropAt) return
  tapFeel()
  const r = levels.value[current].r
  // 偏一點點：放在同一個位置時才會自然往旁邊倒，不會疊成一根柱子
  balls.push({ id: id++, x: clamp(aimX + (Math.random() - 0.5) * 1.6, r, W - r), y: DANGER - r - 6, vx: 0, vy: 0, level: current, r, born: now, scale: 1, sq: 0, sv: 0, tilt: 0, tv: 0 })
  current = nextLevel.value
  nextLevel.value = randomDrop()
  canDropAt = now + 550
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// ---------- 物理 ----------
const G = 1500
function physics(dt) {
  const now0 = performance.now()
  for (const b of balls) {
    b.vy += G * dt
    b.vx *= 0.995
    b.x += b.vx * dt
    b.y += b.vy * dt
  }
  for (let iter = 0; iter < 4; iter++) {
    // 牆壁和地板
    for (const b of balls) {
      if (b.x < b.r) {
        b.x = b.r
        b.vx = Math.abs(b.vx) * 0.3
      } else if (b.x > W - b.r) {
        b.x = W - b.r
        b.vx = -Math.abs(b.vx) * 0.3
      }
      // 天花板：被擠的球不會被推出容器（以前一被擠出上緣就馬上結束）
      if (b.y < b.r && now0 - b.born > 300) {
        b.y = b.r
        if (b.vy < 0) b.vy = 0
      }
      if (b.y > floorY() - b.r) {
        b.y = floorY() - b.r
        if (b.vy > 0) {
          press(b, b.vy)
          b.vy *= -0.15
        }
        b.vx *= 0.96
      }
    }
    // 圓和圓：重疊就推開；一樣的就合成
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i]
      if (a.dead) continue
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j]
        if (b.dead) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const min = a.r + b.r
        const d2 = dx * dx + dy * dy
        if (d2 >= min * min) continue
        if (a.level === b.level) {
          merge(a, b)
          break
        }
        const d = Math.sqrt(d2) || 0.01
        const nx = dx / d
        const ny = dy / d
        const overlap = min - d
        const ma = a.r * a.r
        const mb = b.r * b.r
        const ka = mb / (ma + mb)
        const kb = ma / (ma + mb)
        a.x -= nx * overlap * ka
        a.y -= ny * overlap * ka
        b.x += nx * overlap * kb
        b.y += ny * overlap * kb
        // 互相靠近時，沿著碰撞方向交換一點速度（幾乎不彈）
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (rv < 0) {
          const imp = (-(1 + 0.1) * rv) / (1 / ma + 1 / mb)
          press(a, -rv)
          press(b, -rv)
          // 從旁邊被撞：往被撞的方向歪一下
          a.tv -= nx * Math.min(4, -rv * 0.006)
          b.tv += nx * Math.min(4, -rv * 0.006)
          a.vx -= (imp / ma) * nx
          a.vy -= (imp / ma) * ny
          b.vx += (imp / mb) * nx
          b.vy += (imp / mb) * ny
        }
      }
    }
    balls = balls.filter((b) => !b.dead)
  }
}

// 撞得越用力壓得越扁（只影響畫面，不影響物理）
function press(b, speed) {
  if (DEPTH && speed > 90) b.sv = Math.max(b.sv, Math.min(5.5, speed * 0.0075))
}

function merge(a, b) {
  a.dead = true
  b.dead = true
  const lv = a.level
  const x = (a.x + b.x) / 2
  const y = (a.y + b.y) / 2
  const top = levels.value.length - 1
  const points = levels.value[lv].points * stage.value[3]
  score.value += points
  const now = performance.now()
  pops.push({ x, y, r: levels.value[Math.min(lv + 1, top)].r, t: now })
  if (DEPTH) {
    chain = now - chainAt < 1200 ? chain + 1 : 1
    chainAt = now
    const r0 = levels.value[lv].r
    floats.push({ x, y: y - r0, t: now, text: `+${points}`, chain, big: 13 + Math.min(16, lv * 1.6) })
    const n = reduced ? 0 : Math.min(18, 7 + lv)
    for (let i = 0; i < n; i++) {
      const k = (i / n) * Math.PI * 2 + Math.random() * 0.4
      const v = 120 + Math.random() * 190 + lv * 12
      bits.push({ x: x + Math.cos(k) * r0, y: y + Math.sin(k) * r0, vx: Math.cos(k) * v, vy: Math.sin(k) * v - 130, r: 1.8 + Math.random() * 2.6 + lv * 0.18, t: now, brand: i % 3 === 0 })
    }
  }
  buzz(lv >= top - 2 ? 'big' : 'good')
  if (lv >= top) {
    // 兩顆最大的合在一起：林居利出現，遊戲正式結束
    score.value += 1000
    won.value = true
    over.value = true
    saveBest()
    unlock('lin')
    return
  }
  const r = levels.value[lv + 1].r
  balls.push({ id: id++, x, y, vx: (a.vx + b.vx) / 2, vy: Math.min(a.vy, b.vy) * 0.5, level: lv + 1, r, born: performance.now(), scale: 0.6, sq: 0, sv: 0, tilt: 0, tv: (Math.random() - 0.5) * 5 })
  const min = minDrop.value
  topReached.value = Math.max(topReached.value, lv + 1)
  if (minDrop.value > min) retireSmallest(now)
}

// 換階段的那一刻：手上、下一顆、場上剩下的小顆都升到現在會掉的最小那級
function retireSmallest(now) {
  const min = minDrop.value
  current = Math.max(current, min)
  nextLevel.value = Math.max(nextLevel.value, min)
  for (const b of balls) {
    if (b.dead || b.level >= min) continue
    b.scale = b.r / levels.value[min].r
    b.level = min
    b.r = levels.value[min].r
    pops.push({ x: b.x, y: b.y, r: b.r, t: now })
  }
}

function checkOver(now) {
  // 落下後超過 1 秒的球，頂端還在虛線上面 → 開始計時，連續 3 秒都這樣才結束。
  // 合成、搖晃時球會短暫被擠過線，不算；搖晃後 1.5 秒內也不算（不看速度，堆滿時球會一直抖）
  if (now < graceUntil) return (dangerSince = 0)
  const danger = balls.some((b) => now - b.born > 1000 && b.y - b.r < DANGER)
  if (!danger) return (dangerSince = 0)
  if (!dangerSince) dangerSince = now
  if (now - dangerSince > 3000) {
    buzz('bad')
    over.value = true
    saveBest()
  }
}
// 隱藏作弊：2 秒內連點 NEXT 5 下 → 手上這顆變成最大顆（一局一次，不記最高分）
const cheated = ref(false)
let cheatTaps = []
function onNextTap() {
  if (over.value || cheated.value || !levels.value.length) return
  const now = performance.now()
  cheatTaps = cheatTaps.filter((t) => now - t < 2000)
  cheatTaps.push(now)
  if (cheatTaps.length < 5) return
  cheatTaps = []
  cheated.value = true
  current = levels.value.length - 1
}
function saveBest() {
  if (cheated.value || score.value <= best.value) return
  best.value = score.value
  try {
    localStorage.setItem(BEST_KEY, String(best.value))
  } catch (e) {}
  pushRecord('merge', best.value)
}

// ---------- 畫面 ----------
function readColors() {
  const cs = getComputedStyle(document.documentElement)
  const v = (n) => cs.getPropertyValue(n).trim()
  colors = { ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'), line: v('--line-strong'), bg: v('--bg'), surface: v('--surface-2'), brand: v('--brand') }
}

let scale = 1
function resize() {
  const c = canvas.value
  if (!c) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  scale = (c.clientWidth / W) * dpr
  c.width = Math.round(c.clientWidth * dpr)
  c.height = Math.round(c.clientHeight * dpr)
  readColors()
}

// 球面的光影：左上亮、右下暗、最邊邊一圈反光。先畫好一張，之後每顆球縮放貼上去（手機才不會慢）
let gloss = null
function glossImage() {
  if (gloss) return gloss
  const S = 256
  gloss = document.createElement('canvas')
  gloss.width = gloss.height = S
  const c = gloss.getContext('2d')
  c.beginPath()
  c.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2)
  c.clip()
  let g = c.createRadialGradient(S * 0.4, S * 0.34, S * 0.2, S * 0.5, S * 0.5, S * 0.52)
  g.addColorStop(0, 'rgba(12,8,24,0)')
  g.addColorStop(0.62, 'rgba(12,8,24,0.05)')
  g.addColorStop(0.88, 'rgba(12,8,24,0.26)')
  g.addColorStop(1, 'rgba(12,8,24,0.42)')
  c.fillStyle = g
  c.fillRect(0, 0, S, S)
  // 右下從地板反上來的光
  g = c.createRadialGradient(S * 0.44, S * 0.42, S * 0.42, S * 0.44, S * 0.42, S * 0.6)
  g.addColorStop(0, 'rgba(255,255,255,0)')
  g.addColorStop(1, 'rgba(255,255,255,0.34)')
  c.fillStyle = g
  c.fillRect(0, 0, S, S)
  // 上緣的亮面：不蓋到臉
  c.save()
  c.translate(S * 0.36, S * 0.13)
  c.rotate(-0.42)
  c.scale(1, 0.34)
  g = c.createRadialGradient(0, 0, 0, 0, 0, S * 0.2)
  g.addColorStop(0, 'rgba(255,255,255,0.85)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(-S, -S, S * 2, S * 2)
  c.restore()
  return gloss
}

function drawBall(ctx, x, y, level, s = 1, alpha = 1, body = null) {
  const l = levels.value[level]
  const r = l.r * s
  ctx.save()
  ctx.globalAlpha = alpha
  if (DEPTH && body) {
    // 壓扁：以球的底部為準，寬一點、矮一點
    ctx.translate(x, y + r)
    ctx.scale(1 + body.sq * 0.55, 1 - body.sq)
    ctx.translate(-x, -y - r)
  }
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = colors.surface
  ctx.fill()
  const img = l.photo && images.get(l.photo)
  if (img && img.complete && img.naturalWidth) {
    ctx.save()
    ctx.clip()
    // 照片裁成圓形，稍微放大一點，臉才不會太小
    const side = r * 2.15
    if (DEPTH && body) {
      ctx.translate(x, y)
      ctx.rotate(body.tilt)
      ctx.translate(-x, -y)
    }
    ctx.drawImage(img, x - side / 2, y - side / 2 + r * 0.08, side, side)
    ctx.restore()
  } else {
    ctx.fillStyle = colors.ink
    ctx.fill()
    ctx.fillStyle = colors.bg
    ctx.font = `800 ${Math.max(9, r * 0.62)}px 'Taipei Sans TC', sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(l.name.slice(-2), x, y + 1)
  }
  if (DEPTH) ctx.drawImage(glossImage(), x - r, y - r, r * 2, r * 2)
  // 細框：越大顆框越粗，看得出層級
  ctx.lineWidth = 1 + level * 0.25
  ctx.strokeStyle = colors.ink
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.stroke()
  // 夠大的球，下緣寫名字
  if (r >= 34) {
    const fs = Math.min(15, r * 0.24)
    ctx.font = `700 ${fs}px 'Taipei Sans TC', sans-serif`
    const label = l.name
    const tw = ctx.measureText(label).width + fs
    ctx.fillStyle = colors.ink
    ctx.beginPath()
    ctx.roundRect(x - tw / 2, y + r - fs * 2.1, tw, fs * 1.5, fs * 0.75)
    ctx.fill()
    ctx.fillStyle = colors.bg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, x, y + r - fs * 1.35)
  }
  ctx.restore()
}

function draw(now) {
  const c = canvas.value
  const ctx = c.getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, c.width, c.height)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)

  // 虛線：危險高度；快結束時閃一下
  const warn = dangerSince && !reduced ? 0.4 + 0.6 * Math.abs(Math.sin(now / 120)) : 1
  ctx.save()
  ctx.globalAlpha = warn
  ctx.strokeStyle = dangerSince ? colors.ink : colors.line
  ctx.lineWidth = 1.5
  ctx.setLineDash([6, 6])
  ctx.beginPath()
  ctx.moveTo(0, DANGER)
  ctx.lineTo(W, DANGER)
  ctx.stroke()
  ctx.restore()

  // 手上這顆＋落點導引線（紫色＝你現在操作的位置）
  if (!over.value && levels.value.length && !flying.value) {
    const r = levels.value[current].r
    const x = clamp(aimX, r, W - r)
    const ready = now >= canDropAt
    ctx.save()
    ctx.strokeStyle = colors.brand
    ctx.globalAlpha = ready ? 0.7 : 0.25
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x, DANGER - 6)
    ctx.lineTo(x, floorY())
    ctx.stroke()
    ctx.restore()
    drawBall(ctx, x, DANGER - r - 6, current, 1, ready ? 1 : 0.35)
  }

  if (DEPTH) {
    // 落在地板上的影子：球離地板越近越深、越窄
    for (const b of balls) {
      const gap = floorY() - b.y - b.r
      if (gap > 60) continue
      const k = 1 - gap / 60
      ctx.globalAlpha = 0.2 * k
      ctx.fillStyle = '#0c0818'
      ctx.beginPath()
      ctx.ellipse(b.x, floorY() - 1.5, b.r * (0.62 + (1 - k) * 0.3), 3.2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  for (const b of balls) {
    if (b.scale < 1) b.scale = reduced ? 1 : Math.min(1, b.scale + 0.06)
    drawBall(ctx, b.x, b.y, b.level, easeBack(b.scale), 1, reduced ? null : b)
  }
  if (DEPTH) drawExtras(ctx, now)

  // 合成時的圓圈擴散
  pops = pops.filter((p) => now - p.t < 500)
  if (!reduced)
    for (const p of pops) {
      const k = (now - p.t) / 500
      ctx.save()
      ctx.globalAlpha = 1 - k
      ctx.strokeStyle = colors.ink
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r * (1 + k * 0.6), 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
}
// 碎粒、加分數字、連續合成
let extrasAt = 0
function drawExtras(ctx, now) {
  const dt = Math.min(0.04, (now - (extrasAt || now)) / 1000)
  extrasAt = now
  // 壓扁和歪掉都是彈簧：慢慢回到原本的樣子
  for (const b of balls) {
    b.sv += (-b.sq * 420 - b.sv * 17) * dt
    b.sq = clamp(b.sq + b.sv * dt, -0.12, 0.2)
    b.tv += (-b.tilt * 60 - b.tv * 5) * dt
    b.tilt = clamp(b.tilt + b.tv * dt, -0.5, 0.5)
  }
  bits = bits.filter((p) => now - p.t < 620)
  for (const p of bits) {
    p.vy += 900 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.y > floorY() - p.r) (p.y = floorY() - p.r), (p.vy *= -0.4)
    const k = 1 - (now - p.t) / 620
    ctx.globalAlpha = Math.min(1, k * 2)
    ctx.fillStyle = p.brand ? colors.brand : colors.ink
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r * (0.4 + k * 0.6), 0, Math.PI * 2)
    ctx.fill()
  }
  floats = floats.filter((f) => now - f.t < 900)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const f of floats) {
    const k = (now - f.t) / 900
    const y = Math.max(16, f.y - (1 - Math.pow(1 - k, 3)) * 34)
    ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4
    ctx.font = `800 ${f.big}px 'Space Grotesk', 'Taipei Sans TC', sans-serif`
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.strokeStyle = colors.bg
    ctx.strokeText(f.text, f.x, y)
    ctx.fillStyle = colors.ink
    ctx.fillText(f.text, f.x, y)
    if (f.chain > 1) {
      ctx.font = `800 ${f.big * 0.8}px 'Space Grotesk', 'Taipei Sans TC', sans-serif`
      const cy = y - f.big * 1.05
      ctx.strokeText(`×${f.chain}`, f.x, cy)
      ctx.fillStyle = colors.brand
      ctx.fillText(`×${f.chain}`, f.x, cy)
    }
  }
  ctx.globalAlpha = 1
}
const easeBack = (t) => (t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2))

function loop() {
  // 不用瀏覽器給的時間：手機忙的時候會比現在早很多，剛合成的動畫算出負的時間，畫面會停住
  const now = performance.now()
  const dt = Math.min(50, now - (last || now))
  last = now
  if (!over.value) {
    acc += dt
    const STEP = 1000 / 120
    while (acc >= STEP) {
      physics(STEP / 1000)
      acc -= STEP
    }
    checkOver(now)
  }
  draw(now)
  frame = requestAnimationFrame(loop)
}

// ---------- 操作 ----------
function toBoard(e) {
  const rect = canvas.value.getBoundingClientRect()
  return ((e.clientX - rect.left) / rect.width) * W
}
function onMove(e) {
  aimX = toBoard(e)
}
function onDown(e) {
  aimX = toBoard(e)
  canvas.value.setPointerCapture?.(e.pointerId)
}
function onUp(e) {
  aimX = toBoard(e)
  drop()
}
function onKey(e) {
  if (e.key === 'Escape') return emit('close')
  if (e.key === 'ArrowLeft') aimX = clamp(aimX - 18, 0, W)
  else if (e.key === 'ArrowRight') aimX = clamp(aimX + 18, 0, W)
  else if (e.key === 's' || e.key === 'S') shake()
  else if (e.code === 'Space' || e.key === 'Enter' || e.key === 'ArrowDown') {
    over.value ? restart() : drop()
  } else return
  e.preventDefault()
}
// 搖晃容器：每顆球往上、往左右隨機彈一下，讓卡住的位置重新滾動
function shake() {
  if (over.value || shakes.value <= 0) return
  shakesUsed.value++
  for (const b of balls) {
    b.vx += (Math.random() * 2 - 1) * 420
    b.vy -= 260 + Math.random() * 260
  }
  graceUntil = performance.now() + 1500
  dangerSince = 0
  if (!reduced) {
    shaking.value = false
    requestAnimationFrame(() => (shaking.value = true))
  }
}
function restart() {
  reset()
}

let prevOverflow = ''
let mo = null
onMounted(() => {
  if (!props.previewWin) unlock('merge')
  loadImages()
  reset()
  if (props.previewWin) {
    won.value = true
    over.value = true
  }
  resize()
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', resize)
  mo = new MutationObserver(readColors)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  frame = requestAnimationFrame(loop)
})
// 從團體照（或蛋盒）跳過來的那顆：換上這一局第一位科幹的照片，飛到手上那顆的位置
watch(
  () => canvas.value && levels.value.length,
  (n) => {
    if (!n || !flying.value) return
    const l = levels.value[current]
    dress(l.photo)
    arrive(() => {
      const c = canvas.value?.getBoundingClientRect()
      const k = c && c.width / W
      return c && { x: c.left + clamp(aimX, l.r, W - l.r) * k, y: c.top + (DANGER - l.r - 6) * k, w: l.r * 2 * k }
    })
  },
  { flush: 'post', immediate: true }
)
onBeforeUnmount(() => {
  cancel()
  cancelAnimationFrame(frame)
  document.documentElement.style.overflow = prevOverflow
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', resize)
  mo?.disconnect()
})

const pad4 = (n) => String(n).padStart(4, '0')
</script>

<template>
  <div class="egg" role="dialog" aria-modal="true" aria-label="科幹合成">
    <header class="egg-top">
      <span class="egg-tag">TCIVS / CSE <b>—</b> MERGE.EXE<template v-if="term">・第 {{ term }} 屆</template></span>
      <button class="egg-close" aria-label="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
    </header>

    <div class="egg-body">
      <div class="egg-score">
        <span class="label">SCORE</span>
        <strong class="big num" data-no-i18n>{{ pad4(score) }}</strong>
        <span class="best num"><span class="label">BEST</span> {{ pad4(best) }}</span>
      </div>

      <div class="egg-board" :class="{ 'is-shaking': shaking }" @animationend="shaking = false">
        <!-- 聖誕節（12/23–12/25）：容器底是一片雪地，科幹落在雪上 -->
        <svg v-if="xmasOn" class="egg-snow" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 14C28 6 52 18 84 12S140 4 172 11S232 20 262 10S330 4 356 12S388 16 400 9V40H0Z" />
        </svg>
        <canvas
          ref="canvas"
          class="egg-canvas"
          data-native-cursor
          @pointermove="onMove"
          @pointerdown="onDown"
          @pointerup="onUp"
        ></canvas>
        <Transition name="fade">
          <div v-if="won" class="egg-msg egg-win">
            <video class="lin" src="/eggs/lin.mp4" poster="/eggs/lin.jpg" autoplay loop muted playsinline></video>
            <strong>Big Boss</strong>
            <span>兩位{{ levels[levels.length - 1].name }}合體了。遊戲結束，你合到最後了。</span>
            <span class="num">{{ score }} 分{{ !cheated && score >= best ? '・新紀錄' : '' }}</span>
            <div class="acts">
              <button class="btn" @click="restart">再玩一次</button>
              <GameBoard game="merge" title="科幹合成" />
            </div>
          </div>
          <div v-else-if="over" class="egg-msg">
            <strong>{{ !cheated && score && score >= best ? '新紀錄' : '滿出來了' }}</strong>
            <span class="final num">{{ score }}<small>分</small></span>
            <span>最遠合成到 {{ levels[topReached].position }} {{ levels[topReached].name }}</span>
            <div class="acts">
              <button class="btn" @click="restart">再玩一次</button>
              <GameBoard game="merge" title="科幹合成" />
            </div>
          </div>
        </Transition>
        <p v-if="!levels.length" class="egg-msg"><span>{{ loading ? '載入中…' : '科幹資料還沒建立' }}</span></p>
      </div>

      <div v-if="levels.length" class="egg-next" @click="onNextTap">
        <span class="label">NEXT</span>
        <span class="next-ball">
          <img v-if="levels[nextLevel].photo" :src="levels[nextLevel].photo" alt="" />
          <span v-else>{{ levels[nextLevel].name.slice(-2) }}</span>
        </span>
        <span class="next-name">{{ levels[nextLevel].position }} {{ levels[nextLevel].name }}</span>
      </div>
      <aside class="egg-ctrl">
        <div class="egg-card how">
          <span class="label">怎麼玩</span>
          <ul>
            <li>移動瞄準，點一下放開</li>
            <li>兩位一樣的碰在一起，合成下一位</li>
            <li v-if="staged">合出{{ levels[LAST_STAGE[0]].name }}以後，最小的四種不會再掉，合成分數加倍</li>
            <li>堆過虛線 3 秒就結束</li>
            <li>每拿 {{ SHAKE_EVERY }} 分可以搖一次容器（S 鍵）</li>
          </ul>
        </div>
        <button v-if="score >= SHAKE_EVERY && !over" type="button" class="btn btn--plain egg-shake" :disabled="shakes <= 0" @click="shake">
          搖晃容器<span class="num">×{{ Math.max(0, shakes) }}</span>
        </button>
        <button type="button" class="btn egg-restart" @click="restart">重新開始</button>
      </aside>
    </div>

    <!-- 合成路線：由小到大，已經合成過的變成實心 -->
    <ol class="egg-chain" aria-label="合成順序">
      <li v-for="(l, i) in levels" :key="i" :class="{ got: i <= topReached }" :title="`${l.position} ${l.name}`">
        <span class="chain-ball" :style="{ '--s': `${14 + i * 3}px` }">
          <img v-if="l.photo" :src="l.photo" alt="" />
        </span>
      </li>
      <li v-if="levels.length" :class="{ got: won }" :title="won ? 'Big Boss' : '？'">
        <span class="chain-ball last" :style="{ '--s': `${14 + levels.length * 3}px` }">
          <img v-if="won" src="/eggs/lin.jpg" alt="" />
          <span v-else>?</span>
        </span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.acts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}
.egg {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  padding: calc(env(safe-area-inset-top) + 16px) var(--gutter) calc(env(safe-area-inset-bottom) + 16px);
  background: var(--bg);
  color: var(--ink);
  animation: egg-in var(--dur-3) var(--ease-out);
}
@keyframes egg-in {
  from {
    clip-path: circle(0 at 50% 30%);
  }
  to {
    clip-path: circle(var(--egg-r, 150%) at 50% 30%);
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
  justify-content: center;
  align-content: center;
  gap: 12px;
  min-height: 0;
  padding-top: 12px;
}
@media (min-width: 900px) {
  /* 跟其他小遊戲一樣：分數在左、容器在中間、下一顆和說明在右 */
  .egg-body {
    grid-template: 1fr auto auto 1fr / 250px auto 250px;
    gap: 14px 32px;
  }
  .egg-score {
    grid-area: 1 / 1 / 5 / 2;
    align-self: center;
  }
  .egg-board {
    grid-area: 1 / 2 / 5 / 3;
  }
  .egg-next {
    grid-area: 2 / 3;
  }
  .egg-ctrl {
    grid-area: 3 / 3;
  }
}
.egg-ctrl {
  display: grid;
  justify-items: start;
  gap: 14px;
}
.how ul {
  margin: 10px 0 0;
  padding-left: 18px;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--ink-2);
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
  font-size: clamp(3.25rem, 6vw, 5.25rem);
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: -0.05em;
}
.best {
  margin-top: 8px;
  font-family: var(--font-mono);
  font-size: 0.875rem;
}
.egg-next {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 6px 12px;
}
.egg-next .label {
  grid-column: 1 / -1;
}
.next-ball {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border: 1px solid var(--ink);
  border-radius: 50%;
  background: var(--surface-2);
  font-size: 0.75rem;
  font-weight: 800;
}
.next-ball img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.next-name {
  font-weight: 700;
}
@media (max-width: 899.98px) {
  .big {
    font-size: 2.75rem;
  }
  .egg-next .label,
  .next-name,
  .how {
    display: none;
  }
}
.egg-board {
  position: relative;
  height: min(calc(100dvh - 260px), 680px);
  aspect-ratio: 400 / 560;
  max-width: calc(100vw - var(--gutter) * 2);
  border: 1px solid var(--line-strong);
  border-top: 0;
  background: linear-gradient(var(--surface-2), var(--surface-2)) bottom / 100% 0 no-repeat;
}
@media (max-width: 899.98px) {
  /* 手機：分數卡在上、容器吃掉剩下的高度，不會撐出去蓋到標題或下面的合成路線 */
  .egg-body {
    align-content: stretch;
    justify-content: stretch;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr) auto;
    justify-items: center;
  }
  .egg-score {
    width: 100%;
    grid-template-columns: auto 1fr;
    align-items: baseline;
    column-gap: 14px;
  }
  .egg-score .label:first-child {
    grid-column: 1 / -1;
  }
  .best {
    justify-self: end;
  }
  .egg-next {
    grid-area: 1 / 2;
    align-self: center;
    grid-template-columns: auto;
  }
  .egg-ctrl {
    grid-area: 3 / 1 / 4 / 3;
  }
  .egg-board {
    grid-area: 2 / 1 / 3 / 3;
    height: 100%;
    max-height: calc((100vw - var(--gutter) * 2) * 1.4);
  }
}
.egg-board.is-shaking {
  animation: egg-shake 0.42s var(--ease-out);
}
@keyframes egg-shake {
  15% { transform: translateX(-7px) rotate(-1deg); }
  35% { transform: translateX(6px) rotate(0.8deg); }
  55% { transform: translateX(-4px) rotate(-0.4deg); }
  75% { transform: translateX(2px); }
}
.egg-shake {
  justify-self: start;
}
.egg-snow {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 7%;
  pointer-events: none;
}
.egg-snow path {
  fill: var(--xmas-snow);
  stroke: var(--xmas-snow-edge);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}
.egg-canvas {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
  /* 左右移動用系統的十字游標（data-native-cursor），移出畫布就換回網站的自訂游標 */
  --native-cursor: crosshair;
  cursor: crosshair;
}
/* 結果：浮在容器上的一塊玻璃，後面堆成什麼樣子還看得到 */
.egg-msg {
  position: absolute;
  left: 50%;
  top: 50%;
  display: grid;
  justify-items: center;
  gap: 4px;
  width: max-content;
  min-width: min(260px, 72vw);
  max-width: min(320px, 84vw);
  margin: 0;
  padding: 20px 24px 22px;
  border: 1px solid var(--glass-border);
  border-radius: 28px;
  background: var(--glass-bg-strong);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: blur(14px) saturate(1.5);
  backdrop-filter: blur(14px) saturate(1.5);
  text-align: center;
  transform: translate(-50%, -50%);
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
.lin {
  width: min(58vw, 240px);
  aspect-ratio: 1;
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 0 0 3px var(--brand);
  animation: lin-in 0.5s var(--ease-out) both;
}
@keyframes lin-in {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
}
.chain-ball.last {
  display: grid;
  place-items: center;
  font-weight: 700;
  color: var(--ink-3);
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
.egg-msg .btn {
  margin-top: 12px;
}
.egg-chain {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}
.egg-chain li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.egg-chain li + li::before {
  content: '';
  width: 8px;
  height: 1px;
  background: var(--line-strong);
}
.chain-ball {
  display: block;
  width: var(--s);
  height: var(--s);
  overflow: hidden;
  border: 1px solid var(--ink-3);
  border-radius: 50%;
  opacity: 0.35;
  filter: grayscale(1);
  transition: opacity var(--dur-2) var(--ease-out), filter var(--dur-2), transform var(--dur-2) var(--ease-spring);
}
.chain-ball img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.got .chain-ball {
  opacity: 1;
  filter: none;
  border-color: var(--ink);
  transform: scale(1.08);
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
  .egg {
    animation: none;
  }
}
</style>
