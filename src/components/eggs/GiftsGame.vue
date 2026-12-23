<script setup>
// GIFTS.EXE：聖誕版（12/23–12/25）的消方塊彩蛋，點 logo 上的聖誕帽打開（App.vue）。設計稿「資訊科網站 UI」的 GIFTS.EXE 畫板。
// 玩法：8×8 格子，下面一次給三個禮物（方塊），把禮物拖到格子上放下（也可以先點禮物再點格子）；排滿一行或一列就「包好送出」消掉。
// 一次送好幾份、送完馬上再送，分數翻倍；三個都放不下就結束。每天的禮物順序都一樣（用台灣時間的日期當種子），大家比同一題。
// 規則和計分在 src/utils/giftsLogic.js。最高分和玩到一半的盤面記在這台裝置（localStorage egg-gifts-best、egg-gifts-save，只記當天的）。
// Esc 關閉；鍵盤 1／2／3 選禮物、方向鍵移動、Enter 放下。
// 拖曳：禮物浮在手指上面（不會被手指擋住），靠近放得下的位置會自己吸過去；放不下就飛回原位。
//   拖的時候位置直接寫在元素上（每一幀一次），不經過 Vue，64 格不用跟著重畫，手機才跟得上手指。
// 消掉的禮物是另外一層（leaving），盤面當下就清空，所以不用等動畫播完就能放下一個。
// 不算進彩蛋收集（只有聖誕節三天玩得到，算進去的話平常永遠集不滿）。
import { arrive, cancel, flying } from '@/eggs/portal'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useEggStage } from '@/eggs/stage'
import { buzz, tick } from '@/utils/haptics'
import { createConfetti } from '@/utils/confetti'
import { reducedMotion } from '@/utils/motion'
import { xmasDayKey } from '@/constants/xmas'
import { KEEP, N, aim, at, canFit, dealFrom, drop, fullLines, sizeOf, snap } from '@/utils/giftsLogic'

useEggStage()
const emit = defineEmits(['close'])

const BEST_KEY = 'egg-gifts-best'
const SAVE_KEY = 'egg-gifts-save'
const GAP = 4
const day = xmasDayKey()
const dayText = `${Math.floor(day / 100) % 100}/${day % 100}`

const read = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    return v && v.day === day ? v : null
  } catch {
    return null
  }
}
const write = (key, v) => {
  try {
    if (v) localStorage.setItem(key, JSON.stringify({ day, ...v }))
    else localStorage.removeItem(key)
  } catch {}
}

let seed = day
const grid = ref(Array(64).fill(-1))
const tray = ref([])
const dealNo = ref(0) // 每發一輪加一：新的三個禮物才會重新跳出來
const sel = ref(null)
const hov = ref(null) // 滑鼠或鍵盤指著的格子
const score = ref(0)
const best = ref(read(BEST_KEY)?.best || 0)
const gifts = ref(0)
const combo = ref(0)
const left = ref(0) // 倍數還能撐幾個禮物
const ended = ref(false) // 放不下了：盤面先暗下來
const over = ref(false) // 結算卡
const record = ref(false)
const resumed = ref(false)
const moved = ref(false)
const leaving = ref([]) // 正在送出的禮物（只是動畫）
const fxText = ref('')
const fxKey = ref(0)
const pop = ref(null)
const landed = ref(new Set()) // 剛放下的那幾格：壓一下再彈回來
const kb = ref(0) // 鍵盤停在哪一格
const paper = ref(null)
const gridEl = ref(null)
const boardEl = ref(null)
const scoreEl = ref(null)
let confetti = null
let timers = []
const later = (fn, ms) => timers.push(setTimeout(fn, ms))

function deal() {
  const d = dealFrom(seed)
  seed = d.seed
  dealNo.value++
  return d.tray
}

function reset() {
  timers.forEach(clearTimeout)
  timers = []
  write(SAVE_KEY, null)
  seed = day
  grid.value = Array(64).fill(-1)
  tray.value = deal()
  sel.value = hov.value = pop.value = null
  score.value = gifts.value = combo.value = left.value = 0
  ended.value = over.value = record.value = resumed.value = moved.value = asking.value = false
  leaving.value = []
  fxText.value = ''
  landed.value = new Set()
  roll(0)
}

// 玩到一半關掉，同一天再打開就接著玩
function resume() {
  const s = read(SAVE_KEY)
  if (!s || s.grid?.length !== 64 || s.tray?.length !== 3 || !s.tray.some((p) => canFit(s.grid, p))) return false
  seed = s.seed
  grid.value = s.grid
  tray.value = s.tray
  score.value = s.score
  gifts.value = s.gifts
  combo.value = s.combo
  left.value = s.left
  resumed.value = moved.value = true
  return true
}

// 分數用跳的跳上去（直接寫字，不用每一幀重畫整個遊戲）
let rollRaf = 0
let shown = 0
function roll(to) {
  cancelAnimationFrame(rollRaf)
  const el = scoreEl.value
  if (!el) return
  const start = shown
  const put = (v) => (el.textContent = shown = v)
  if (reducedMotion() || to <= start) return put(to)
  let t0 = 0
  const ms = Math.min(700, 220 + (to - start) * 5)
  const step = (t) => {
    t0 ||= t
    const p = Math.min(1, (t - t0) / ms)
    put(Math.round(start + (to - start) * (1 - (1 - p) ** 3)))
    if (p < 1) rollRaf = requestAnimationFrame(step)
  }
  rollRaf = requestAnimationFrame(step)
}

const distance = (q, a) => Math.hypot((q % N) - (a % N), Math.floor(q / N) - Math.floor(a / N))
// 包好送出：每一格依照離剛放下的地方多遠，一格一格飛走、噴出包裝紙
function send(before, gone, a, lines) {
  const id = fxKey.value
  const list = [...gone].map((q) => ({ key: `${id}-${q}`, id, x: q % N, y: Math.floor(q / N), c: before[q], wait: Math.round(distance(q, a) * 26) }))
  leaving.value = [...leaving.value, ...list]
  later(() => (leaving.value = leaving.value.filter((l) => l.id !== id)), 760)

  const box = gridEl.value?.getBoundingClientRect()
  const host = paper.value?.getBoundingClientRect()
  if (!box || !host || reducedMotion()) return
  confetti ??= createConfetti(paper.value)
  const cs = getComputedStyle(document.documentElement)
  const cell = box.width / N
  list.forEach((l) => {
    const colors = [cs.getPropertyValue(`--gift-${l.c + 1}`).trim(), cs.getPropertyValue(`--gift-${l.c + 1}-r`).trim()]
    later(() => confetti.burst(box.left - host.left + (l.x + 0.5) * cell, box.top - host.top + (l.y + 0.5) * cell, colors, { n: lines > 1 ? 9 : 6, size: cell * 0.24, power: cell * 7 }), l.wait + 90)
  })
}

// 放不下：格子左右晃一下
function refuse() {
  buzz('tap')
  if (!reducedMotion()) boardEl.value?.animate?.({ translate: ['0', '-6px', '6px', '-3px', '0'] }, { duration: 280, easing: 'ease-out' })
}

/** 把第 k 個禮物放到左上角是 a 的位置 */
function put(k, a) {
  const p = tray.value[k]
  const r = drop({ grid: grid.value, combo: combo.value, left: left.value }, p, a)
  const id = ++fxKey.value
  moved.value = true
  resumed.value = asking.value = false
  grid.value = r.grid
  combo.value = r.combo
  left.value = r.left
  gifts.value += r.lines
  score.value += r.gain
  roll(score.value)
  landed.value = new Set(p.s.map((c) => at(a, c)).filter((q) => !r.gone.has(q)))
  if (r.lines) send(r.before, r.gone, a, r.lines)

  const t = tray.value.slice()
  t[k] = null
  tray.value = t.some(Boolean) ? t : deal()

  if (score.value > best.value) {
    record.value ||= best.value > 0
    best.value = score.value
    write(BEST_KEY, { best: best.value })
  }
  const big = r.lines >= 2 || r.combo >= 2
  fxText.value = !r.lines ? '' : r.empty ? '全部送光！' : r.lines >= 2 ? `一次送 ${r.lines} 份！` : r.combo >= 2 ? `連包 ×${r.combo}！` : ''
  buzz(big ? 'big' : r.lines ? 'good' : 'tap')
  const { w, h } = sizeOf(p.s)
  pop.value = { t: `+${r.gain}`, x: (a % N) + w / 2, y: Math.floor(a / N) + h / 2, big: r.lines > 0 }
  later(() => {
    if (fxKey.value !== id) return
    pop.value = null
    fxText.value = ''
  }, 1000)

  if (tray.value.some((x) => canFit(r.grid, x))) {
    write(SAVE_KEY, { seed, grid: r.grid, tray: tray.value, score: score.value, gifts: gifts.value, combo: combo.value, left: left.value })
  } else {
    ended.value = true
    sel.value = hov.value = null
    write(SAVE_KEY, null)
    later(() => buzz('bad'), 300)
    later(() => (over.value = true), r.lines ? 1300 : 900)
  }
}

// ---------- 點格子放下（先點禮物） ----------
function tapCell(i) {
  const p = sel.value != null && !ended.value && tray.value[sel.value]
  if (!p) return
  const t = aim(grid.value, p.s, i)
  if (!t.ok) return refuse()
  const k = sel.value
  put(k, t.a)
  hov.value = null // 剛放下的地方不要馬上被下一個禮物蓋成紅的，滑到別格再預覽
  // 用點的人接著拿下一個
  const next = tray.value.findIndex(Boolean)
  sel.value = ended.value || next < 0 ? null : tray.value[k] ? k : next
}
function pick(k) {
  if (!ended.value) sel.value = k
}
const over_ = (i, e) => {
  if (e.pointerType !== 'touch') hov.value = i
}
function onCellFocus(i, e) {
  kb.value = i
  if (e.target.matches(':focus-visible')) hov.value = i
}
function onArrow(e) {
  const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] || []
  if (dx == null) return
  e.preventDefault()
  const x = Math.max(0, Math.min(N - 1, (kb.value % N) + dx))
  const y = Math.max(0, Math.min(N - 1, Math.floor(kb.value / N) + dy))
  kb.value = y * N + x
  hov.value = kb.value
  gridEl.value.querySelector(`[data-i="${kb.value}"]`)?.focus()
}

// ---------- 拖曳 ----------
const held = ref(null) // 手上的禮物：{ k, cells, style }
const dragAt = ref(null) // 會落在哪裡：{ a, ok }
const ghostEl = ref(null)
let down = null
let raf = 0
let hold = 0
function onDown(e, k) {
  if (ended.value || down || held.value || !tray.value[k] || (e.pointerType === 'mouse' && e.button !== 0)) return
  const box = gridEl.value.getBoundingClientRect()
  const pitch = (box.width + GAP) / N
  const p = tray.value[k]
  const { w, h } = sizeOf(p.s)
  const touch = e.pointerType !== 'mouse'
  // 觸控：整個禮物浮到手指上面，最下面那排離手指還有一點距離
  down = { id: e.pointerId, k, p, w, h, box, pitch, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vx: 0, tilt: 0, lift: 0, goal: touch ? (h * pitch) / 2 + 30 : 0 }
  if (touch) hold = setTimeout(lift, 130) // 按住一下就拿起來，不用先移動
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
}
function lift() {
  clearTimeout(hold)
  if (!down || held.value) return
  sel.value = down.k
  hov.value = null
  held.value = { k: down.k, cells: down.p.s, style: { ...giftVars(down.p.c), '--m': `${down.pitch - GAP}px`, '--w': down.w, '--h': down.h } }
  nextTick(() => {
    if (down) frame()
  })
}
function onMove(e) {
  if (!down || e.pointerId !== down.id) return
  down.vx = e.clientX - down.x
  down.x = e.clientX
  down.y = e.clientY
  if (!held.value && Math.hypot(e.clientX - down.x0, e.clientY - down.y0) > 4) lift()
}
function follow() {
  const d = down
  const y = d.y - d.lift
  const el = ghostEl.value
  if (el) {
    el.style.translate = `${d.x}px ${y}px`
    el.firstElementChild.style.rotate = `${d.tilt.toFixed(1)}deg`
  }
  const next = snap(
    grid.value,
    d.p.s,
    (d.x - d.box.left) / d.pitch - d.w / 2,
    (y - d.box.top) / d.pitch - d.h / 2,
    dragAt.value
  )
  if (next?.a !== dragAt.value?.a || next?.ok !== dragAt.value?.ok) {
    dragAt.value = next
    if (next?.ok) tick()
  }
}
function frame() {
  if (!down) return
  down.lift += (down.goal - down.lift) * 0.32
  // 拖得越快、禮物往後歪得越多，停下來會擺正
  down.tilt += (Math.max(-14, Math.min(14, down.vx * 1.4)) - down.tilt) * 0.2
  down.vx *= 0.8
  follow()
  raf = requestAnimationFrame(frame)
}
function release() {
  clearTimeout(hold)
  cancelAnimationFrame(raf)
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onCancel)
  down = null
  dragAt.value = null
}
function onUp(e) {
  if (!down || e.pointerId !== down.id) return
  if (!held.value) return release() // 只是點一下：交給 click 選起來
  down.x = e.clientX
  down.y = e.clientY
  follow()
  const t = dragAt.value
  const k = down.k
  release()
  sel.value = null
  if (t?.ok) {
    held.value = null
    put(k, t.a)
  } else {
    if (t) refuse()
    goHome(k)
  }
}
function onCancel(e) {
  if (!down || e.pointerId !== down.id) return
  const k = down.k
  release()
  if (held.value) goHome(k)
}
// 放不下：飛回下面原本的位置
function goHome(k) {
  const el = ghostEl.value
  const slot = document.querySelector(`.tray [data-k="${k}"]`)?.getBoundingClientRect()
  const done = () => (held.value = null)
  if (!el || !slot || reducedMotion() || !el.animate) return done()
  const ease = { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' }
  el.firstElementChild.animate({ scale: 0.45, rotate: '0deg' }, ease)
  const a = el.animate({ translate: `${slot.left + slot.width / 2}px ${slot.top + slot.height / 2}px` }, ease)
  a.onfinish = a.oncancel = done
}

// ---------- 畫面 ----------
const giftVars = (c) => ({ '--b': `var(--gift-${c + 1})`, '--r': `var(--gift-${c + 1}-r)` })

// 放下去的位置：放得下是禮物的顏色，放不下是紅的；會排滿的那幾排先亮起來，看得到這一步能送出幾份
const ghost = computed(() => {
  const p = sel.value != null && !ended.value ? tray.value[sel.value] : null
  const t = !p ? null : held.value ? dragAt.value : hov.value != null ? aim(grid.value, p.s, hov.value) : null
  if (!t) return { set: new Set(), ok: false, c: 0, lines: new Set() }
  const set = new Set(p.s.map((c) => at(t.a, c)))
  return { set, ok: t.ok, c: p.c, lines: t.ok ? fullLines((q) => grid.value[q] >= 0 || set.has(q)).q : new Set() }
})
const cells = computed(() =>
  grid.value.map((v, i) => {
    const glow = ghost.value.lines.has(i)
    if (v >= 0) return { cls: ['gift', { landed: landed.value.has(i), glow }], style: { ...giftVars(v), '--row': N - 1 - Math.floor(i / N) } }
    if (ghost.value.set.has(i)) return { cls: ghost.value.ok ? ['gift ghost', { glow }] : 'bad', style: giftVars(ghost.value.c) }
    return { cls: '', style: null }
  })
)
const trayView = computed(() =>
  tray.value.map((t) => (t ? { ...sizeOf(t.s), cells: t.s, style: giftVars(t.c), fits: canFit(grid.value, t) } : null))
)

// 重來：第一下先問，免得按錯
const asking = ref(false)
let askTimer = 0
function askReset() {
  clearTimeout(askTimer)
  if (asking.value) return reset()
  asking.value = true
  askTimer = setTimeout(() => (asking.value = false), 2600)
}

function onKey(e) {
  if (e.key === 'Escape') emit('close')
  else if (['1', '2', '3'].includes(e.key) && tray.value[Number(e.key) - 1]) pick(Number(e.key) - 1)
}
if (!resume()) reset()
let prevOverflow = ''
onMounted(() => {
  shown = score.value
  scoreEl.value.textContent = shown
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  // 從聖誕樹跳過來的那份禮物：落到這一輪的第一個，三個再一起彈出來
  arrive(() => {
    const r = document.querySelector('.tray .piece')?.getBoundingClientRect()
    return r?.width && { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.min(r.width, r.height) * 0.5 }
  })
})
onBeforeUnmount(() => {
  cancel()
  document.documentElement.style.overflow = prevOverflow
  window.removeEventListener('keydown', onKey)
  release()
  timers.forEach(clearTimeout)
  clearTimeout(askTimer)
  cancelAnimationFrame(rollRaf)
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
          <strong ref="scoreEl" class="big num" data-no-i18n></strong>
        </div>
        <div class="score-sub">
          <span class="label">BEST <b class="num">{{ best }}</b></span>
          <span class="label">GIFTS <b class="num red">{{ gifts }}</b></span>
        </div>
        <button v-if="moved" type="button" class="restart" :class="{ ask: asking }" @click="askReset">{{ asking ? '再按一次就重來' : '重來' }}</button>
      </section>

      <div class="board-col">
        <div ref="boardEl" class="board" :class="{ ended }" @pointerleave="hov = null">
          <div ref="gridEl" class="grid" role="grid" aria-label="8 乘 8 的格子，選好禮物後點格子放下" @keydown="onArrow">
            <button
              v-for="(c, i) in cells"
              :key="i"
              type="button"
              class="cell"
              :class="c.cls"
              :style="c.style"
              :data-i="i"
              :tabindex="i === kb ? 0 : -1"
              :aria-label="`第 ${Math.floor(i / 8) + 1} 列第 ${(i % 8) + 1} 格`"
              @pointerenter="over_(i, $event)"
              @focus="onCellFocus(i, $event)"
              @click="tapCell(i)"
            ></button>
            <i v-for="l in leaving" :key="l.key" class="gift leave" :style="{ ...giftVars(l.c), '--x': l.x, '--y': l.y, '--wait': `${l.wait}ms` }" aria-hidden="true"></i>
            <span v-if="pop" :key="`p${fxKey}`" class="pop num" :class="{ big: pop.big }" :style="{ '--x': pop.x, '--y': pop.y }">{{ pop.t }}</span>
            <div v-if="fxText" :key="`f${fxKey}`" class="fx">{{ fxText }}</div>
          </div>
          <div v-if="over" class="over">
            <div class="over-card glass">
              <span class="label">{{ record ? '今天的新紀錄' : '放不下了' }}</span>
              <strong class="over-score num">{{ score }}</strong>
              <b>你今天幫聖誕老人<br />包了 <span class="num red">{{ gifts }}</span> 份禮物</b>
              <button type="button" class="btn again" @click="reset">再玩一次</button>
            </div>
          </div>
        </div>
        <!-- 格子下面這一行：現在要做什麼、倍數還剩幾步 -->
        <p class="tip" aria-live="polite">
          <template v-if="combo && !ended">
            <span>接著送，下一份</span> <b class="num">×{{ combo + 1 }}</b>
            <span class="keep" :aria-label="`還有 ${left} 個禮物的機會`"><i v-for="n in KEEP" :key="n" :class="{ on: n <= left }"></i></span>
          </template>
          <template v-else-if="resumed">接著剛剛的繼續玩</template>
          <template v-else-if="sel != null && !held">點格子放下</template>
          <template v-else-if="!moved">把下面的禮物拖到格子上</template>
        </p>
        <div class="tray glass" :class="{ away: flying }" role="radiogroup" aria-label="這一輪的三個禮物">
          <template v-for="(t, k) in trayView" :key="`${dealNo}-${k}`">
            <span v-if="!t" class="slot"></span>
            <button
              v-else
              type="button"
              role="radio"
              class="slot piece"
              :class="{ on: k === sel && !held, dim: !t.fits, lifted: held && held.k === k }"
              :style="{ '--k': k }"
              :data-k="k"
              :aria-checked="k === sel ? 'true' : 'false'"
              aria-label="選這個禮物"
              @click="pick(k)"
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
      <div v-if="held" ref="ghostEl" class="drag-ghost" :style="held.style" aria-hidden="true">
        <div class="drag-body">
          <i v-for="(q, j) in held.cells" :key="j" class="gift" :style="{ '--x': q[0], '--y': q[1] }"></i>
        </div>
      </div>
      <section class="how glass">
        <h2>怎麼玩</h2>
        <ul>
          <li>把下面的禮物拖到格子上，靠近就會自己對齊</li>
          <li>排滿一行或一列就包好送出</li>
          <li>一次送 2 份分數 ×2，3 份 ×3</li>
          <li>送出後 3 個禮物內再送，倍數一直往上加</li>
          <li>三個禮物都放不下就結束</li>
        </ul>
        <p>每天的禮物順序都一樣，大家比的是同一題。<br />玩到一半關掉，今天再打開可以接著玩。<br />12/23–12/25 限定。</p>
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
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  overscroll-behavior: contain;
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
  gap: 12px;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding-bottom: 14px;
}
.egg-tag {
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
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
  gap: 8px;
  height: 44px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 1.25rem;
  line-height: 1;
  color: var(--ink);
}
.egg-close .key {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  color: var(--ink-3);
}
.label b {
  color: var(--ink);
}
.red {
  color: var(--xmas-red) !important;
}

.egg-body {
  --cell: max(30px, min(64px, calc((100vw - 2 * var(--gutter) - 440px - 72px - 52px - 16px) / 8), calc((100dvh - 350px) / 8)));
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
  font-weight: 800;
  line-height: 0.95;
  letter-spacing: -0.05em;
}
.score-sub {
  display: flex;
  gap: 16px;
  margin-top: 8px;
}

.board-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
}
.board {
  position: relative;
  padding: 12px;
  border-radius: 28px;
  background: var(--glass-bg-strong);
  box-shadow: var(--glass-shadow);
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
  /* 沒放東西的格子是平的一片淡玻璃（不凹下去） */
  background: var(--clear);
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
  box-shadow: var(--rim), 0 calc(var(--u, var(--cell)) * 0.07) calc(var(--u, var(--cell)) * 0.1) rgb(20 14 10 / 0.26);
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
.gift.leave {
  position: absolute;
  z-index: 1;
  left: calc(var(--x) * (var(--cell) + 4px));
  top: calc(var(--y) * (var(--cell) + 4px));
  width: var(--cell);
  height: var(--cell);
  border-radius: calc(var(--cell) * 0.28);
  pointer-events: none;
  animation: g-clr 420ms ease var(--wait, 0ms) both;
}
/* 放不下了：從最下面一排往上暗下來 */
.board.ended .cell.gift {
  opacity: 0.32;
  transition: opacity 220ms ease calc(var(--row) * 60ms);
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
@keyframes g-land {
  0% {
    transform: translateY(-16%) scale(1.12);
  }
  45% {
    transform: translateY(4%) scale(1.06, 0.88);
  }
}
/* 會落在這裡：半透明的同一個禮物（白色的禮物也看得到）；放不下是紅的 */
.cell.ghost {
  opacity: 0.5;
}
.cell.bad {
  background: color-mix(in srgb, var(--xmas-red) 26%, transparent);
}
.pop {
  position: absolute;
  z-index: 3;
  left: calc(var(--x) * (var(--cell) + 4px));
  top: calc(var(--y) * (var(--cell) + 4px));
  font-size: calc(var(--cell) * 0.46);
  font-weight: 700;
  color: var(--brand);
  white-space: nowrap;
  pointer-events: none;
  text-shadow: 0 0 6px var(--bg), 0 0 2px var(--bg);
  animation: g-pop 900ms ease both;
}
.pop.big {
  margin: 0;
  font-size: calc(var(--cell) * 0.8);
  letter-spacing: 0;
}
.fx {
  position: absolute;
  z-index: 4;
  left: 50%;
  top: 12%;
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
  animation: g-over 260ms var(--ease-out);
}
@keyframes g-over {
  from {
    opacity: 0;
  }
}
.over-score {
  font-size: clamp(2.5rem, 9vw, 4rem);
  line-height: 1.1;
  letter-spacing: -0.03em;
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
  font-size: clamp(1rem, 2.4vw, 1.375rem);
  line-height: 1.35;
}
.again {
  margin-top: 14px;
}
.tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 24px;
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.tip b {
  font-size: 1.125rem;
  line-height: 1;
  color: var(--brand);
}
/* 倍數還能撐幾個禮物：用掉一個暗一格 */
.keep {
  display: inline-flex;
  gap: 4px;
  margin-left: 4px;
}
.keep i {
  width: 14px;
  height: 5px;
  border-radius: 999px;
  background: var(--brand);
  opacity: 0.2;
  transition: opacity 200ms ease;
}
.keep i.on {
  opacity: 1;
}
.restart {
  min-height: 44px;
  margin: 10px 0 -10px -12px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: none;
  color: var(--ink-2);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}
.restart.ask {
  color: var(--xmas-red);
  font-weight: 700;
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
  transition: transform 160ms var(--ease-out), background 200ms;
}
.piece:active {
  transform: scale(0.96);
}
.piece .mini {
  animation: g-deal 320ms cubic-bezier(0.3, 1.4, 0.5, 1) calc(var(--k) * 60ms) both;
}
/* 禮物還在飛：三個先藏著，落地了再一起彈出來 */
.tray.away .mini {
  animation: none;
  opacity: 0;
}
@keyframes g-deal {
  from {
    opacity: 0;
    transform: translateY(16px) scale(0.8);
  }
}
.piece.on {
  background: var(--bead);
  box-shadow: var(--bead-edge);
}
.piece {
  touch-action: none;
}
.piece.dim {
  opacity: 0.3;
}
.piece.lifted .mini {
  visibility: hidden;
}
/* 拖著走的禮物：跟格子一樣大。外層跟著手指（GiftsGame 每一幀寫 translate），裡層負責放大和歪斜 */
.drag-ghost {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 1200;
  width: 0;
  height: 0;
  pointer-events: none;
  will-change: translate;
}
.drag-body {
  position: absolute;
  width: calc(var(--w) * var(--m) + (var(--w) - 1) * 4px);
  height: calc(var(--h) * var(--m) + (var(--h) - 1) * 4px);
  left: calc((var(--w) * var(--m) + (var(--w) - 1) * 4px) / -2);
  top: calc((var(--h) * var(--m) + (var(--h) - 1) * 4px) / -2);
  scale: 1.04;
  filter: drop-shadow(0 10px 18px rgb(0 0 0 / 0.22));
  animation: g-lift 170ms var(--ease-out);
}
@keyframes g-lift {
  from {
    scale: 0.5;
  }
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
/* 手機和窄螢幕：分數一行、格子置中、三個禮物放在最下面；怎麼玩收起來（格子下面一行提示） */
@media (max-width: 1023.98px) {
  .egg-body {
    --cell: max(28px, min(64px, calc((100vw - 2 * var(--gutter) - 24px - 28px - 16px) / 8), calc((100dvh - 440px - env(safe-area-inset-top) - env(safe-area-inset-bottom)) / 8)));
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    margin-top: 0;
  }
  .score {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding: 14px 18px;
    border-radius: 24px;
  }
  .big {
    font-size: 3.5rem;
  }
  .score-sub {
    flex-direction: column;
    gap: 0;
    text-align: right;
  }
  .restart {
    order: -1;
    margin: 0 auto 0 14px;
  }
  .score-main {
    order: -2;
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
@media (prefers-reduced-motion: reduce) {
  .egg,
  .gift.leave,
  .cell.landed,
  .piece .mini,
  .drag-body,
  .over,
  .pop,
  .fx {
    animation-duration: 1ms;
  }
}
</style>
