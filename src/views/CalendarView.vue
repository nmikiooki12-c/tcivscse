<script setup>
import { ref, computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import EventRow from '@/components/EventRow.vue'
import { events } from '@/data/mock'
import { EVENT_TYPES, EVENT_TYPE_KEYS } from '@/constants/types'
import { WEEKDAYS, startOfDay, isSameDay, eventCoversDay, formatFullDate, eventCountdown } from '@/utils/date'

const mode = ref('month') // 'month' | 'list'
const today = startOfDay(new Date())
const cursor = ref(new Date(today.getFullYear(), today.getMonth(), 1))
const selected = ref(today)

const monthLabel = computed(() => `${cursor.value.getFullYear()} 年 ${cursor.value.getMonth() + 1} 月`)

function shiftMonth(n) {
  cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1)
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
      types: EVENT_TYPE_KEYS.filter((t) => events.some((e) => e.type === t && eventCoversDay(e, date)))
    }
  })
})

// 本月摘要：先講結論
const monthEvents = computed(() => {
  const y = cursor.value.getFullYear()
  const m = cursor.value.getMonth()
  const monthStart = new Date(y, m, 1)
  const monthEnd = new Date(y, m + 1, 0)
  return events.filter((e) => startOfDay(e.start) <= monthEnd && startOfDay(e.end ?? e.start) >= monthStart)
})
const monthSummary = computed(() => {
  const parts = EVENT_TYPE_KEYS.map((t) => {
    const n = monthEvents.value.filter((e) => e.type === t).length
    return n ? { type: t, text: `${EVENT_TYPES[t].label} ${n}` } : null
  }).filter(Boolean)
  return parts
})

const selectedEvents = computed(() =>
  events.filter((e) => eventCoversDay(e, selected.value)).sort((a, b) => a.start - b.start)
)

// 清單：今天以後的事項，依月份分組
const listGroups = computed(() => {
  const groups = []
  events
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
    <h1 class="page-title">行事曆</h1>

    <div class="toolbar">
      <div class="segmented" role="tablist" aria-label="檢視方式">
        <button role="tab" :aria-selected="mode === 'month'" @click="mode = 'month'">月曆</button>
        <button role="tab" :aria-selected="mode === 'list'" @click="mode = 'list'">清單</button>
      </div>
    </div>

    <!-- 色塊說明 -->
    <ul class="legend list" aria-label="顏色說明">
      <li v-for="t in EVENT_TYPE_KEYS" :key="t">
        <span class="swatch" :class="`swatch--${EVENT_TYPES[t].tone}`"></span>{{ EVENT_TYPES[t].label }}
      </li>
    </ul>

    <template v-if="mode === 'month'">
      <section class="card month">
        <header class="month-head">
          <button class="icon-btn" aria-label="上個月" @click="shiftMonth(-1)"><AppIcon name="chevron-left" /></button>
          <div class="month-title">
            <h2 class="num">{{ monthLabel }}</h2>
            <p class="month-summary">
              <template v-if="monthSummary.length">
                <span v-for="p in monthSummary" :key="p.type" class="tag" :class="`tag--${EVENT_TYPES[p.type].tone}`">{{ p.text }}</span>
              </template>
              <span v-else class="muted">這個月沒有排定事項</span>
            </p>
          </div>
          <button class="icon-btn" aria-label="下個月" @click="shiftMonth(1)"><AppIcon name="chevron-right" /></button>
        </header>

        <div class="grid weekdays" aria-hidden="true">
          <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
        </div>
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
            <span class="dots">
              <span v-for="t in c.types" :key="t" class="dot" :class="`swatch--${EVENT_TYPES[t].tone}`"></span>
            </span>
          </button>
        </div>
        <button v-if="!isSameDay(cursor, new Date(today.getFullYear(), today.getMonth(), 1))" class="today-link" @click="goToday">回到今天</button>
      </section>

      <section class="section">
        <h2 class="section-title day-title num">{{ formatFullDate(selected) }}</h2>
        <ul v-if="selectedEvents.length" class="list card stack">
          <li v-for="e in selectedEvents" :key="e.id"><EventRow :event="e" /></li>
        </ul>
        <p v-else class="card empty">這天沒有事項</p>
      </section>
    </template>

    <template v-else>
      <section v-for="g in listGroups" :key="g.key" class="section">
        <h2 class="section-title group-title num">{{ g.key }}</h2>
        <ul class="list card stack">
          <li v-for="e in g.items" :key="e.id"><EventRow :event="e" /></li>
        </ul>
      </section>
      <p v-if="!listGroups.length" class="card empty section">接下來沒有排定的事項</p>
    </template>
  </main>
</template>

<style scoped>
.toolbar {
  margin: 8px 0 12px;
}

.legend {
  display: flex;
  gap: 16px;
  font-size: 0.8125rem;
  color: var(--ink-2);
  margin-bottom: 12px;
}
.legend li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 4px;
}
.swatch--exam { background: var(--exam); }
.swatch--activity { background: var(--activity); }
.swatch--holiday { background: var(--holiday); }

.month {
  padding: 12px 10px 10px;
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
.month-summary {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
  font-size: 0.8125rem;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--ink-2);
}
.icon-btn:hover {
  background: var(--surface-2);
}

.grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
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
  opacity: 0.5;
}
.day.is-today .day-num {
  color: var(--brand);
  font-weight: 800;
  box-shadow: inset 0 0 0 2px var(--brand);
}
.day.is-selected .day-num {
  background: var(--brand);
  color: var(--on-brand);
  font-weight: 700;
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

.day-title,
.group-title {
  margin-bottom: 10px;
}

.stack {
  overflow: hidden;
}
.stack li + li {
  border-top: 1px solid var(--line);
}
</style>
