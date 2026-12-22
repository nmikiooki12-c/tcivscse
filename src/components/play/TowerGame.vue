<script setup>
// 疊大樓的遊戲畫面（/play 用）。規則在 src/play/tower.js、畫在 src/play/towerRenderer.js，這裡只管操作和介面。
// - 還沒開始時，後面有電腦自己在疊（示範），一看就懂怎麼玩
// - 手機按開始會變成全螢幕，結束可以離開；電腦在原地玩，空白鍵或點畫面放下
// - 切到別的分頁、鎖螢幕會自動暫停
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { TICKS, createGame, dailyKey, dayKey, drop, floorsOf, freeKey, nextMilestone, offsetAt, ruleOf } from '@/play/tower'
import { createRenderer } from '@/play/towerRenderer'
import { SKINS, addGame, records, rollDay, saveRecords } from '@/play/records'
import { playSound, wakeSound } from '@/play/sound'
import { board, joined, myClass, myRank, setJoin, syncBoard } from '@/play/board'
import { useAuth } from '@/stores/auth'
import { nowMs } from '@/constants/beta'
import { SITE } from '@/constants/seo'
import { reducedMotion } from '@/utils/motion'

const stage = ref(null)
const canvas = ref(null)
const panel = ref(null)
const state = ref('ready') // ready | playing | paused | over
const mode = ref('daily') // daily | free
const full = ref(false)
const floors = ref(0)
const combo = ref(0)
const result = ref(null)
const shared = ref('')
const classLine = ref('') // 結束畫面：這局幫班上加了幾層
const { state: auth } = useAuth()

const todayKey = ref(dailyKey(nowMs()))
const rule = computed(() => ruleOf(mode.value === 'daily' ? todayKey.value : 'f:'))
const goal = computed(() => nextMilestone(floors.value))
const skin = computed(() => {
  const s = SKINS.find((x) => x.id === records.skin)
  return s && s.need <= records.total ? s.id : 'window'
})

let game = null
let renderer = null
let frame = 0
let last = 0
let part = 0 // 還不滿一格 tick 的時間
let aim = 0 // 示範時這一塊要放在哪裡
let overAt = 0
let round = 0
let onScreen = true
let inset = { top: 0, bottom: 0 }

// ---------- 流程 ----------
function demo() {
  game = createGame(mode.value === 'daily' ? todayKey.value : 'f:demo')
  renderer?.reset()
  part = 0
  nextAim()
}
const nextAim = () => (aim = Math.random() < 0.45 ? 0 : (Math.random() + Math.random() - 1) * 13)

async function start() {
  wakeSound()
  todayKey.value = dailyKey(nowMs())
  rollDay(dayKey(nowMs()))
  game = createGame(mode.value === 'daily' ? todayKey.value : freeKey())
  renderer.reset()
  part = 0
  floors.value = 0
  combo.value = 0
  result.value = null
  shared.value = ''
  classLine.value = ''
  state.value = 'playing'
  if (window.matchMedia('(max-width: 899.98px)').matches) full.value = true
  await nextTick()
  stage.value?.focus({ preventScroll: true })
}

function place() {
  if (state.value !== 'playing') return
  advance(performance.now())
  const hit = drop(game)
  part = 0
  renderer.react(hit, performance.now())
  if (records.sound) playSound(hit.type, hit.combo)
  navigator.vibrate?.(hit.type === 'perfect' ? 14 : hit.type === 'miss' ? 60 : 6)
  floors.value = floorsOf(game)
  combo.value = game.combo
  if (game.over) finish()
}

function finish() {
  overAt = performance.now()
  const daily = game.key.startsWith('d:')
  const r = addGame({ floors: floors.value, daily, today: daily ? game.key.slice(2) : dayKey(nowMs()), taps: game.taps, by: auth.user?.uid ?? '' })
  result.value = { ...r, round: ++round, floors: floors.value, perfects: game.perfects, bestCombo: game.bestCombo, rule: game.rule.name, daily }
  state.value = 'over'
  if (!daily || !joined.value) return
  if (game.key === dailyKey(nowMs())) report(syncBoard(game))
  else classLine.value = '過了半夜，這局是昨天的樓，不算進班上'
}

// 班級排行：結束畫面說這局幫班上加了幾層、現在第幾名
async function report(sent) {
  const { round } = result.value
  classLine.value = '算進班上…'
  const added = await sent
  if (result.value?.round !== round) return // 已經開始下一局了
  const name = myClass.value?.name
  if (added == null || !name) classLine.value = board.failed ? '沒有傳到班級排行，下一局會再試一次' : ''
  else if (added) classLine.value = `幫${name}加了 ${added} 層，現在第 ${myRank.value} 名`
  else classLine.value = board.mine ? `今天幫${name}蓋了 ${board.mine} 層，現在第 ${myRank.value} 名` : ''
}

const headline = computed(() => {
  const r = result.value
  if (!r) return ''
  if (r.newBest && r.prevBest) return '新紀錄'
  if (r.floors < r.prevBest && r.prevBest - r.floors <= 5) return `再 ${r.prevBest - r.floors} 層就追平最高紀錄`
  if (r.newDayBest) return '今天最高的一次'
  return `最高紀錄 ${records.best} 層`
})

function leave() {
  full.value = false
  state.value = 'ready'
  demo()
}
function resume() {
  last = 0
  state.value = 'playing'
}
function pause() {
  if (state.value === 'playing') state.value = 'paused'
}
function toggleSound() {
  records.sound = !records.sound
  saveRecords()
  if (records.sound) {
    wakeSound()
    playSound('perfect', 1)
  }
}
async function share() {
  const r = result.value
  const text = r.daily ? `我在科網疊了 ${r.floors} 層，今天的樓是「${r.rule}」。換你試試？` : `我在科網疊了 ${r.floors} 層。換你試試？`
  const url = `${SITE}/play`
  try {
    if (navigator.share) await navigator.share({ text, url })
    else {
      await navigator.clipboard.writeText(`${text} ${url}`)
      shared.value = '已複製，貼給同學吧'
    }
  } catch (e) {
    if (e?.name !== 'AbortError') shared.value = '這個瀏覽器不能分享'
  }
}

// ---------- 每一格畫面 ----------
function advance(now) {
  const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0
  last = Math.max(last, now)
  const playing = state.value === 'playing'
  if (!playing && state.value !== 'ready') return dt
  part += dt * TICKS
  const whole = Math.floor(part)
  part -= whole
  if (playing) game.cur.t += whole
  else for (let i = 0; i < whole; i++) demoTick(now)
  return dt
}
function demoTick(now) {
  const before = offsetAt(game) - aim
  game.cur.t++
  if (game.cur.t < 40 || before * (offsetAt(game) - aim) > 0) return
  renderer.react(drop(game), now)
  if (game.over || floorsOf(game) >= 22) demo()
  else nextAim()
}
function loop(now) {
  frame = requestAnimationFrame(loop)
  if (!onScreen || document.hidden) {
    last = 0
    return
  }
  const dt = advance(now)
  const over = state.value === 'over'
  renderer.draw(game, {
    now,
    dt: dt || 1 / 60,
    view: over ? 'whole' : 'play',
    inset,
    alpha: part,
    skin: skin.value,
    best: state.value === 'ready' ? 0 : over && result.value ? result.value.prevBest : records.best
  })
}

function measure() {
  const p = state.value === 'playing' ? null : panel.value
  inset = { top: 96, bottom: p ? p.offsetHeight + 28 : 24 }
}
watch([state, mode, result, shared, classLine, joined], () => nextTick(measure))
watch(mode, () => state.value === 'ready' && demo())
watch(full, (on) => {
  document.documentElement.style.overflow = on ? 'hidden' : ''
})

// ---------- 操作 ----------
function onPointer(e) {
  if (state.value !== 'playing' || e.button > 0 || e.target.closest('button')) return
  e.preventDefault()
  place()
}
function onKey(e) {
  if (e.key === 'Escape' && full.value) return leave()
  if (!['Space', 'Enter', 'ArrowDown'].includes(e.code)) return
  const a = document.activeElement
  if (a && a !== document.body && a !== stage.value) return // 正在用別的按鈕或輸入框
  if (state.value === 'playing') {
    e.preventDefault()
    if (!e.repeat) place()
  } else if (a === stage.value && !e.repeat) {
    e.preventDefault()
    if (state.value === 'paused') resume()
    else if (performance.now() - overAt > 600) start()
  }
}

let ro = null
let io = null
let mo = null
const onHide = () => document.hidden && pause()
onMounted(() => {
  renderer = createRenderer(canvas.value, { reduced: reducedMotion() })
  demo()
  renderer.resize()
  measure()
  ro = new ResizeObserver(() => {
    renderer.resize()
    measure()
  })
  ro.observe(stage.value)
  io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting))
  io.observe(stage.value)
  mo = new MutationObserver(() => renderer.readColors())
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
  window.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onHide)
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  ro?.disconnect()
  io?.disconnect()
  mo?.disconnect()
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onHide)
  document.documentElement.style.overflow = ''
})
</script>

<template>
  <Teleport to="body" :disabled="!full">
    <section
      ref="stage"
      class="tower"
      :class="[`is-${state}`, { 'is-full': full }]"
      tabindex="-1"
      aria-label="疊大樓"
      @pointerdown="onPointer"
    >
      <canvas ref="canvas" class="tw-canvas" aria-hidden="true"></canvas>

      <header class="tw-top">
        <p class="tw-rule">{{ mode === 'daily' ? rule.name : '自由疊' }}</p>
        <div class="tw-tools">
          <button type="button" class="glass-btn glass tw-btn" :aria-label="records.sound ? '關掉聲音' : '打開聲音'" :aria-pressed="records.sound" @click="toggleSound">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
              <path v-if="records.sound" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
              <path v-else d="m16 9.5 5 5M21 9.5l-5 5" />
            </svg>
          </button>
          <button v-if="full" type="button" class="glass-btn glass tw-btn" aria-label="離開遊戲" @click="leave">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      </header>

      <div v-if="state === 'playing' || state === 'paused'" class="tw-hud" aria-hidden="true">
        <strong :key="floors" class="tw-count num">{{ floors }}</strong>
        <span v-if="combo > 1" :key="`c${combo}`" class="tw-combo num">完美 ×{{ combo }}</span>
        <span v-else-if="goal" class="tw-goal num">再 {{ goal.n - floors }} 層：{{ goal.name }}</span>
      </div>

      <div v-if="state !== 'playing'" ref="panel" class="glass tw-panel" role="status">
        <template v-if="state === 'ready'">
          <div class="seg tw-seg" role="radiogroup" aria-label="玩法">
            <button type="button" role="radio" :aria-checked="mode === 'daily'" @click="mode = 'daily'">今天的樓</button>
            <button type="button" role="radio" :aria-checked="mode === 'free'" @click="mode = 'free'">自由疊</button>
          </div>
          <p class="tw-desc">{{ mode === 'daily' ? rule.desc : '沒有工法限制，每次順序都不一樣。' }}</p>
          <button type="button" class="btn tw-go" @click="start">開始疊</button>
        </template>

        <template v-else-if="state === 'paused'">
          <p class="tw-line">先停在這裡</p>
          <button type="button" class="btn tw-go" @click="resume">繼續疊</button>
        </template>

        <template v-else-if="result">
          <p class="tw-final num"><b>{{ result.floors }}</b><span>層</span></p>
          <p class="tw-line num">{{ headline }}</p>
          <p class="tw-sub num">{{ result.perfects ? `完美 ${result.perfects} 次，最長連續 ${result.bestCombo} 次` : '對得越準，樓板切掉的越少' }}</p>
          <p v-if="classLine" class="tw-class num">{{ classLine }}</p>
          <button v-else-if="result.daily && result.floors && myClass && !joined" type="button" class="tw-join" @click="report(setJoin(true))">
            <b>算進{{ myClass.name }}</b><span>只公開班級總和，不會顯示是誰</span>
          </button>
          <p v-for="s in result.unlocked" :key="s.id" class="tw-unlock">解鎖新外觀：{{ s.name }}</p>
          <div class="tw-actions">
            <button type="button" class="btn tw-go" @click="start">再疊一次</button>
            <button type="button" class="btn btn--plain" @click="share">分享</button>
          </div>
          <p v-if="shared" class="tw-sub">{{ shared }}</p>
        </template>
      </div>
    </section>
  </Teleport>
</template>

<style scoped>
.tower {
  position: relative;
  height: clamp(500px, 74vh, 760px);
  overflow: hidden;
  border-radius: 28px;
  background: var(--surface-2);
  outline: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.tower.is-playing {
  touch-action: none;
}
.tower.is-full {
  position: fixed;
  inset: 0;
  z-index: 1100;
  height: 100dvh;
  border-radius: 0;
  background: var(--bg);
}
.tw-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  /* 最上面淡出，刻度和文字不會打架 */
  -webkit-mask-image: linear-gradient(transparent 40px, #000 130px);
  mask-image: linear-gradient(transparent 40px, #000 130px);
}
.tw-top {
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(env(safe-area-inset-top) * var(--tw-safe, 0) + 14px) 14px 0 20px;
}
.is-full {
  --tw-safe: 1;
}
.tw-rule {
  margin: 0;
  font-weight: 700;
}
.tw-tools {
  display: flex;
  gap: 8px;
}
.tw-btn {
  display: grid;
  place-items: center;
  border: 0;
  background: var(--glass-bg-strong);
}
.tw-btn svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.tw-hud {
  position: absolute;
  inset: calc(env(safe-area-inset-top) * var(--tw-safe, 0) + 56px) 0 auto;
  display: grid;
  justify-items: center;
  pointer-events: none;
}
.tw-count {
  font-size: clamp(4.5rem, 20vw, 6.5rem);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.04em;
  animation: tw-pop var(--dur-1) var(--ease-out);
}
.tw-goal,
.tw-combo {
  margin-top: 6px;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.tw-combo {
  font-weight: 700;
  color: var(--ink);
  animation: tw-pop var(--dur-2) var(--ease-out);
}
@keyframes tw-pop {
  from {
    transform: scale(1.14);
  }
}
.tw-panel {
  position: absolute;
  left: 50%;
  bottom: calc(env(safe-area-inset-bottom) * var(--tw-safe, 0) + 16px);
  display: grid;
  justify-items: center;
  gap: 12px;
  width: min(400px, 100% - 32px);
  padding: 20px;
  border-radius: 28px;
  background: var(--glass-bg-strong);
  text-align: center;
  transform: translateX(-50%);
  animation: tw-in var(--dur-3) var(--ease-out);
}
@keyframes tw-in {
  from {
    opacity: 0;
    transform: translate(-50%, 16px);
  }
}
.tw-panel p {
  margin: 0;
}
.tw-desc {
  color: var(--ink-2);
  text-wrap: balance;
}
.tw-go {
  min-width: 160px;
  min-height: 48px;
}
.tw-final {
  display: flex;
  align-items: baseline;
  gap: 6px;
  line-height: 1;
}
.tw-final b {
  font-size: 4.5rem;
  letter-spacing: -0.04em;
}
.tw-final span {
  font-weight: 700;
}
.tw-line {
  font-size: 1.0625rem;
  font-weight: 700;
}
.tw-sub {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.tw-class {
  font-weight: 700;
}
.tw-join {
  display: grid;
  gap: 2px;
  width: 100%;
  min-height: 56px;
  align-content: center;
  padding: 8px 16px;
  border: 1px solid var(--line-strong);
  border-radius: 18px;
  background: none;
  color: var(--ink);
  font: inherit;
}
.tw-join span {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.tw-unlock {
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--solid-bg);
  color: var(--solid-ink);
  font-size: 0.875rem;
  font-weight: 700;
}
.tw-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}
.tw-actions .btn {
  min-height: 48px;
}
@media (max-width: 899.98px) {
  .tower:not(.is-full) {
    height: clamp(440px, 68dvh, 620px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .tw-count,
  .tw-combo,
  .tw-panel {
    animation: none;
  }
}
</style>
