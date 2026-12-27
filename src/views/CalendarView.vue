<script setup>
import { ref, computed, nextTick, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import CalendarSubscribe from '@/components/CalendarSubscribe.vue'
import EventList from '@/components/EventList.vue'
import EventPinSheet from '@/components/EventPinSheet.vue'
import { useEvents } from '@/stores/content'
import { EVENT_TYPES, EVENT_TYPE_KEYS } from '@/constants/types'
import { WEEKDAYS, startOfDay, isSameDay, eventCoversDay, formatFullDate, eventCountdown } from '@/utils/date'
import { xmasOn } from '@/constants/xmas'
import { siteNow } from '@/utils/siteNow'
import { reducedMotion } from '@/utils/motion'
import { tapFeel } from '@/utils/haptics'
import { launch } from '@/eggs/portal'

const { events, status } = useEvents()

const mode = ref('month') // 'month' | 'list'
const today = startOfDay(siteNow())
// 從首頁「這週」點某一天進來：/calendar?d=YYYY-MM-DD，直接選那一天
function dayFromQuery(q) {
  const m = typeof q === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(q)
  if (!m) return null
  const d = new Date(+m[1], +m[2] - 1, +m[3])
  return Number.isNaN(d.getTime()) || d.getDate() !== +m[3] ? null : d
}
const startDay = dayFromQuery(useRoute().query.d) || today
const cursor = ref(new Date(startDay.getFullYear(), startDay.getMonth(), 1))
const selected = ref(startDay)
// 點一個事項：打開面板，可以決定要不要放在首頁上方倒數
const picked = ref(null)
const pickOpen = ref(false)
function pick(e) {
  picked.value = e
  pickOpen.value = true
}

const monthLabel = computed(() => `${cursor.value.getFullYear()} 年 ${cursor.value.getMonth() + 1} 月`)

function shiftMonth(n) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1)
}
// 換月份：月曆往那個方向滑出去，新的月份從另一邊滑進來。手機可以直接左右滑月曆
const sheet = ref(null)
let sliding = false
async function slideMonth(n, from = 0) {
  const el = sheet.value
  if (!el || sliding || reducedMotion()) return shiftMonth(n)
  sliding = true
  const out = el.animate(
    [
      { transform: `translateX(${from}px)`, opacity: 1 },
      { transform: `translateX(${from - n * 44}px)`, opacity: 0 }
    ],
    { duration: 110, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' }
  )
  await out.finished.catch(() => {})
  shiftMonth(n)
  el.style.transform = ''
  await nextTick()
  out.cancel()
  el.animate(
    [
      { transform: `translateX(${n * 52}px)`, opacity: 0 },
      { transform: 'none', opacity: 1 }
    ],
    { duration: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
  )
  sliding = false
}
// 按住今天那一格一秒
let holdTimer = 0
let holdFrom = null
const holding = ref(false)
function holdStart(e) {
  if (e.button > 0 || !e.isPrimary || !e.target.closest('.is-today')) return
  holdEnd()
  const { clientX, clientY } = e
  // 今天那個圓點自己跳出來變成彈珠
  const dot = [...e.target.closest('.is-today').querySelectorAll('.day-num, .wday-num')].find((n) => n.offsetWidth)
  holding.value = true
  holdTimer = setTimeout(() => {
    swipe = null
    holdEnd()
    launch('roll', dot, 'ball')
  }, 1000)
  holdFrom = { x: clientX, y: clientY }
}
function holdMove(e) {
  if (holding.value && Math.hypot(e.clientX - holdFrom.x, e.clientY - holdFrom.y) > 10) holdEnd()
}
function holdEnd() {
  clearTimeout(holdTimer)
  holding.value = false
}
onBeforeUnmount(holdEnd)
// 手指左右滑：月曆跟著走，滑夠遠或甩得夠快就換月份，不夠就彈回來
let swipe = null
function swipeStart(e) {
  if (e.pointerType === 'mouse' || !e.isPrimary || sliding) return
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, on: false }
}
function swipeMove(e) {
  if (!swipe || e.pointerId !== swipe.id) return
  const dx = e.clientX - swipe.x
  if (!swipe.on) {
    if (Math.abs(dx) < 10) return
    if (Math.abs(dx) < Math.abs(e.clientY - swipe.y) * 1.2) return (swipe = null)
    swipe.on = true
  }
  swipe.dx = dx
  sheet.value.style.transform = `translateX(${dx * 0.7}px)`
}
function swipeEnd(e) {
  if (!swipe || e.pointerId !== swipe.id) return
  const s = swipe
  swipe = null
  if (!s.on) return
  const from = s.dx * 0.7
  const fast = Math.abs(s.dx) / Math.max(1, e.timeStamp - s.t) > 0.35
  if (e.type === 'pointerup' && (Math.abs(s.dx) > 70 || (fast && Math.abs(s.dx) > 24))) {
    tapFeel()
    return slideMonth(s.dx < 0 ? 1 : -1, from)
  }
  sheet.value.style.transform = ''
  sheet.value.animate([{ transform: `translateX(${from}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.34, 1.3, 0.5, 1)' })
}

function goToday() {
  cursor.value = new Date(today.getFullYear(), today.getMonth(), 1)
  selected.value = today
}

// 月曆格子：從該月第一天所在那週的星期日開始，補滿 6 週
const cells = computed(() => {
  const first = cursor.value
  const start = new Date(first)
  start.setDate(1 - first.getDay())
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    return {
      date,
      inMonth: date.getMonth() === first.getMonth(),
      isToday: isSameDay(date, today),
      types: EVENT_TYPE_KEYS.filter((t) => events.value.some((e) => e.type === t && eventCoversDay(e, date))),
      items: events.value.filter((e) => eventCoversDay(e, date)).sort((a, b) => a.start - b.start)
    }
  })
})

// 電腦版月曆（2026-12-17 新版 UI）：一週一列，跨好幾天的事項連成一條、標題只寫一次。
// 每週把事項排進「車道」（長的先排），最多三條，放不下的在那天下面寫「還有 N 件」。
const DAY_MS = 86400000
const weeks = computed(() => {
  const out = []
  for (let w = 0; w < 6; w++) {
    const days = cells.value.slice(w * 7, w * 7 + 7)
    if (w > 0 && !days.some((c) => c.inMonth)) break
    const ws = startOfDay(days[0].date).getTime()
    const we = startOfDay(days[6].date).getTime()
    const segs = events.value
      .map((e) => ({ e, s: startOfDay(e.start).getTime(), t: startOfDay(e.end ?? e.start).getTime() }))
      .filter((x) => x.t >= ws && x.s <= we)
      .map((x) => ({
        e: x.e,
        c0: Math.max(0, Math.round((x.s - ws) / DAY_MS)),
        c1: Math.min(6, Math.round((x.t - ws) / DAY_MS)),
        cl: x.s < ws,
        cr: x.t > we
      }))
      .sort((a, b) => b.c1 - b.c0 - (a.c1 - a.c0) || a.c0 - b.c0 || a.e.start - b.e.start)
    const lanes = []
    for (const g of segs) {
      let l = 0
      while (lanes[l] && lanes[l].some((o) => !(g.c1 < o.c0 || g.c0 > o.c1))) l++
      ;(lanes[l] = lanes[l] || []).push(g)
      g.lane = l
    }
    const hidden = [0, 0, 0, 0, 0, 0, 0]
    segs.filter((g) => g.lane > 2).forEach((g) => {
      for (let c = g.c0; c <= g.c1; c++) hidden[c]++
    })
    out.push({ key: ws, days, hidden, bars: segs.filter((g) => g.lane <= 2) })
  }
  return out
})

// 聖誕版：面板裡多一塊「放假那天也是聖誕節」
const nextHoliday = computed(() => {
  const e = events.value.filter((x) => x.type === 'holiday' && startOfDay(x.start) > today).sort((a, b) => a.start - b.start)[0]
  if (!e) return null
  const d = startOfDay(e.start)
  const n = Math.round((d - today) / DAY_MS)
  // 聖誕版（12/23–12/24）：下一個放假剛好是 12/25，寫「也是聖誕節」，旁邊一棵小聖誕樹。平常的放假看「接下來」就有
  if (xmasOn.value && d.getMonth() === 11 && d.getDate() === 25) return { xmas: true, label: `12/25（${WEEKDAYS[d.getDay()]}）${e.title}放假`, n }
  return null
})

// 右邊面板下半：選到那天之後的下一批事，點了跳到那天。月曆只看得到這個月，這裡一路排到後面幾個月
const following = computed(() => {
  const from = selected.value < today ? today : selected.value
  return events.value
    .filter((e) => startOfDay(e.start) > from)
    .sort((a, b) => a.start - b.start)
    .slice(0, 7)
    .map((e) => ({ id: e.id, title: e.title, tone: EVENT_TYPES[e.type].tone, start: e.start, md: `${e.start.getMonth() + 1}/${e.start.getDate()}`, text: eventCountdown(e).text }))
})
function goDay(d) {
  selected.value = startOfDay(d)
  cursor.value = new Date(d.getFullYear(), d.getMonth(), 1)
}

// 本月摘要：寫在月份旁邊，同時就是顏色說明
const monthEvents = computed(() => {
  const y = cursor.value.getFullYear()
  const m = cursor.value.getMonth()
  const monthStart = new Date(y, m, 1)
  const monthEnd = new Date(y, m + 1, 0)
  return events.value.filter((e) => startOfDay(e.start) <= monthEnd && startOfDay(e.end ?? e.start) >= monthStart)
})
// 放假用「天數」計算：數這個月有幾天被放假事項蓋到
function countHolidayDays(type) {
  const y = cursor.value.getFullYear()
  const m = cursor.value.getMonth()
  const last = new Date(y, m + 1, 0).getDate()
  let count = 0
  for (let d = 1; d <= last; d++) {
    const day = new Date(y, m, d)
    if (events.value.some((e) => e.type === type && eventCoversDay(e, day))) count++
  }
  return count
}

const monthSummary = computed(() => {
  const parts = EVENT_TYPE_KEYS.map((t) => {
    const n = monthEvents.value.filter((e) => e.type === t).length
    const unit = { exam: '場考試', activity: '個活動', holiday: '天放假' }[t]
    const days = t === 'holiday' ? countHolidayDays(t) : n
    return n ? { type: t, text: `${days} ${unit}` } : null
  }).filter(Boolean)
  return parts
})

const selectedEvents = computed(() =>
  events.value.filter((e) => eventCoversDay(e, selected.value)).sort((a, b) => a.start - b.start)
)

// 清單：今天以後的事項，依月份分組
const listGroups = computed(() => {
  const groups = []
  events.value
    .filter((e) => eventCountdown(e).state !== 'past')
    .sort((a, b) => a.start - b.start)
    .forEach((e) => {
      const key = `${e.start.getFullYear()} 年 ${e.start.getMonth() + 1} 月`
      let g = groups.find((x) => x.key === key)
      if (!g) groups.push((g = { key, items: [] }))
      g.items.push(e)
    })
  return groups
})
</script>

<template>
  <main class="page">
    <PageHero title="行事曆">
      <p class="hero-lead">
        <template v-if="status === 'loading'">讀取行事曆中…</template>
        <template v-else-if="status === 'error'">行事曆讀取失敗，請重新整理再試一次</template>
        <template v-else>點一天看那天有什麼事，點一個事項可以放到首頁倒數。</template>
      </p>
    </PageHero>

    <div class="sheet">
    <div v-reveal class="toolbar">
      <div class="segmented" role="tablist" aria-label="檢視方式">
        <button role="tab" :aria-selected="mode === 'month'" @click="mode = 'month'">月曆</button>
        <button role="tab" :aria-selected="mode === 'list'" @click="mode = 'list'">清單</button>
      </div>

      <div class="toolbar-end">
      <CalendarSubscribe />
      </div>
    </div>

    <Transition name="swap" mode="out-in">
    <div v-if="mode === 'month'" key="month" class="cal-layout">
      <section v-reveal class="month">
        <header class="month-head">
          <button class="icon-btn glass-btn glass" aria-label="上個月" @click="slideMonth(-1)"><AppIcon name="chevron-left" /></button>
          <div class="month-title">
            <h2 class="num">{{ monthLabel }}</h2>
            <ul v-if="monthSummary.length" class="month-sum">
              <li v-for="p in monthSummary" :key="p.type"><span class="dot" :class="`dot--${EVENT_TYPES[p.type].tone}`"></span>{{ p.text }}</li>
            </ul>
            <p v-else-if="status !== 'loading' && status !== 'error'" class="month-sum">{{ cursor.getMonth() + 1 }} 月沒有排定的事</p>
          </div>
          <button class="icon-btn glass-btn glass" aria-label="下個月" @click="slideMonth(1)"><AppIcon name="chevron-right" /></button>
        </header>

        <div class="grid weekdays" aria-hidden="true">
          <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
        </div>
        <div
          ref="sheet"
          class="month-sheet"
          :class="{ 'is-holding': holding }"
          @pointerdown="(swipeStart($event), holdStart($event))"
          @pointermove="(swipeMove($event), holdMove($event))"
          @pointerup="(swipeEnd($event), holdEnd())"
          @pointercancel="(swipeEnd($event), holdEnd())"
          @pointerleave="holdEnd"
          @contextmenu="holding && $event.preventDefault()"
        >
        <div class="grid days">
          <button
            v-for="c in cells"
            :key="c.date.getTime()"
            class="day"
            :class="{ 'is-out': !c.inMonth, 'is-today': c.isToday, 'is-selected': isSameDay(c.date, selected) }"
            :aria-label="`${c.date.getMonth() + 1} 月 ${c.date.getDate()} 日${c.types.length ? '，有' + c.types.map((t) => EVENT_TYPES[t].label).join('、') : ''}`"
            :aria-pressed="isSameDay(c.date, selected)"
            @click="selected = c.date"
          >
            <span class="day-num num">{{ c.date.getDate() }}</span>
            <!-- 手機：圓點；電腦：直接寫事項名稱 -->
            <span class="dots">
              <span v-for="t in c.types" :key="t" class="dot" :class="`swatch--${EVENT_TYPES[t].tone}`"></span>
            </span>
            <span class="day-items">
              <span v-for="e in c.items.slice(0, 2)" :key="e.id" class="day-item" :class="`day-item--${EVENT_TYPES[e.type].tone}`">{{ e.title }}</span>
              <span v-if="c.items.length > 2" class="day-more">還有 {{ c.items.length - 2 }} 件</span>
            </span>
          </button>
        </div>
        <!-- 電腦版：一週一列，跨天的事項連成一條 -->
        <div class="weeks">
          <div v-for="w in weeks" :key="w.key" class="week">
            <button
              v-for="(c, ci) in w.days"
              :key="c.date.getTime()"
              type="button"
              class="wday"
              :class="{ 'is-out': !c.inMonth, 'is-today': c.isToday, 'is-selected': isSameDay(c.date, selected), 'is-off': c.types.includes('holiday') }"
              :style="{ gridColumn: ci + 1 }"
              :aria-label="`${c.date.getMonth() + 1} 月 ${c.date.getDate()} 日${c.items.length ? '，' + c.items.map((e) => e.title).join('、') : ''}`"
              :aria-pressed="isSameDay(c.date, selected)"
              @click="selected = c.date"
            >
              <span class="wday-num num">{{ c.date.getDate() }}</span>
              <span v-if="w.hidden[ci]" class="wday-more">還有 {{ w.hidden[ci] }} 件</span>
            </button>
            <button
              v-for="b in w.bars"
              :key="b.e.id + '-' + w.key"
              type="button"
              class="bar"
              :class="[`bar--${EVENT_TYPES[b.e.type].tone}`, { 'cont-l': b.cl, 'cont-r': b.cr, 'is-span': b.c1 > b.c0 || b.cl || b.cr }]"
              :style="{ gridColumn: `${b.c0 + 1} / ${b.c1 + 2}`, gridRow: b.lane + 2 }"
              :title="b.e.title"
              tabindex="-1"
              aria-hidden="true"
              @click="pick(b.e)"
            >
              <span class="bar-text">{{ b.e.title }}</span>
            </button>
          </div>
        </div>
        </div>
        <button v-if="!isSameDay(cursor, new Date(today.getFullYear(), today.getMonth(), 1))" class="today-link" @click="goToday">回到今天</button>
      </section>

      <aside v-reveal="120" class="day-panel glass" aria-live="polite">
        <div class="section-head">
          <h2 class="section-title num">{{ formatFullDate(selected) }}</h2>
        </div>
        <Transition name="swap" mode="out-in">
          <EventList v-if="selectedEvents.length" :key="selected.getTime()" :events="selectedEvents" pinnable @pick="pick" />
          <p v-else :key="`empty-${selected.getTime()}`" class="empty">這天沒有事項</p>
        </Transition>
        <div v-if="nextHoliday?.xmas" class="next-off is-xmas">
          <svg width="28" height="32" viewBox="0 0 12 14" aria-hidden="true">
            <path d="M6 0l3 4H7.5L10 8H8l3 4H1l3-4H2l2.5-4H3z" class="tree" />
            <rect x="5" y="12" width="2" height="2" class="trunk" />
            <circle cx="6" cy="1" r="1.2" class="star" />
          </svg>
          <div>
            <span>{{ nextHoliday.label }}</span>
            <b>也是聖誕節，還有 <span class="num xmas-n">{{ nextHoliday.n }}</span> 天</b>
          </div>
        </div>
        <div v-if="following.length" class="after">
          <h3 class="after-title">接下來</h3>
          <ul class="after-list">
            <li v-for="f in following" :key="f.id">
              <button type="button" class="after-row" @click="goDay(f.start)">
                <span class="after-date num">{{ f.md }}</span>
                <span class="after-name"><span class="dot" :class="`dot--${f.tone}`"></span><span>{{ f.title }}</span></span>
                <span class="after-days num">{{ f.text }}</span>
              </button>
            </li>
          </ul>
        </div>
      </aside>
    </div>

    <div v-else key="list" class="list-groups">
      <p v-if="listGroups.length" class="pin-hint">點一個事項，可以放到首頁上方倒數</p>
      <section v-for="(g, i) in listGroups" :key="g.key" v-reveal="(i % 6) * 60">
        <div class="section-head">
          <h2 class="section-title num">{{ g.key }}</h2>
        </div>
        <EventList :events="g.items" pinnable @pick="pick" />
      </section>
      <p v-if="!listGroups.length" class="empty">接下來沒有排定的事項</p>
    </div>
    </Transition>
    </div>
    <EventPinSheet :open="pickOpen" :event="picked" @close="pickOpen = false" />
  </main>
</template>

<style scoped>
.pin-hint {
  margin: 8px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.list-groups > .pin-hint {
  margin: 0 0 4px;
}
/* 月份旁邊：這個月有幾場考試、幾個活動、幾天放假。點的顏色跟月曆裡一樣，不用另外一排顏色說明 */
.month-sum {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px 16px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.month-sum li {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 20px;
}

.toolbar-end {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
}
.swatch--exam { background: var(--exam); }
.swatch--activity { background: var(--activity); }
.swatch--holiday { background: var(--holiday); }

.month {
  padding: 4px 0 0;
}
.month-head {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 8px;
}
.month-title {
  flex: 1;
  text-align: center;
}
.month-title h2 {
  font-size: 1.125rem;
  font-weight: 700;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  color: var(--ink-2);
}
.icon-btn {
  transition: background var(--dur-1), color var(--dur-1);
}
@media (hover: hover) and (pointer: fine) {
  .icon-btn:hover {
    color: var(--ink);
  }
}

.grid {
  display: grid;
  /* minmax(0, 1fr)：七欄一樣寬，不會被長的事項名稱撐開 */
  grid-template-columns: repeat(7, minmax(0, 1fr));
}
.weekdays span {
  text-align: center;
  font-size: 0.75rem;
  color: var(--ink-3);
  padding: 4px 0;
}
.day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 0 8px;
  min-height: 48px;
  border: 0;
  border-radius: 12px;
  background: transparent;
}
.day-num {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 0.9375rem;
}
.day.is-out {
  color: var(--ink-3);
}
.day.is-today .day-num {
  color: var(--brand-ink);
  font-weight: 800;
  background: rgb(var(--brand-rgb) / 0.14);
}
.day.is-selected .day-num {
  background: var(--brand-fill);
  color: var(--on-brand);
  font-weight: 700;
}
/* 按住今天：圓點慢慢變大，像要滾出去 */
.is-today :is(.day-num, .wday-num) {
  transition: transform 260ms var(--ease-out);
}
.is-holding .is-today :is(.day-num, .wday-num) {
  transform: scale(1.35);
  transition: transform 1s var(--ease-in-out);
}
.month-sheet {
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
.dots {
  display: flex;
  gap: 3px;
  height: 6px;
}
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.day-items {
  display: none;
}

/* ---------- 電腦版：大月曆 + 右側當天事項 ---------- */
.cal-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 32px;
}
.list-groups {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 36px;
}
@media (min-width: 900px) {
  .cal-layout {
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: 48px;
    align-items: start;
  }
  .day-panel {
    position: sticky;
    top: calc(var(--topnav-h) + 24px);
  }
  .list-groups {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 40px 56px;
  }

  .month-head {
    justify-content: flex-start;
    gap: 8px;
    margin-bottom: 16px;
  }
  .month-title {
    flex: none;
    order: -1;
    margin-right: auto;
    text-align: left;
  }
  .month-title h2 {
    font-size: 1.75rem;
    font-weight: 800;
    letter-spacing: -0.01em;
  }
  .month-title {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 24px;
  }
  .month-sum {
    margin: 0;
    font-size: 0.9375rem;
  }
  .weekdays span {
    text-align: left;
    padding: 6px 10px;
  }
  /* 像紙本月曆：只有格線，沒有外框圓角 */
  .days {
    border-top: 2px solid var(--ink);
  }
  .day {
    align-items: stretch;
    gap: 4px;
    min-height: 108px;
    padding: 8px;
    border-radius: 0;
    border-bottom: 1px solid var(--line);
    text-align: left;
    position: relative;
    isolation: isolate;
  }
  .day:not(:nth-child(7n)) {
    border-right: 1px solid var(--line);
  }
  /* 滑過、選到的那天：格子裡面一塊圓角底色（格線不動），選到時微微放大一下 */
  .day::before {
    content: '';
    position: absolute;
    inset: 4px;
    z-index: -1;
    border-radius: 12px;
    background: var(--surface-2);
    opacity: 0;
    transform: scale(0.96);
    transition: opacity 180ms var(--ease-out), transform 220ms var(--ease-out), background-color 180ms;
  }
  .day.is-selected::before {
    background: var(--brand-soft);
    opacity: 1;
    transform: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .day:hover::before {
      opacity: 1;
      transform: none;
    }
  }
  .day-num {
    width: 28px;
    height: 28px;
    font-size: 0.875rem;
  }
  .dots {
    display: none;
  }
  .day-items {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  /* 事項：一顆類型顏色的點＋文字，不用色塊 */
  .day-item {
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.5;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .day-item--exam { --tone: var(--exam); }
  .day-item--activity { --tone: var(--activity); }
  .day-item--holiday { --tone: var(--holiday); }
  .day-more {
    padding-left: 7px;
    font-size: 0.6875rem;
    color: var(--ink-3);
  }
}

/* 左右滑換月份：上下捲頁面照常交給瀏覽器 */
.month-sheet {
  touch-action: pan-y;
}

/* ---------- 電腦版：一週一列（新版 UI） ---------- */
.weeks {
  display: none;
}
@media (min-width: 900px) {
  :root:not(.m-app) .days {
    display: none;
  }
  :root:not(.m-app) .weeks {
    display: block;
    border-top: 1.5px solid var(--ink);
  }
  :root:not(.m-app) .weekdays {
    border-bottom: 0;
  }
}
.week {
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  grid-template-rows: 38px repeat(3, 26px) 24px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--line);
}
.wday {
  position: relative;
  grid-row: 1 / 6;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-start;
  padding: 8px 10px 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  isolation: isolate;
}
.wday:not(:first-child) {
  border-left: 1px solid var(--line);
}
.wday::before {
  content: '';
  position: absolute;
  inset: 2px;
  z-index: -1;
  border-radius: 20px;
  background: var(--surface-2);
  opacity: 0;
  transform: scale(0.96);
  transition: opacity 180ms var(--ease-out), transform 220ms var(--ease-out), background-color 180ms;
}
.wday.is-today::before {
  background: rgb(var(--brand-rgb) / 0.07);
  opacity: 1;
  transform: none;
}
.wday.is-selected::before {
  background: var(--brand-soft);
  opacity: 1;
  transform: none;
}
@media (hover: hover) and (pointer: fine) {
  .wday:hover::before {
    opacity: 1;
    transform: none;
  }
}
.wday.is-out .wday-num {
  font-weight: 500;
  color: var(--ink-3);
}
.wday-num {
  font-size: 0.9375rem;
  font-weight: 700;
}
.is-today .wday-num {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  margin: -2px 0 0 -4px;
  border-radius: 50%;
  background: var(--brand-fill);
  color: var(--on-brand);
  font-size: 0.8125rem;
}
.wday-more {
  padding-bottom: 2px;
  font-size: 0.6875rem;
  color: var(--ink-3);
}
/* 放假那天的日期用放假的顏色，跟紙本月曆一樣一眼看得到 */
.wday.is-off:not(.is-today) .wday-num {
  color: var(--holiday);
}
/* 事項：沒有底色。一天的事是一顆點＋名稱；跨好幾天的，名稱下面一條實線從第一天畫到最後一天，
 * 頭尾是圓的，接到上一週或下一週的那頭是平的 */
.bar {
  position: relative;
  z-index: 1;
  height: 24px;
  margin: 1px 6px;
  padding: 0 4px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 22px;
  text-align: left;
  cursor: pointer;
  transition: transform 0.16s var(--ease-out), color 0.16s ease;
}
.bar-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bar:not(.is-span) .bar-text::before,
.day-item::before {
  content: '';
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 6px;
  border-radius: 50%;
  background: var(--tone);
  vertical-align: 0.06em;
}
.bar.is-span::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 3px;
  border-radius: 99px;
  background: var(--tone);
}
.bar.cont-l {
  margin-left: 0;
  padding-left: 10px;
}
.bar.cont-l::after {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
}
.bar.cont-r {
  margin-right: 0;
}
.bar.cont-r::after {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
.bar:active {
  transform: scale(0.98);
}
@media (hover: hover) and (pointer: fine) {
  .bar:hover {
    color: var(--tone);
  }
}
.bar--exam { --tone: var(--exam); }
.bar--activity { --tone: var(--activity); }
.bar--holiday { --tone: var(--holiday); }

/* 選到那天的面板：一片玻璃卡 */
.day-panel.glass {
  padding: 18px;
  border-radius: 28px;
}
@media (min-width: 900px) {
  :root:not(.m-app) .day-panel {
    padding: 22px;
  }
  :root:not(.m-app) .day-panel .section-head {
    border: 0;
    padding: 0;
  }
  :root:not(.m-app) .day-panel .section-head::before {
    display: none;
  }
  :root:not(.m-app) .day-panel .section-title {
    font-size: 1.25rem;
  }
  /* 設計稿：月曆／清單、訂閱放在頁名那一排的右邊 */
  :root:not(.m-app) .toolbar {
    position: relative;
    z-index: 1;
    justify-content: flex-end;
    gap: 14px;
    margin: -66px 0 28px auto;
    width: max-content;
  }
  /* 月曆／清單和「訂閱到手機」並排要對齊：同一條中線、一樣高（46px，跟切換鈕一樣）。
   * 訂閱鈕本來的 margin-bottom 在電腦版會讓它比切換鈕高 8px，拿掉 */
  :root:not(.m-app) .toolbar,
  :root:not(.m-app) .toolbar-end {
    align-items: center;
  }
  :root:not(.m-app) .toolbar :deep(.sub-btn) {
    min-height: 46px;
    margin-bottom: 0;
  }
  /* 選到那天的事項：面板裡不再放小卡，直接列出來 */
  :root:not(.m-app) .day-panel :deep(.entries > li:last-child .entry) {
    border-bottom: 0;
  }
  :root:not(.m-app) .month-head {
    margin-bottom: 14px;
  }
}
.next-off {
  display: grid;
  gap: 2px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  font-size: 0.8125rem;
  color: var(--ink-2);
}
/* 接下來：日期一欄、名稱一欄、還有幾天靠右，點了月曆跳到那天 */
.after {
  margin-top: 18px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
.after-title {
  margin: 0 0 6px;
  font-size: 1rem;
  font-weight: 800;
}
.after-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.after-row {
  display: grid;
  grid-template-columns: 3em minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 10px 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: color 0.16s ease, transform 0.16s var(--ease-out);
}
.after-row:active {
  transform: scale(0.98);
}
.after-date,
.after-days {
  font-size: 0.875rem;
  color: var(--ink-3);
}
.after-name {
  display: grid;
  grid-template-columns: 7px minmax(0, 1fr);
  gap: 9px;
  align-items: baseline;
  font-weight: 600;
}
.after-name .dot {
  width: 7px;
  height: 7px;
  transform: translateY(-2px);
}
@media (hover: hover) and (pointer: fine) {
  .after-row:hover {
    color: var(--brand);
  }
}
.next-off b {
  font-size: 0.9375rem;
  color: var(--ink);
}
.next-off.is-xmas {
  display: flex;
  align-items: center;
  gap: 12px;
}
.next-off.is-xmas > div {
  display: grid;
  gap: 2px;
}
.next-off .tree {
  fill: var(--xmas-pine);
}
.next-off .trunk {
  fill: var(--xmas-trunk);
}
.next-off .star {
  fill: var(--xmas-gold);
}
.next-off .xmas-n {
  color: var(--brand);
}
.m-app .next-off,
.m-app .after {
  display: none;
}

.today-link {
  display: block;
  margin: 6px auto 0;
  border: 0;
  background: none;
  color: var(--brand);
  font-weight: 600;
  font-size: 0.875rem;
  padding: 6px 12px;
}


/* 月曆旁邊放不下時（視窗窄，或側邊欄展開）：當天事項移到月曆下面，不要疊在一起 */
@media (min-width: 900px) and (max-width: 1039.98px) {
  .cal-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .day-panel {
    position: static;
  }
}
@media (min-width: 1100px) and (max-width: 1279.98px) {
  :root.side-open:not(.m-app) .cal-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  :root.side-open:not(.m-app) .day-panel {
    position: static;
  }
}
</style>
