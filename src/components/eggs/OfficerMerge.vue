<script setup>
// 彩蛋：在科學會頁的團體照上一直左右滑（8 秒內換 6 次，見 CouncilView.vue），開出「科幹合成」。
// 玩法像合成大西瓜：從上面丟下科幹，兩顆一樣的碰在一起就合成下一位、變大一號；堆過虛線就結束。
// 合成順序是本屆科幹倒過來排（order 越後面越小顆），最大顆是排第一位的（總幹／會長）。
// 物理是自己寫的簡單版本（重力、圓和圓碰撞），不用另外裝套件。
// 兩顆最大的（排第一位的科幹）合在一起 → 變成林居利（循環影片 public/eggs/lin.mp4），遊戲正式結束，解鎖第 12 個彩蛋 lin。
// 2026-12-20 調簡單：球小一點（最大顆從寬度約 1/4 縮成約 1/5）、只掉前 4 種、過線 3 秒才結束。
// 隱藏作弊（不寫在畫面、CHANGELOG）：一局內 2 秒連點右邊「NEXT」那顆 5 下，手上這顆變成最大顆（總幹）；作弊的那局不記最高分。
// 2026-12-16 修：堆滿了還能一直玩（球被擠到棋盤外面、一直抖，速度判斷永遠不成立）→ 不看速度，頂端過虛線 1.2 秒就結束，超出棋盤立刻結束。
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { unlock } from '@/eggs'
import { buzz } from '@/utils/haptics'
import { xmasOn } from '@/constants/xmas'

const props = defineProps({
  officers: { type: Array, default: () => [] },
  term: { type: String, default: '' },
  previewWin: { type: Boolean, default: false } // 預覽用：直接顯示合出林居利的畫面
})
const emit = defineEmits(['close'])

const W = 400 // 棋盤寬度（邏輯單位），畫的時候再依實際大小縮放
const H = 560
// 地板：聖誕節（12/23–12/25）容器底有一層雪（.egg-snow，高 7%），科幹停在雪面上，不會沉進雪裡
const SNOW = 28
const floorY = () => (xmasOn.value ? H - SNOW : H)
const DANGER = 96 // 虛線的高度：球的頂端停在這條線上面超過 3 秒就結束
const SHAKE_EVERY = 200 // 每拿 200 分可以搖一次容器（最多存 3 次）
const MAX_LEVELS = 11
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

function randomDrop() {
  return Math.floor(Math.random() * dropLevels.value)
}

function reset() {
  balls = []
  pops = []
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
  const r = levels.value[current].r
  balls.push({ id: id++, x: clamp(aimX, r, W - r), y: DANGER - r - 6, vx: 0, vy: 0, level: current, r, born: now, scale: 1 })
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
        if (b.vy > 0) b.vy *= -0.15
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

function merge(a, b) {
  a.dead = true
  b.dead = true
  const lv = a.level
  const x = (a.x + b.x) / 2
  const y = (a.y + b.y) / 2
  const top = levels.value.length - 1
  score.value += levels.value[lv].points
  pops.push({ x, y, r: levels.value[Math.min(lv + 1, top)].r, t: performance.now() })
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
  balls.push({ id: id++, x, y, vx: (a.vx + b.vx) / 2, vy: Math.min(a.vy, b.vy) * 0.5, level: lv + 1, r, born: performance.now(), scale: 0.6 })
  topReached.value = Math.max(topReached.value, lv + 1)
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

function drawBall(ctx, x, y, level, s = 1, alpha = 1) {
  const l = levels.value[level]
  const r = l.r * s
  ctx.save()
  ctx.globalAlpha = alpha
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
  if (!over.value && levels.value.length) {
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

  for (const b of balls) {
    if (b.scale < 1) b.scale = reduced ? 1 : Math.min(1, b.scale + 0.06)
    drawBall(ctx, b.x, b.y, b.level, easeBack(b.scale))
  }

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
const easeBack = (t) => (t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2))

function loop(now) {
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
onBeforeUnmount(() => {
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
      <button class="egg-close" aria-label="關閉" data-cursor="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
    </header>

    <div class="egg-body">
      <aside class="egg-side">
        <div class="egg-score">
          <span class="label">SCORE</span>
          <strong class="big num">{{ pad4(score) }}</strong>
          <span class="best num"><span class="label">BEST</span> {{ pad4(best) }}</span>
        </div>
        <div v-if="levels.length" class="egg-next" @click="onNextTap">
          <span class="label">NEXT</span>
          <span class="next-ball">
            <img v-if="levels[nextLevel].photo" :src="levels[nextLevel].photo" alt="" />
            <span v-else>{{ levels[nextLevel].name.slice(-2) }}</span>
          </span>
          <span class="next-name">{{ levels[nextLevel].position }} {{ levels[nextLevel].name }}</span>
        </div>
        <p class="egg-help">移動瞄準、點一下放開。兩位一樣的科幹碰在一起，會合成下一位、變大一號。每拿 {{ SHAKE_EVERY }} 分可以搖一次容器（S 鍵）。</p>
        <button type="button" class="egg-restart" @click="restart">重新開始</button>
        <button v-if="score >= SHAKE_EVERY && !over" type="button" class="egg-shake" :disabled="shakes <= 0" @click="shake">
          搖晃容器<span class="num">×{{ Math.max(0, shakes) }}</span>
        </button>
      </aside>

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
            <strong>林居利</strong>
            <span>兩位{{ levels[levels.length - 1].name }}合體了。遊戲結束，你合到最後了。</span>
            <span class="num">{{ score }} 分{{ !cheated && score >= best ? '・新紀錄' : '' }}</span>
            <button class="btn" @click="restart">再玩一次</button>
          </div>
          <div v-else-if="over" class="egg-msg">
            <strong>滿出來了</strong>
            <span class="num">{{ score }} 分{{ !cheated && score && score >= best ? '・新紀錄' : '' }}</span>
            <span>最遠合成到 {{ levels[topReached].position }} {{ levels[topReached].name }}</span>
            <button class="btn" @click="restart">再玩一次</button>
          </div>
        </Transition>
        <p v-if="!levels.length" class="egg-msg"><span>科幹資料還沒建立</span></p>
      </div>
    </div>

    <!-- 合成路線：由小到大，已經合成過的變成實心 -->
    <ol class="egg-chain" aria-label="合成順序">
      <li v-for="(l, i) in levels" :key="i" :class="{ got: i <= topReached }" :title="`${l.position} ${l.name}`">
        <span class="chain-ball" :style="{ '--i': i }">
          <img v-if="l.photo" :src="l.photo" alt="" />
        </span>
      </li>
      <li v-if="levels.length" :class="{ got: won }" :title="won ? '林居利' : '？'">
        <span class="chain-ball last" :style="{ '--i': levels.length }">
          <img v-if="won" src="/eggs/lin.jpg" alt="" />
          <span v-else>?</span>
        </span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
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
    clip-path: circle(150% at 50% 30%);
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
  gap: 12px;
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
  gap: 18px;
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
.egg-next {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 4px 12px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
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
.egg-help {
  font-size: 0.8125rem;
  color: var(--ink-3);
  line-height: 1.6;
}
@media (max-width: 899.98px) {
  .egg-side {
    grid-template-columns: 1fr auto;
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
  .egg-next {
    padding-top: 0;
    border: 0;
  }
  .egg-next .label,
  .next-name,
  .egg-help {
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
  /* 像一個開口朝上的玻璃罐：底部圓角、淡淡的底色，跟分數卡同一套 */
  border-radius: 0 0 22px 22px;
  overflow: hidden;
  background: linear-gradient(var(--surface-2), var(--surface-2)) bottom / 100% 0 no-repeat;
  background-color: color-mix(in srgb, var(--surface) 55%, transparent);
}
@media (max-width: 899.98px) {
  /* 手機：分數卡在上、容器吃掉剩下的高度，不會撐出去蓋到標題或下面的合成路線 */
  .egg-body {
    align-content: stretch;
    grid-template-rows: auto minmax(0, 1fr);
    justify-items: center;
  }
  .egg-side {
    width: 100%;
  }
  .egg-board {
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
  display: inline-flex;
  align-items: center;
  gap: 8px;
  justify-self: start;
  height: 36px;
  padding: 0 14px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
  background: var(--bg);
  color: var(--ink);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.16s var(--ease-out), opacity var(--dur-1);
}
.egg-shake:active {
  transform: scale(0.97);
}
.egg-shake:disabled {
  opacity: 0.4;
  cursor: default;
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
.egg-msg {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  margin: 0;
  padding: 20px;
  background: color-mix(in srgb, var(--bg) 82%, transparent);
  text-align: center;
}
.egg-win {
  background: color-mix(in srgb, var(--bg) 90%, transparent);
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
@media (max-width: 899.98px) {
  .egg-chain {
    flex-wrap: nowrap;
    justify-content: safe center;
    gap: 3px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .egg-chain li {
    gap: 3px;
  }
  .egg-chain li + li::before {
    width: 2px;
  }
  .egg-chain .chain-ball {
    --s: calc(min(11px, 2.2vw) + var(--i) * min(1.8px, 0.36vw)); /* 窄手機跟著縮，一行排得下 */
  }
}
.chain-ball {
  /* 一位比一位大；手機上縮小一點、拿掉連接線，整條排成一行不換行 */
  --s: calc(14px + var(--i) * 3px);
  display: block;
  flex: none;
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
