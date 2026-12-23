<script setup>
// GIFTS.EXE：聖誕版（12/23–12/25）的消方塊彩蛋，點 logo 上的聖誕帽打開（App.vue）。設計稿「資訊科網站 UI」的 GIFTS.EXE 畫板。
// 玩法：8×8 格子，下面一次給三個禮物（方塊），把禮物拖到格子上放下（也可以先點禮物再點格子）；排滿一行或一列就「包好送出」消掉。
// 一次消好幾排或連續消，分數翻倍；三個都放不下就結束。每天的禮物順序都一樣（用台灣時間的日期當種子），大家比同一題。
// 最高分記在這台裝置（localStorage egg-gifts-best，只記當天的）。Esc 關閉；鍵盤 1／2／3 選禮物。
// 拖曳：手指／滑鼠按住禮物拖動，禮物浮在手指上方一點（不會被手指擋住），格子上預覽放下的位置，放開就放下。
// 不算進彩蛋收集（只有聖誕節三天玩得到，算進去的話平常永遠集不滿）。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { buzz } from '@/utils/haptics'
import { createConfetti } from '@/utils/confetti'
import { xmasDayKey } from '@/constants/xmas'

const emit = defineEmits(['close'])

const SHAPES = [
  [[0, 0]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [1, 1]],
  [[1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]]
]
const BEST_KEY = 'egg-gifts-best'
const day = xmasDayKey()
const dayText = `${Math.floor(day / 100) % 100}/${day % 100}`

let seed = day
const rnd = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}
const deal = () => [0, 1, 2].map(() => ({ s: SHAPES[Math.floor(rnd() * SHAPES.length)], c: Math.floor(rnd() * 6) }))

const readBest = () => {
  try {
    const v = JSON.parse(localStorage.getItem(BEST_KEY) || 'null')
    return v && v.day === day ? v.best : 0
  } catch {
    return 0
  }
}

const grid = ref(Array(64).fill(-1))
const tray = ref([])
const sel = ref(0)
const hov = ref(null)
const score = ref(0)
const best = ref(readBest())
const gifts = ref(0)
const combo = ref(0)
const over = ref(false)
const clearing = ref(new Set())
const fx = ref('') // '' | line | combo | nope
const fxKey = ref(0)
const pop = ref(null)
const landed = ref(new Set()) // 剛放下的那幾格：壓一下再彈回來
const paper = ref(null)
const gridEl = ref(null)
let confetti = null
let timers = []

function reset() {
  seed = day
  grid.value = Array(64).fill(-1)
  tray.value = deal()
  sel.value = 0
  score.value = 0
  gifts.value = 0
  combo.value = 0
  over.value = false
  clearing.value = new Set()
  landed.value = new Set()
}
reset()

const fit = (g, s, a) => {
  const ax = a % 8
  const ay = Math.floor(a / 8)
  return s.every(([x, y]) => ax + x < 8 && ay + y < 8 && g[(ay + y) * 8 + ax + x] < 0)
}
// 點的那格當作禮物的中心，超出邊界就往內推
const anchor = (s, i) => {
  const w = Math.max(...s.map((p) => p[0]))
  const h = Math.max(...s.map((p) => p[1]))
  const x = Math.max(0, Math.min(7 - w, (i % 8) - Math.floor(w / 2)))
  const y = Math.max(0, Math.min(7 - h, Math.floor(i / 8) - Math.floor(h / 2)))
  return y * 8 + x
}
const canFit = (g, p) => !!p && [...Array(64).keys()].some((a) => fit(g, p.s, a))
const anyFit = (g, t) => t.some((p) => canFit(g, p))

function later(fn, ms) {
  timers.push(setTimeout(fn, ms))
}

const from = ref(0) // 從哪一格開始消（近的先消）
// 包好送出：每一格依照離剛放下的地方多遠，一格一格噴出包裝紙
function celebrate(g, full, a, lines) {
  const box = gridEl.value?.getBoundingClientRect()
  const host = paper.value?.getBoundingClientRect()
  if (!box || !host) return
  confetti ??= createConfetti(paper.value)
  const cs = getComputedStyle(document.documentElement)
  const cell = box.width / 8
  full.forEach((q) => {
    const c = g[q] + 1
    const colors = [cs.getPropertyValue(`--gift-${c}`).trim(), cs.getPropertyValue(`--gift-${c}-r`).trim()]
    later(
      () => confetti.burst(box.left - host.left + ((q % 8) + 0.5) * cell, box.top - host.top + (Math.floor(q / 8) + 0.5) * cell, colors, { n: lines > 1 ? 9 : 6, size: cell * 0.24, power: cell * 7 }),
      distance(q, a) * 26 + 90
    )
  })
}
const distance = (q, a) => Math.hypot((q % 8) - (a % 8), Math.floor(q / 8) - Math.floor(a / 8))

function place(i) {
  if (over.value || sel.value == null || !tray.value[sel.value]) return
  const p = tray.value[sel.value]
  const a = anchor(p.s, i)
  if (!fit(grid.value, p.s, a)) {
    fx.value = 'nope'
    fxKey.value++
    return
  }
  const g = grid.value.slice()
  p.s.forEach(([x, y]) => (g[(Math.floor(a / 8) + y) * 8 + (a % 8) + x] = p.c))
  const full = new Set()
  let lines = 0
  for (let r = 0; r < 8; r++) {
    if ([...Array(8).keys()].every((c) => g[r * 8 + c] >= 0)) {
      lines++
      for (let c = 0; c < 8; c++) full.add(r * 8 + c)
    }
  }
  for (let c = 0; c < 8; c++) {
    if ([...Array(8).keys()].every((r) => g[r * 8 + c] >= 0)) {
      lines++
      for (let r = 0; r < 8; r++) full.add(r * 8 + c)
    }
  }
  combo.value = lines ? combo.value + 1 : 0
  const gain = p.s.length + lines * 10 * Math.max(1, combo.value)
  let t = tray.value.slice()
  t[sel.value] = null
  if (t.every((x) => !x)) t = deal()
  tray.value = t
  const next = t.findIndex((x) => x)
  sel.value = next < 0 ? null : next
  grid.value = g
  clearing.value = full
  from.value = a
  landed.value = new Set(p.s.map(([x, y]) => (Math.floor(a / 8) + y) * 8 + (a % 8) + x))
  if (lines) celebrate(g, full, a, lines)
  score.value += gain
  gifts.value += lines
  if (score.value > best.value) {
    best.value = score.value
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify({ day, best: best.value }))
    } catch {}
  }
  fx.value = lines >= 2 || combo.value >= 2 ? 'combo' : lines ? 'line' : ''
  buzz(fx.value === 'combo' ? 'big' : lines ? 'good' : 'tap')
  fxKey.value++
  pop.value = { t: `+${gain}`, i: a, k: fxKey.value }
  later(() => {
    const g2 = grid.value.slice()
    clearing.value.forEach((q) => (g2[q] = -1))
    grid.value = g2
    clearing.value = new Set()
    over.value = !anyFit(g2, tray.value)
    if (over.value) buzz('bad')
  }, lines ? 520 : 0)
  const k = fxKey.value
  later(() => {
    if (fxKey.value !== k) return
    pop.value = null
    fx.value = ''
  }, 900)
}

const fxText = computed(() =>
  fx.value === 'combo' ? (combo.value >= 2 ? `Merry Combo ×${combo.value}!` : '一次包好好幾份！') : '包好一份禮物！'
)

// 滑鼠移到格子上：預覽放下去的位置（放得下是禮物的顏色，放不下是紅框）
const ghost = computed(() => {
  const p = sel.value != null ? tray.value[sel.value] : null
  const set = new Set()
  if (!p || hov.value == null || over.value) return { set, ok: false, c: 0, lines: new Set() }
  const a = anchor(p.s, hov.value)
  p.s.forEach(([x, y]) => {
    const X = (a % 8) + x
    const Y = Math.floor(a / 8) + y
    if (X < 8 && Y < 8) set.add(Y * 8 + X)
  })
  const ok = fit(grid.value, p.s, a)
  // 放下去會排滿哪幾排：先亮起來，看得到這一步能送出幾份
  const lines = new Set()
  if (ok) {
    const has = (q) => grid.value[q] >= 0 || set.has(q)
    const eight = [...Array(8).keys()]
    for (const r of eight) if (eight.every((c) => has(r * 8 + c))) eight.forEach((c) => lines.add(r * 8 + c))
    for (const c of eight) if (eight.every((r) => has(r * 8 + c))) eight.forEach((r) => lines.add(r * 8 + c))
  }
  return { set, ok, c: p.c, lines }
})

const giftVars = (c) => ({ '--b': `var(--gift-${c + 1})`, '--r': `var(--gift-${c + 1}-r)` })

const cells = computed(() =>
  grid.value.map((v, i) => {
    if (v >= 0) return { cls: ['gift', { clearing: clearing.value.has(i), landed: landed.value.has(i) && !clearing.value.has(i), glow: ghost.value.lines.has(i) }], style: { ...giftVars(v), '--wait': `${Math.round(distance(i, from.value) * 26)}ms` } }
    if (ghost.value.set.has(i)) return { cls: ghost.value.ok ? ['ghost', { glow: ghost.value.lines.has(i) }] : 'ghost bad', style: giftVars(ghost.value.c) }
    return { cls: '', style: null }
  })
)

const trayView = computed(() =>
  tray.value.map((t) => {
    if (!t) return null
    const w = Math.max(...t.s.map((q) => q[0])) + 1
    const h = Math.max(...t.s.map((q) => q[1])) + 1
    return { w, h, cells: t.s, style: giftVars(t.c), fits: canFit(grid.value, t) }
  })
)

const popStyle = computed(() => (pop.value ? { '--x': pop.value.i % 8, '--y': Math.floor(pop.value.i / 8) } : null))

// ---------- 拖曳 ----------
const drag = ref(null) // { k, x, y, cell, lift }
let downAt = null
let tilt = 0
let settle = 0
function cellAt(x, y) {
  const el = document.elementFromPoint(x, y)?.closest?.('[data-i]')
  return el ? Number(el.dataset.i) : null
}
function onDown(e, k) {
  if (over.value || !tray.value[k]) return
  sel.value = k
  const first = document.querySelector('.grid .cell')
  downAt = { k, x: e.clientX, y: e.clientY, cell: first ? first.getBoundingClientRect().width : 40, lift: e.pointerType === 'mouse' ? 0 : 56 }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
}
function onMove(e) {
  if (!downAt) return
  if (!drag.value && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6) return
  e.preventDefault()
  // 拖得越快、禮物往後歪得越多，停下來會擺正
  const vx = drag.value ? e.clientX - drag.value.x : 0
  tilt = tilt * 0.8 + Math.max(-14, Math.min(14, vx * 1.6)) * 0.2
  drag.value = { ...downAt, x: e.clientX, y: e.clientY - downAt.lift, tilt }
  clearTimeout(settle)
  settle = setTimeout(() => {
    tilt = 0
    if (drag.value) drag.value = { ...drag.value, tilt: 0 }
  }, 70)
  hov.value = cellAt(e.clientX, e.clientY - downAt.lift)
}
function stopDrag() {
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onCancel)
  downAt = null
  drag.value = null
}
function onUp() {
  const d = drag.value
  const target = d ? hov.value : null
  stopDrag()
  if (target != null) place(target)
  if (d) hov.value = null
}
function onCancel() {
  stopDrag()
  hov.value = null
}
const dragView = computed(() => {
  const d = drag.value
  const t = d && tray.value[d.k]
  if (!t) return null
  const w = Math.max(...t.s.map((q) => q[0])) + 1
  const h = Math.max(...t.s.map((q) => q[1])) + 1
  return { cells: t.s, style: { ...giftVars(t.c), '--m': `${d.cell}px`, '--w': w, '--h': h, left: `${d.x}px`, top: `${d.y}px`, '--tilt': `${(d.tilt || 0).toFixed(1)}deg` } }
})

function onKey(e) {
  if (e.key === 'Escape') emit('close')
  else if (['1', '2', '3'].includes(e.key) && tray.value[Number(e.key) - 1]) sel.value = Number(e.key) - 1
}
let prevOverflow = ''
onMounted(() => {
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.documentElement.style.overflow = prevOverflow
  window.removeEventListener('keydown', onKey)
  stopDrag()
  timers.forEach(clearTimeout)
  clearTimeout(settle)
  confetti?.stop()
})
</script>

<template>
  <div class="egg" role="dialog" aria-modal="true" aria-label="GIFTS.EXE 包禮物">
    <header class="egg-top">
      <span class="egg-tag">TCIVS / CSE <b>—</b> GIFTS.EXE <span class="today">・{{ dayText }} 今日題目</span></span>
      <button class="egg-close glass" aria-label="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
    </header>

    <div class="egg-body">
      <section class="score glass">
        <div class="score-main">
          <span class="label">SCORE</span>
          <strong :key="score" class="big num">{{ score }}</strong>
        </div>
        <div class="score-sub">
          <span class="label">BEST <b class="num">{{ best }}</b></span>
          <span class="label">GIFTS <b class="num red">{{ gifts }}</b></span>
        </div>
      </section>

      <div class="board-col">
        <div :key="fx === 'nope' ? fxKey : 'b'" class="board" :class="{ shake: fx === 'nope' }" @pointerleave="hov = null">
          <div ref="gridEl" class="grid" role="grid" aria-label="8 乘 8 的格子，選好禮物後點格子放下">
            <button
              v-for="(c, i) in cells"
              :key="i"
              type="button"
              class="cell"
              :class="c.cls"
              :style="c.style"
              :data-i="i"
              :aria-label="`第 ${Math.floor(i / 8) + 1} 列第 ${(i % 8) + 1} 格`"
              @pointerenter="hov = i"
              @click="place(i)"
            ></button>
            <span v-if="pop" :key="pop.k" class="pop num" :style="popStyle">{{ pop.t }}</span>
            <div v-if="fx === 'line' || fx === 'combo'" :key="fxKey" class="fx">{{ fxText }}</div>
          </div>
          <div v-if="over" class="over">
            <div class="over-card glass">
              <span class="label">放不下了</span>
              <b>你今天幫聖誕老人<br />包了 <span class="num red">{{ gifts }}</span> 份禮物</b>
              <button type="button" class="btn again" @click="reset">再玩一次</button>
            </div>
          </div>
        </div>
        <p class="tip">把下面的禮物拖到格子上</p>
        <div class="tray glass" role="radiogroup" aria-label="這一輪的三個禮物">
          <template v-for="(t, k) in trayView" :key="k">
            <span v-if="!t" class="slot"></span>
            <button
              v-else
              type="button"
              role="radio"
              class="slot piece"
              :class="{ on: k === sel, dim: !t.fits, lifted: drag && drag.k === k }"
              :aria-checked="k === sel ? 'true' : 'false'"
              aria-label="選這個禮物"
              @click="sel = k"
              @pointerdown="onDown($event, k)"
            >
              <span class="mini" :style="{ ...t.style, '--w': t.w, '--h': t.h }">
                <i v-for="(q, j) in t.cells" :key="j" class="gift" :style="{ '--x': q[0], '--y': q[1] }"></i>
              </span>
            </button>
          </template>
        </div>
      </div>

      <canvas ref="paper" class="paper" aria-hidden="true"></canvas>
      <div v-if="dragView" class="drag-ghost" :style="dragView.style" aria-hidden="true">
        <i v-for="(q, j) in dragView.cells" :key="j" class="gift" :style="{ '--x': q[0], '--y': q[1] }"></i>
      </div>
      <section class="how glass">
        <h2>怎麼玩</h2>
        <ul>
          <li>把下面的禮物拖到格子上放下</li>
          <li>排滿一行或一列就包好送出</li>
          <li>一次送出好幾份，分數會翻倍</li>
          <li>三個禮物都放不下就結束</li>
        </ul>
        <p>每天的禮物順序都一樣，大家比的是同一題。<br />12/23–12/25 限定。</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.egg {
  /* 格子大小跟著畫面寬度算（手機）；電腦版三欄時扣掉左右兩欄，並且不超過畫面高度，任何尺寸都不會撐出去 */
  --cell: max(26px, min(64px, calc((100vw - 2 * var(--gutter) - 24px - 28px - 16px) / 8)));
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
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
  gap: 12px;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding-bottom: 14px;
}
.egg-tag {
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.12em;
  color: var(--ink-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.egg-tag b {
  color: var(--ink);
}
.egg-tag .today {
  color: var(--brand);
}
.egg-close {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 10px;
  height: 44px;
  padding: 0 18px;
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: 0.9375rem;
  color: var(--ink);
}
.egg-close .key {
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: var(--ink-2);
}
.label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.2em;
  color: var(--ink-3);
}
.label b {
  color: var(--ink);
}
.red {
  color: var(--xmas-red) !important;
}

.egg-body {
  --cell: max(30px, min(64px, calc((100vw - 2 * var(--gutter) - 440px - 72px - 52px - 16px) / 8), calc((100dvh - 320px) / 8)));
  /* 高度：上方標題 + 格子外框 + 下方三個禮物（130px），整個遊戲在一個畫面內不用捲 */
  display: grid;
  grid-template-columns: minmax(220px, 270px) auto minmax(220px, 280px);
  gap: 36px;
  justify-content: center;
  align-items: start;
  width: 100%;
  max-width: 1180px;
  margin: 26px auto 0;
}
.glass {
  border-radius: 28px;
}
.score {
  padding: 22px 24px;
}
.score-main {
  display: grid;
}
.big {
  margin-top: 4px;
  font-size: 5rem;
  line-height: 1;
  letter-spacing: -0.04em;
}
.score-sub {
  display: flex;
  gap: 16px;
  margin-top: 8px;
}

.board-col {
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-items: center;
}
.board {
  position: relative;
  padding: 12px;
  border-radius: 28px;
  background: var(--glass-bg-strong);
  box-shadow: var(--glass-shadow);
}
.board.shake {
  animation: g-no 300ms ease;
}
.grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(8, var(--cell));
  gap: 4px;
}
.cell {
  width: var(--cell);
  height: var(--cell);
  padding: 0;
  border: 0;
  border-radius: calc(var(--cell) * 0.28);
  /* 沒放東西的格子是凹下去的玻璃 */
  background: var(--well);
  box-shadow: var(--well-edge);
  cursor: pointer;
}
/* 一個禮物：盒子顏色＋十字緞帶 */
.gift {
  --lite: color-mix(in srgb, var(--b), #fff 22%);
  --deep: color-mix(in srgb, var(--b), #000 26%);
  --r-deep: color-mix(in srgb, var(--r), #000 20%);
  position: relative;
  /* 最上面一層是玻璃的反光；下面由上到下：蓋子下緣的影子、直的緞帶、蓋子（亮一點）、橫的緞帶、盒身（往下變深） */
  background:
    linear-gradient(128deg, rgb(255 255 255 / 0.62), rgb(255 255 255 / 0.12) 26%, transparent 38%),
    radial-gradient(90% 60% at 72% 108%, rgb(255 255 255 / 0.42), transparent 70%),
    linear-gradient(180deg, transparent 33%, rgb(0 0 0 / 0.24) 34%, transparent 44%),
    linear-gradient(90deg, transparent 41%, var(--r-deep) 41% 43%, var(--r) 43% 55%, var(--r-deep) 57% 59%, transparent 59%),
    linear-gradient(180deg, var(--lite) 0 33%, transparent 34%),
    linear-gradient(180deg, transparent 60%, var(--r) 60% 72%, var(--r-deep) 72% 74%, transparent 74%),
    linear-gradient(170deg, var(--b) 40%, var(--deep));
  box-shadow: inset 0 1.5px 0.5px rgb(255 255 255 / 0.75), inset 0 -1.5px 1px rgb(255 255 255 / 0.35), inset 0 0 0 0.75px rgb(0 0 0 / 0.1), 0 calc(var(--u, var(--cell)) * 0.07) calc(var(--u, var(--cell)) * 0.1) rgb(20 14 10 / 0.26);
}
/* 蝴蝶結：左右兩個圈、中間一個結 */
.gift::before,
.gift::after {
  content: '';
  position: absolute;
  top: 3%;
  width: 27%;
  height: 25%;
  border: calc(var(--u, var(--cell)) * 0.06) solid var(--r);
  border-radius: 60% 60% 30% 60%;
  box-shadow: 0 1px 1px rgb(0 0 0 / 0.2);
}
.gift::before {
  right: 49%;
  transform: rotate(8deg);
}
.gift::after {
  left: 49%;
  border-radius: 60% 60% 60% 30%;
  transform: rotate(-8deg);
}
.cell.landed {
  animation: g-land 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
}
.cell.clearing {
  z-index: 1;
  animation: g-clr 420ms ease var(--wait, 0ms) both;
}
/* 放下去就會送出的那一排：整排亮一圈 */
.cell.glow {
  outline: 2px solid var(--xmas-gold);
  outline-offset: 0;
}
.paper {
  position: fixed;
  inset: 0;
  z-index: 1150;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.big {
  animation: g-score 260ms var(--ease-out);
}
@keyframes g-score {
  from {
    transform: translateY(-6px);
  }
}
@keyframes g-land {
  0% {
    transform: translateY(-16%) scale(1.12);
  }
  45% {
    transform: translateY(4%) scale(1.06, 0.88);
  }
}
.cell.ghost {
  background: color-mix(in srgb, var(--b) 33%, transparent);
  box-shadow: inset 0 0 0 2px var(--b);
}
.cell.ghost.bad {
  background: color-mix(in srgb, var(--xmas-red) 12%, transparent);
  box-shadow: inset 0 0 0 2px var(--xmas-red);
}
.pop {
  position: absolute;
  left: calc(var(--x) * (var(--cell) + 4px) + var(--cell) / 2);
  top: calc(var(--y) * (var(--cell) + 4px));
  font-size: calc(var(--cell) * 0.5);
  font-weight: 700;
  color: var(--brand);
  white-space: nowrap;
  pointer-events: none;
  animation: g-pop 900ms ease both;
}
.fx {
  position: absolute;
  left: 50%;
  top: 50%;
  padding: 9px 18px;
  border-radius: 999px;
  background: var(--glass-bg-strong);
  color: var(--ink);
  -webkit-backdrop-filter: blur(12px) saturate(170%);
  backdrop-filter: blur(12px) saturate(170%);
  font-size: clamp(1rem, calc(var(--cell) * 0.36), 1.375rem);
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: var(--glass-shadow);
  animation: g-fx 900ms cubic-bezier(0.34, 1.4, 0.5, 1) both;
}
.over {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 28px;
  background: color-mix(in srgb, var(--bg) 72%, transparent);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
}
.over-card {
  display: grid;
  justify-items: center;
  padding: 22px 26px;
  border-radius: 26px;
  text-align: center;
  background: var(--glass-bg-strong);
}
.over-card b {
  margin-top: 6px;
  font-size: clamp(1.125rem, 3vw, 2rem);
  line-height: 1.35;
}
.again {
  margin-top: 14px;
}
.tip {
  display: none;
  margin: -6px 0 0;
  font-size: 0.75rem;
  color: var(--ink-3);
}

.tray {
  display: flex;
  gap: 6px;
  align-self: stretch;
  height: 130px;
  padding: 6px;
}
.tray.glass {
  border-radius: 46px;
}
.slot {
  flex: 1;
  height: 100%;
}
.piece {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 39px;
  background: transparent;
  cursor: pointer;
  transition: transform 260ms cubic-bezier(0.34, 1.4, 0.5, 1), background 200ms;
}
.piece.on {
  background: var(--bead);
  box-shadow: var(--bead-edge), 0 0 0 1.5px rgb(var(--brand-rgb) / 0.45);
}
.piece {
  touch-action: none;
}
.piece.dim {
  opacity: 0.3;
}
.piece.lifted .mini {
  opacity: 0.25;
}
/* 拖著走的禮物：跟格子一樣大，中心對著手指（觸控時浮在手指上方） */
.drag-ghost {
  position: fixed;
  z-index: 1200;
  width: calc(var(--w) * var(--m) + (var(--w) - 1) * 4px);
  height: calc(var(--h) * var(--m) + (var(--h) - 1) * 4px);
  transform: translate(-50%, -50%) scale(1.06) rotate(var(--tilt, 0deg));
  transition: transform 160ms var(--ease-out);
  pointer-events: none;
  filter: drop-shadow(0 10px 18px rgb(0 0 0 / 0.22));
}
.drag-ghost .gift {
  --u: var(--m);
  position: absolute;
  left: calc(var(--x) * (var(--m) + 4px));
  top: calc(var(--y) * (var(--m) + 4px));
  width: var(--m);
  height: var(--m);
  border-radius: calc(var(--m) * 0.28);
}
.mini {
  --m: min(22px, calc(76px / max(var(--w), var(--h))));
  position: relative;
  width: calc(var(--w) * var(--m) + (var(--w) - 1) * 3px);
  height: calc(var(--h) * var(--m) + (var(--h) - 1) * 3px);
}
.mini .gift {
  --u: var(--m);
  position: absolute;
  left: calc(var(--x) * (var(--m) + 3px));
  top: calc(var(--y) * (var(--m) + 3px));
  width: var(--m);
  height: var(--m);
  border-radius: calc(var(--m) * 0.28);
}

.how {
  padding: 20px 22px;
}
.how h2 {
  margin: 0;
  font-size: 1.0625rem;
}
.how ul {
  margin: 12px 0 0;
  padding-left: 18px;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--ink-2);
}
.how p {
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  font-size: 0.75rem;
  line-height: 1.6;
  color: var(--ink-2);
}

@keyframes g-clr {
  0% {
    transform: scale(1);
  }
  35% {
    transform: translateY(-14%) scale(1.14) rotate(4deg);
    filter: brightness(1.25);
  }
  100% {
    transform: translateY(-46%) scale(0.3) rotate(-16deg);
    opacity: 0;
  }
}
@keyframes g-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, -60%);
  }
  20% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -160%);
  }
}
@keyframes g-fx {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.6);
  }
  25% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.08);
  }
  70% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.96);
  }
}
@keyframes g-no {
  25% {
    transform: translateX(-6px);
  }
  75% {
    transform: translateX(6px);
  }
}

/* 手機和窄螢幕：分數一行、格子置中、三個禮物放在最下面；怎麼玩收起來（格子下面一行提示） */
@media (max-width: 1023.98px) {
  .egg-body {
    --cell: max(28px, min(64px, calc((100vw - 2 * var(--gutter) - 24px - 28px - 16px) / 8), calc((100dvh - 390px) / 8)));
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    margin-top: 16px;
  }
  .score {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding: 0;
    border: 0;
    background: none;
    box-shadow: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  .score::before,
  .score::after {
    display: none;
  }
  .big {
    font-size: 3rem;
  }
  .score-sub {
    flex-direction: column;
    gap: 0;
    padding-bottom: 4px;
    text-align: right;
  }
  .tip {
    display: block;
  }
  .tray {
    height: 118px;
  }
  .how {
    display: none;
  }
  .egg-tag .today {
    display: none;
  }
}
:root[data-theme='dark'] .cell:not(.gift, .ghost) {
  box-shadow: inset 0 2px 5px rgb(0 0 0 / 0.45), inset 0 -1px 0 rgb(255 255 255 / 0.05);
}
@media (prefers-reduced-motion: reduce) {
  .egg,
  .board.shake,
  .cell.clearing,
  .cell.landed,
  .big,
  .pop,
  .fx {
    animation-duration: 1ms;
  }
}
</style>
