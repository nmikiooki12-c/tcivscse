<script setup>
// 電腦版首頁的時間軸卡片：往後 60 天，左右捲動看更後面。
// 上面一排是日期（月初標月份、週末淡一點、今天一個紫點），下面事項像小膠囊掛在那一天，
// 一條細線連回日期。膠囊用字數估寬度，排在放得下的那一排（最多 4 排），放不下就不畫
// （近期事項和行事曆裡都看得到）。手機版還是用 ScrollRail（釘住捲動的那條）。
import { computed } from 'vue'
import { EVENT_TYPES } from '@/constants/types'
import { formatRange, daysUntil, startOfDay, eventCountdown } from '@/utils/date'
import { siteNow } from '@/utils/siteNow'

const props = defineProps({
  events: { type: Array, required: true },
  days: { type: Number, default: 60 }
})

const DAY = 31 // 一天幾 px
const ROWS = 4
const today = startOfDay(siteNow())
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const ticks = computed(() =>
  Array.from({ length: props.days + 1 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    return { i, date: d.getDate(), month: d.getMonth() + 1, weekend: d.getDay() === 0 || d.getDay() === 6, first: d.getDate() === 1 }
  })
)

const pills = computed(() => {
  const ends = Array(ROWS).fill(-Infinity)
  return props.events
    .map((e) => ({ e, idx: Math.max(0, daysUntil(e.start)) }))
    .filter((f) => f.idx <= props.days && eventCountdown(f.e).state !== 'past')
    .sort((a, b) => a.idx - b.idx)
    .map(({ e, idx }) => {
      const x = idx * DAY + 4
      const w = Math.min(220, [...e.title].length * 13) + 34
      const row = ends.findIndex((end) => x - end >= 10)
      if (row < 0) return null
      ends[row] = x + w
      const d = new Date(today)
      d.setDate(today.getDate() + idx)
      return { id: e.id, idx, row, title: e.title, tip: { title: e.title, rows: [['日期', formatRange(e.start, e.end)], ['類型', EVENT_TYPES[e.type].label]], note: idx ? `還有 ${idx} 天` : '就是今天' }, tone: EVENT_TYPES[e.type].tone, day: ymd(d) }
    })
    .filter(Boolean)
})
</script>

<template>
  <section class="tl" aria-labelledby="tl-title">
    <div class="container">
      <div class="tl-head">
        <div>
          <h2 id="tl-title" class="tl-title">往後 {{ days }} 天</h2>
        </div>
        <RouterLink to="/calendar" class="section-link">完整行事曆</RouterLink>
      </div>
      <div class="tl-card glass">
        <div class="tl-scroll" tabindex="0" aria-label="往後 60 天的事項，可以左右捲動">
          <div class="tl-track" :style="{ '--day': `${DAY}px`, width: `${DAY * (days + 1) + 24}px` }">
            <ol class="tl-ticks" aria-hidden="true">
              <li v-for="t in ticks" :key="t.i" class="tl-tick" :class="{ 'is-weekend': t.weekend, 'is-today': t.i === 0 }" :style="{ '--i': t.i }">
                <span v-if="t.first || t.i === 0" class="tl-month num">{{ t.month }} 月</span>
                <span class="tl-date num">{{ t.date }}</span>
              </li>
            </ol>
            <span class="tl-axis" aria-hidden="true"></span>
            <span class="tl-now" aria-hidden="true"></span>
            <ol class="tl-pills">
              <li v-for="p in pills" :key="p.id" class="tl-pill" :class="`tone-${p.tone}`" :style="{ '--i': p.idx, '--row': p.row }">
                <RouterLink :to="{ path: '/calendar', query: { d: p.day } }" v-tip="p.tip" class="tl-link">
                  <span class="dot" :class="`dot--${p.tone}`"></span><span class="tl-name">{{ p.title }}</span>
                </RouterLink>
              </li>
            </ol>
          </div>
        </div>
        <p class="tl-legend">
          左右捲動看更後面・<span><span class="dot dot--exam"></span>考試</span><span><span class="dot dot--activity"></span>活動</span><span><span class="dot dot--holiday"></span>放假</span>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tl {
  padding: 24px 0 8px;
}
.tl-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}
.tl-title {
  margin-top: 4px;
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.tl-card {
  padding: 20px 0 16px;
  border-radius: 32px;
}
.tl-scroll {
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 48px), transparent);
  mask-image: linear-gradient(90deg, #000 calc(100% - 48px), transparent);
}
.tl-scroll::-webkit-scrollbar {
  display: none;
}
.tl-scroll:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: -2px;
}
.tl-track {
  position: relative;
  height: calc(56px + 4 * 40px + 12px);
  margin-left: 24px;
}
.tl-ticks {
  position: absolute;
  inset: 0 0 auto 0;
  height: 44px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tl-tick {
  position: absolute;
  left: calc(var(--i) * var(--day));
  bottom: 0;
  width: var(--day);
  text-align: center;
}
.tl-date {
  display: block;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--ink-2);
}
.tl-tick.is-weekend .tl-date {
  color: var(--ink-3);
  font-weight: 500;
}
.tl-tick.is-today .tl-date {
  color: var(--brand);
  font-weight: 800;
}
.tl-month {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 20px;
  font-size: 0.75rem;
  font-weight: 800;
  color: var(--brand);
  white-space: nowrap;
}
.tl-axis {
  position: absolute;
  left: 0;
  right: 0;
  top: 52px;
  height: 1px;
  background: var(--line);
}
.tl-now {
  position: absolute;
  top: 46px;
  left: calc(var(--day) / 2 - 7px);
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--brand);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--brand) 22%, transparent);
}
.tl-pills {
  margin: 0;
  padding: 0;
  list-style: none;
}
.tl-pill {
  position: absolute;
  left: calc(var(--i) * var(--day) + 4px);
  top: calc(68px + var(--row) * 40px);
}
/* 細線從日期接到膠囊 */
.tl-pill::before {
  content: '';
  position: absolute;
  left: calc(var(--day) / 2 - 5px);
  bottom: 100%;
  width: 1.5px;
  height: calc(16px + var(--row) * 40px);
  background: var(--line-strong);
  opacity: 0.6;
}
.tl-link {
  position: relative;
  z-index: 1; /* 蓋住後面幾天往下拉的細線 */
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: 254px;
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--surface);
  box-shadow: 0 0 0 1px var(--line), 0 2px 8px rgba(0, 0, 0, 0.04);
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  transition: transform 0.16s var(--ease-out);
}
.tl-name {
  overflow: hidden;
  text-overflow: ellipsis;
}
.tl-link:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  .tl-link:hover {
    box-shadow: 0 0 0 1.5px var(--brand), 0 2px 8px rgba(0, 0, 0, 0.06);
  }
}
.tl-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 8px 24px 0;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.tl-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
@media (max-width: 899.98px) {
  .tl-title {
    font-size: 1.375rem;
  }
  .tl-card {
    border-radius: 28px;
  }
  .tl-track {
    margin-left: 16px;
  }
}
</style>
