<script setup>
// 學期回顧（/recap，2026-12-30）：左右滑一頁一頁看這學期。整份只有一種東西在動：一顆珠子是一個上課日，
// 換頁時同一批珠子排成下一頁的樣子；手指拖到哪裡就排到哪裡，放開才滑到定位。
// - 休業式那天中午打開，放到下學期開學前（src/recap/data.js 的 recapTerm）
// - 只用本來就有的資料，不記錄新的東西；沒有的資料那一頁就不出現
// - 預覽網址隨時看得到（假資料），?who=guest 訪客、new 還沒找到彩蛋、three 高三、teacher 老師；?at=2.4 停在某個位置
// - 「減少動態效果」：不飛、不飄，換頁只有淡入
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import EggArt from '@/components/eggs/EggArt.vue'
import { EGGS, found } from '@/eggs'
import { useAuth } from '@/stores/auth'
import { useEvents } from '@/stores/content'
import { BOARDS, className, cloudBest, localBest } from '@/stores/scores'
import { useEggStage } from '@/eggs/stage'
import { classOfUser } from '@/utils/studentClass'
import { teacherWeek } from '@/utils/teacherTimetable'
import { canForce, isMobileApp } from '@/utils/mobileApp'
import { reducedMotion } from '@/utils/motion'
import { savePng } from '@/utils/savePng'
import { siteNow } from '@/utils/siteNow'
import { buzz } from '@/utils/haptics'
import { bigDaysOf, eggsOf, examsOf, recapOpen, recapTerm, schoolDaysOf, topSubject } from '@/recap/data'
import { pagesOf, placeLabels } from '@/recap/pages'
import { CARD, createScene, geometry, TOKENS } from '@/recap/scene'
import { digits, nest } from '@/recap/layouts'
import { createPainter } from '@/recap/beads'
import { loadGlyph } from '@/recap/glyph'
import { paintCard } from '@/recap/card'

const router = useRouter()
useEggStage() // 開著的時候，彩蛋的提示不要跳出來蓋住
const { state, teacherName } = useAuth()
const { events } = useEvents()
const query = new URLSearchParams(location.search)
const calm = reducedMotion()

// ---------- 資料 ----------
const demo = canForce() && !state.user ? query.get('who') || 'student' : ''
const DEMO = {
  student: { name: '王小明', code: 'C305201', eggs: 5, scores: { snake: 52, merge: 1204 } },
  three: { name: '王小明', code: 'C305302', eggs: 12, scores: { tower: 61, snake: 40, roll: 318 } },
  new: { name: '王小明', code: 'C305102' },
  teacher: { teacher: true, eggs: 2, scores: { roll: 402 } },
  guest: {}
}
const fake = demo ? DEMO[demo] ?? DEMO.student : null
const now = siteNow()
const term = computed(() => recapTerm(events.value, now))
const open = computed(() => canForce() || recapOpen(term.value, now))
const timetable = shallowRef(null)
const cloud = ref({})
const klass = computed(() => (fake ? fake.code && { code: fake.code, grade: Number(fake.code[4]) } : teacherName.value ? null : classOfUser(state.user?.email, state.classCode)))
const teacher = computed(() => (fake?.teacher ? Object.values(timetable.value?.classes ?? {})[0]?.days[1]?.[3]?.teachers[0] ?? '' : teacherName.value))
const who = computed(() => {
  const name = fake ? fake.name : state.user?.displayName
  return name ? [name, className(klass.value?.code)].filter(Boolean).join('・') : ''
})
const info = computed(() => {
  const t = term.value
  const days = schoolDaysOf(events.value, t)
  const grade = klass.value?.grade ?? 0
  const exams = examsOf(events.value, days, grade)
  // 課表是部署時抓的，放假後可能已經換成下學期的：不是這學期的就不用
  const tt = timetable.value
  const same = tt && new Date(`${tt.from}T00:00`) <= t.end && new Date(`${tt.to}T00:00`) >= t.start
  const week = !same ? null : klass.value ? tt.classes[klass.value.code]?.days : teacher.value ? teacherWeek(tt, teacher.value) : null
  const mine = fake ? Object.fromEntries(EGGS.slice(0, fake.eggs ?? 0).map((e, i) => [e.id, new Date(2026, 11, 21 + i, 20).toISOString()])) : found.value
  return {
    term: t,
    days,
    exams,
    big: bigDaysOf(events.value, days, grade),
    subject: topSubject(week, days, exams.at, !klass.value),
    eggs: eggsOf(mine, t),
    eggTotal: EGGS.length,
    scores: BOARDS.map((b) => ({ id: b.id, name: b.name, unit: b.unit, score: fake ? fake.scores?.[b.id] ?? 0 : Math.max(localBest(b.id), cloud.value[b.id] ?? 0) }))
  }
})
const book = computed(() => pagesOf(info.value))
const ids = computed(() => book.value.ids)

// ---------- 畫面 ----------
const root = ref(null)
const canvas = ref(null)
const card = ref(null)
const sheets = ref([]) // 每一頁的字
const layers = ref([]) // 跟珠子對齊的東西：路上的字、蛋（不跟著字左右滑）
const page = ref(0)
const geo = shallowRef(null)
const labels = shallowRef([])
const eggSpots = shallowRef([])
const ready = ref(false)
let painter = null
let scene = null
let glyph = null
let inks = null
let pos = 0
let vel = 0
let raf = 0
let last = 0
let clock = 0
let intro = calm ? 1 : 0
let dirty = true
let seeing = 'cover' // 現在看的那一頁的代號
const freeze = canForce() && query.has('at') ? Number(query.get('at')) : null

function readInks() {
  const s = getComputedStyle(root.value)
  inks = Object.fromEntries(
    TOKENS.map((k) => {
      const v = s.getPropertyValue(`--rc-${k}`).trim()
      return [k, [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)]
    })
  )
}
function build() {
  if (!glyph || !root.value) return
  const W = root.value.clientWidth
  const H = root.value.clientHeight
  const top = parseFloat(getComputedStyle(root.value).paddingTop) || 0
  const g = geometry(W, H, top)
  geo.value = g
  const dpr = Math.min(2, devicePixelRatio || 1)
  canvas.value.width = Math.round(W * dpr)
  canvas.value.height = Math.round(H * dpr)
  const i = info.value
  const b = book.value
  scene = createScene({
    ids: b.ids,
    geo: g,
    glyph,
    inks,
    data: { n: i.days.length, exam: i.exams.at, big: i.big.flatMap((x) => Array.from({ length: x.last - x.first + 1 }, (_, k) => x.first + k)), subject: i.subject?.at ?? [], game: b.game }
  })
  labels.value = b.pages.path ? placeLabels(b.labels, scene.layoutOf('path', 0), g.stage, g.wide ? 16 : 13) : []
  eggSpots.value = nest(i.eggs.length, g.stage).map((p, k) => ({ ...p, id: i.eggs[k].id }))
  // 資料慢慢讀到、中間多一頁的時候，停在原本看的那一頁
  if (freeze != null) page.value = clampPage(Math.round(freeze))
  else {
    const to = clampPage(Math.max(0, b.ids.indexOf(seeing)))
    if (to !== page.value) (pos += to - page.value), (page.value = to)
  }
  dirty = true
}
function show(el, d, slide) {
  if (!el) return
  const o = Math.max(0, 1 - Math.abs(d) * 2.4)
  el.style.opacity = o
  el.style.visibility = o ? 'visible' : 'hidden'
  if (slide) el.style.transform = `translate3d(${(-d * slide).toFixed(1)}px, 0, 0)`
}
function loop(ms) {
  raf = requestAnimationFrame(loop)
  const dt = last ? Math.min(0.05, (ms - last) / 1000) : 1 / 60
  last = ms
  if (!scene) return
  if (!calm) clock += dt
  const moving = drag || Math.abs(page.value - pos) > 0.0005 || Math.abs(vel) > 0.001
  if (freeze != null) pos = freeze
  else if (calm && !drag) pos = page.value
  else if (!drag) {
    // 彈簧：不會超過頭，途中可以隨時改方向
    for (let k = 0; k < 2; k++) {
      vel += ((page.value - pos) * 34 - vel * 11.7) * (dt / 2)
      pos += vel * (dt / 2)
    }
    if (!moving) (pos = page.value), (vel = 0)
  }
  if (intro < 1) intro = Math.min(1, intro + dt / 1.5)
  // 減少動態效果：沒有東西在動就不重畫
  if (calm && !moving && !dirty) return
  dirty = false
  painter.draw(scene.frame(pos, clock, { intro, calm }), geo.value.W, geo.value.H, scene.shadow(pos))
  root.value.style.backgroundColor = `rgb(${scene.bg(pos).map((v) => Math.round(v * 255)).join(',')})`
  ids.value.forEach((_, i) => {
    show(sheets.value[i], i - pos, calm ? 0 : -geo.value.W * 0.32)
    show(layers.value[i], (i - pos) * 1.3)
  })
}

// ---------- 換頁：滑、點、方向鍵、滾輪 ----------
let drag = null
const clampPage = (p) => Math.max(0, Math.min(ids.value.length - 1, p))
function go(p) {
  const to = clampPage(p)
  if (to === page.value) return
  page.value = to
  seeing = ids.value[to]
  if (calm) for (const el of [canvas.value, sheets.value[to]]) el?.animate({ opacity: [0, 1] }, { duration: 220, easing: 'ease-out' })
}
const onUi = (e) => e.target.closest?.('button, a, input, label')
function down(e) {
  if (onUi(e) || e.button) return
  drag = { x: e.clientX, at: pos, moved: false, vx: 0, lx: e.clientX, lt: e.timeStamp }
  root.value.setPointerCapture?.(e.pointerId)
}
function move(e) {
  if (!drag) return
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < 8) return
  drag.moved = true
  const dt = Math.max(1, e.timeStamp - drag.lt)
  drag.vx = drag.vx * 0.6 + ((e.clientX - drag.lx) / dt) * 0.4
  drag.lx = e.clientX
  drag.lt = e.timeStamp
  if (calm) return
  let p = drag.at - dx / Math.min(geo.value.W * 0.85, 620)
  const end = ids.value.length - 1
  if (p < 0) p *= 0.25
  if (p > end) p = end + (p - end) * 0.25
  pos = p
}
function up(e) {
  if (!drag) return
  const d = drag
  drag = null
  if (!d.moved) {
    // 點一下：左邊三分之一是上一頁，其他是下一頁；最後一頁點了不動
    return go(page.value + (e.clientX < geo.value.W / 3 ? -1 : 1))
  }
  const from = Math.round(d.at)
  const far = e.clientX - d.x
  // 輕輕一甩也算
  if (Math.abs(d.vx) > 0.35 || Math.abs(far) > geo.value.W * 0.22) go(from + ((Math.abs(d.vx) > 0.35 ? d.vx : far) < 0 ? 1 : -1))
}
const cancel = () => (drag = null)
let wheelAt = 0
function onWheel(e) {
  const v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  if (Math.abs(v) < 12 || e.timeStamp - wheelAt < 650) return
  wheelAt = e.timeStamp
  go(page.value + Math.sign(v))
}
function onKey(e) {
  if (e.key === 'Escape') return leave()
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !onUi(e))) (e.preventDefault(), go(page.value + 1))
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') (e.preventDefault(), go(page.value - 1))
}
const leave = () => (history.state?.back ? router.back() : router.push('/'))

// ---------- 分享圖 ----------
const named = ref(false)
const busy = ref(false)
const msg = ref('')
const paintArgs = () => ({ term: term.value, n: info.value.days.length, rows: book.value.rows, who: named.value ? who.value : '', inks })
const repaint = () => card.value && inks && paintCard(card.value, paintArgs())
watch([named, book], () => nextTick(repaint))
async function save() {
  if (busy.value) return
  busy.value = true
  msg.value = ''
  try {
    const out = document.createElement('canvas')
    await paintCard(out, paintArgs())
    const top = document.createElement('canvas')
    top.width = CARD.w
    top.height = CARD.h
    const p = createPainter(top, { keep: true })
    const n = info.value.days.length
    p.draw(digits(n, { ...CARD.digits, left: true }, glyph).map((b) => ({ ...b, rgb: inks.white })), CARD.w, CARD.h, [...inks.shade, 0.3])
    out.getContext('2d').drawImage(top, 0, 0)
    p.dispose()
    if ((await savePng(out, `科網學期回顧 ${term.value.key}.png`)) === 'downloaded') msg.value = '已經下載了。'
    buzz('good')
  } catch (e) {
    if (e?.name !== 'AbortError') msg.value = '存不起來，可以先截圖。'
  } finally {
    busy.value = false
  }
}

// ---------- 開始和收拾 ----------
let ro = null
let mo = null
let prev = ''
let gone = false
onMounted(async () => {
  if (!open.value) return
  prev = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  root.value.focus({ preventScroll: true })
  import('@/data/timetable.json').then((m) => (timetable.value = m.default)).catch(() => {})
  readInks()
  const g = await loadGlyph(info.value.days.length)
  if (gone) return
  glyph = g
  painter = createPainter(canvas.value)
  canvas.value = root.value.querySelector('.beads') // 沒有 WebGL 時畫布會換一張
  build()
  if (freeze != null) intro = 1
  ready.value = true
  repaint()
  raf = requestAnimationFrame(loop)
  ro = new ResizeObserver(build)
  ro.observe(root.value)
  mo = new MutationObserver(() => (readInks(), build(), repaint()))
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})
// 登入狀態、彩蛋、課表是慢慢讀到的：讀到就重排（上課天數變了，數字的形狀也要重算）
watch(info, async (i, old) => {
  if (!glyph) return
  if (i.days.length !== old.days.length) glyph = await loadGlyph(i.days.length)
  build()
})
watch(
  () => state.user?.uid,
  async (uid) => {
    if (!uid) return void (cloud.value = {})
    cloud.value = Object.fromEntries(await Promise.all(BOARDS.map(async (b) => [b.id, await cloudBest(b.id)])))
  },
  { immediate: true }
)
onBeforeUnmount(() => {
  gone = true
  cancelAnimationFrame(raf)
  ro?.disconnect()
  mo?.disconnect()
  window.removeEventListener('keydown', onKey)
  document.documentElement.style.overflow = prev
  // 換頁動畫還要用到最後一格畫面，晚一點再收
  setTimeout(() => painter?.dispose(), 900)
})
const tone = computed(() => (['cover', 'subject', 'games'].includes(ids.value[page.value]) ? 'on-deep' : ''))
const spot = (p) => ({ left: `${p.x}px`, top: `${p.y}px` })
const cardBox = computed(() => geo.value && { left: `${geo.value.card.x}px`, top: `${geo.value.card.y}px`, width: `${geo.value.card.w}px`, height: `${geo.value.card.h}px` })
</script>

<template>
  <main v-if="!open" class="page shut">
    <div class="container">
      <h1>學期回顧</h1>
      <p>{{ term.end.getMonth() + 1 }}/{{ term.end.getDate() }} 中午打開，考完最後一科再來看。</p>
      <RouterLink to="/" class="btn">回首頁</RouterLink>
    </div>
  </main>
  <main
    v-else
    ref="root"
    class="page recap"
    :class="[tone, { wide: geo?.wide, ready }]"
    role="dialog"
    aria-modal="true"
    aria-label="學期回顧"
    tabindex="-1"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @wheel.passive="onWheel"
  >
    <!-- 分享圖的底在珠子下面：最後一頁珠子飛進圖裡，排成上面的數字 -->
    <div v-for="(id, i) in ids" :key="'l' + id" :ref="(el) => (layers[i] = el)" class="layer" :aria-hidden="page !== i">
      <canvas v-if="id === 'card'" :ref="(el) => (card = el)" class="card" :style="cardBox" role="img" :aria-label="`分享圖：${term.label}，學校上課 ${info.days.length} 天`"></canvas>
      <template v-else-if="id === 'path'">
        <p v-for="l in labels" :key="l.text" class="stop" :class="l.tone" :style="spot(l)">
          <b>{{ l.text }}</b><span class="num">{{ l.date }}</span>
        </p>
      </template>
      <template v-else-if="id === 'eggs'">
        <EggArt v-for="p in eggSpots" :id="p.id" :key="p.id" class="egg-in" :style="{ ...spot(p), width: `${p.w}px` }" />
      </template>
    </div>
    <canvas ref="canvas" class="beads" aria-hidden="true"></canvas>

    <section v-for="(id, i) in ids" :key="id" :ref="(el) => (sheets[i] = el)" class="sheet-in" :class="`is-${id}`" :inert="page !== i">
      <component :is="id === 'cover' ? 'h1' : 'h2'" class="title">{{ book.pages[id].title }}</component>
      <p v-if="id === 'cover' && who" class="who" data-no-i18n>{{ who }}</p>
      <p class="text">{{ book.pages[id].text }}</p>
      <button v-if="id === 'cover'" type="button" class="start" @click="go(1)">開始看</button>
      <div v-if="id === 'card'" class="acts">
        <label v-if="who" class="name"><span>放上名字和班級</span><input v-model="named" type="checkbox" class="switch" /></label>
        <button type="button" class="btn" :aria-busy="busy" @click="save">存成圖片</button>
        <p class="msg" role="status">{{ msg }}</p>
      </div>
    </section>

    <header class="top">
      <ol class="bars" aria-hidden="true"><li v-for="(id, i) in ids" :key="id" :class="{ on: i <= page }"></li></ol>
      <button type="button" class="round" aria-label="關閉" @click="leave"><AppIcon name="close" :size="22" /></button>
    </header>
    <nav class="turn" :class="{ 'sr-only': isMobileApp }" aria-label="換頁">
      <button type="button" class="round" aria-label="上一頁" :disabled="page === 0" @click="go(page - 1)"><AppIcon name="chevron-left" :size="22" /></button>
      <button type="button" class="round" aria-label="下一頁" :disabled="page === ids.length - 1" @click="go(page + 1)"><AppIcon name="chevron-right" :size="22" /></button>
    </nav>
  </main>
</template>

<style scoped>
.shut {
  padding-top: calc(var(--topnav-h) + 48px);
}
.shut h1 {
  font-size: 2.25rem;
  font-weight: 800;
}
.shut p {
  margin: 8px 0 22px;
  color: var(--ink-2);
}
.recap {
  --on: var(--ink);
  --on-2: var(--ink-2);
  --pill: rgb(84 72 140 / 0.12);
  position: fixed;
  inset: 0;
  z-index: 1100;
  overflow: hidden;
  padding-top: env(safe-area-inset-top);
  color: var(--on);
  background: var(--rc-violet);
  outline: none;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
:root[data-theme='dark'] .recap {
  --pill: rgb(255 255 255 / 0.14);
}
.sheet-in {
  --on: var(--ink);
  --on-2: var(--ink-2);
}
.recap.on-deep,
.is-cover,
.is-subject,
.is-games {
  --on: var(--rc-white);
  --on-2: rgb(255 255 255 / 0.86);
  --pill: rgb(255 255 255 / 0.2);
}
.beads,
.layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.sheet-in {
  position: absolute;
  top: calc(env(safe-area-inset-top) + 76px);
  left: 24px;
  right: 24px;
  color: var(--on);
  will-change: transform, opacity;
}
.sheet-in,
.layer {
  opacity: 0;
  visibility: hidden;
}
.title {
  margin: 0;
  font-size: clamp(2rem, 9.4vw, 2.75rem);
  font-weight: 800;
  line-height: 1.16;
  letter-spacing: -0.015em;
  text-wrap: balance;
}
.text {
  margin: 10px 0 0;
  max-width: 24em;
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--on-2);
  text-wrap: balance;
}
/* 封面：字在正中間，珠子繞著它 */
.is-cover {
  top: 50%;
  display: grid;
  justify-items: center;
  margin-top: -118px;
  text-align: center;
}
.is-cover .title {
  font-size: clamp(2.75rem, 13vw, 5rem);
}
.is-cover .text {
  margin-top: 4px;
}
.who {
  margin: 10px 0 0;
  font-size: 1.125rem;
  font-weight: 700;
}
.start {
  min-height: 48px;
  margin-top: 24px;
  padding: 0 28px;
  border: 0;
  border-radius: 24px;
  font-weight: 700;
  color: var(--rc-violet);
  background: var(--rc-white);
  transition: transform 160ms var(--ease-out);
}
.start:active,
.round:active:not(:disabled) {
  transform: scale(0.95);
}
/* 路上的字：在珠子下面，日期小一號 */
.stop {
  position: absolute;
  display: grid;
  justify-items: center;
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.25;
  white-space: nowrap;
  color: var(--ink);
  transform: translateX(-50%);
}
.stop b {
  font-weight: 700;
}
.stop span {
  font-size: 0.75rem;
  color: var(--ink-2);
}
.wide .stop {
  font-size: 1rem;
}
.wide .stop span {
  font-size: 0.875rem;
}
.egg-in {
  position: absolute;
  transform: translate(-50%, -50%);
}
/* 分享圖 */
.card {
  position: absolute;
  border-radius: 24px;
  box-shadow: 0 24px 60px -18px rgb(20 14 44 / 0.45);
}
.is-card {
  top: auto;
  bottom: calc(env(safe-area-inset-bottom) + 14px);
}
.recap:not(.wide) .is-card :is(.title, .text) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.acts {
  display: grid;
  justify-items: center;
  gap: 10px;
}
.name {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  font-size: 1rem;
}
.acts .btn {
  min-height: 48px;
  min-width: 200px;
}
.msg {
  min-height: 1.5em;
  margin: 0;
  font-size: 0.875rem;
  color: var(--on-2);
}
/* 最上面：看到第幾頁、關閉 */
.top {
  position: absolute;
  top: calc(env(safe-area-inset-top) + 10px);
  left: 24px;
  right: 14px;
  display: flex;
  align-items: center;
  gap: 14px;
}
.bars {
  flex: 1;
  display: flex;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.bars li {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: currentColor;
  opacity: 0.24;
  transition: opacity var(--dur-2) ease;
}
.bars li.on {
  opacity: 1;
}
.round {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  color: inherit;
  background: var(--pill);
  -webkit-backdrop-filter: blur(12px) saturate(160%);
  backdrop-filter: blur(12px) saturate(160%);
  transition: transform 160ms var(--ease-out), opacity var(--dur-1) ease;
}
.top .round {
  background: none;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
.round:disabled {
  opacity: 0.3;
}
.turn {
  position: absolute;
  right: 40px;
  bottom: 32px;
  display: flex;
  gap: 10px;
}
/* 手機和窄視窗：最下面那一條留給分享圖的按鈕 */
.recap:not(.wide) .turn {
  right: 24px;
  bottom: calc(env(safe-area-inset-bottom) + 18px);
}
.recap:not(.wide):has(.is-card:not([inert])) .turn {
  visibility: hidden;
}
/* 電腦：字在左邊，珠子在右邊 */
.wide .top {
  left: max(56px, calc((100% - 1240px) / 2));
  right: max(44px, calc((100% - 1240px) / 2));
  top: 18px;
}
.wide .sheet-in:not(.is-cover) {
  top: 50%;
  left: max(56px, calc((100% - 1240px) / 2));
  right: auto;
  bottom: auto;
  width: 34%;
  translate: 0 -50%;
}
.wide .title {
  font-size: clamp(2.75rem, 4.6vw, 4.25rem);
}
.wide .is-cover {
  margin-top: -150px;
}
.wide .is-cover .title {
  font-size: clamp(4rem, 8vw, 7rem);
}
.wide .text {
  margin-top: 16px;
  font-size: 1.25rem;
}
.wide .acts {
  justify-items: start;
  margin-top: 24px;
}
.wide .turn {
  left: max(56px, calc((100% - 1240px) / 2));
  right: auto;
}
.recap :focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
</style>
