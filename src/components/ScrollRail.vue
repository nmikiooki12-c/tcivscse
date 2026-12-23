<script setup>
// 釘住畫面的橫向時間軸：往下捲時，接下來 60 天的時間軸往左移（往下捲＝時間往後走）。
// 每天一格刻度，月初標月份，週末刻度淡一點；事項像旗子插在那一天，標「剩幾天」。
// 「減少動態效果」打開時不釘住，改成可以左右滑的一條。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useScrollScene } from '@/composables/useScrollScene'
import { EVENT_TYPES } from '@/constants/types'
import { daysUntil, startOfDay, eventCountdown } from '@/utils/date'

const props = defineProps({
  events: { type: Array, required: true },
  days: { type: Number, default: 60 }
})

const root = ref(null)
const stage = ref(null)
const track = ref(null)
const { reduced, refresh } = useScrollScene(root)

const DAY = ref(30) // 一天幾 px（手機窄一點）
const shift = ref(0) // 時間軸總共要往左移多少

const today = startOfDay(new Date())
const ticks = computed(() =>
  Array.from({ length: props.days + 1 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    return { i, date: d.getDate(), month: d.getMonth() + 1, weekend: d.getDay() === 0 || d.getDay() === 6, first: d.getDate() === 1 }
  })
)

// 旗子：用像素估每面旗子多寬（標題一行、太長就截掉），找一排放得下、不會跟前一面重疊的；
// 都放不下就放在最空的那排，標題再縮短到剛好不重疊；連縮短都放不下（同幾天擠太多件）就不畫這面旗子，
// 那件事在首頁的近期事項和行事曆裡還是看得到。都是 4 排。
const narrow = ref(false)
const flags = computed(() => {
  const ROWS = 4
  const FONT = narrow.value ? 15 : 16 // 標題字級（px）
  const MAX = narrow.value ? 150 : 208 // 標題最寬
  const GAP = 14
  const ends = Array(ROWS).fill(-Infinity)
  return props.events
    .map((e) => ({ e, idx: Math.max(0, daysUntil(e.start)) }))
    .filter((f) => f.idx <= props.days && eventCountdown(f.e).state !== 'past')
    .sort((a, b) => a.idx - b.idx)
    .map(({ e, idx }) => {
      const start = idx * DAY.value
      const want = Math.min(MAX, [...e.title].length * FONT) + 12 // 12 = 左邊細線＋間距
      let row = ends.findIndex((end) => start - end >= GAP)
      let width = want
      if (row < 0) {
        row = ends.indexOf(Math.min(...ends))
        width = start - ends[row] - GAP
        if (width < 56) return null
      }
      ends[row] = start + Math.max(width, 84) // 「剩幾天」那行至少要這麼寬
      const c = eventCountdown(e)
      return { id: e.id, idx, row, width: width - 12, title: e.title, tone: EVENT_TYPES[e.type].tone, label: EVENT_TYPES[e.type].label, count: c }
    })
    .filter(Boolean)
})

function measure() {
  narrow.value = window.innerWidth < 720
  DAY.value = narrow.value ? 26 : 30
  requestAnimationFrame(() => {
    if (!track.value || !stage.value) return
    shift.value = Math.max(0, track.value.scrollWidth - stage.value.clientWidth + 48)
    refresh()
  })
}
onMounted(() => {
  measure()
  window.addEventListener('resize', measure, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('resize', measure))
</script>

<template>
  <section
    ref="root"
    class="rail"
    :class="{ 'is-static': reduced }"
    :style="{ '--day': `${DAY}px`, '--shift': shift, height: reduced ? 'auto' : `calc(100svh + ${shift * 1.4}px)` }"
    aria-labelledby="rail-title"
  >
    <div ref="stage" class="stage">
      <div class="container head">
        <p class="kicker">時間軸</p>
        <h2 id="rail-title" class="display">往後 <em>{{ days }} 天</em></h2>
        <p class="hint" aria-hidden="true">往下捲，時間往後走 →</p>
      </div>

      <div class="viewport">
        <div ref="track" class="track">
          <span class="today" aria-hidden="true"><span>今天</span></span>
          <ol class="ticks" aria-hidden="true">
            <li
              v-for="t in ticks"
              :key="t.i"
              class="tick"
              :class="{ 'is-weekend': t.weekend, 'is-first': t.first }"
              :style="{ '--i': t.i }"
            >
              <span v-if="t.first || t.i === 0" class="month num">{{ t.month }} 月</span>
              <span class="date num">{{ t.date }}</span>
            </li>
          </ol>
          <ol class="flags">
            <li
              v-for="f in flags"
              :key="f.id"
              class="flag"
              :class="`tone-${f.tone}`"
              :style="{ '--i': f.idx, '--row': f.row, '--w': `${f.width}px` }"
            >
              <RouterLink to="/calendar" class="flag-link" data-cursor="行事曆">
                <span class="flag-days num">
                  <template v-if="f.count.state === 'future'"><b>{{ f.count.days }}</b>天後</template>
                  <template v-else>{{ f.count.text }}</template>
                </span>
                <span class="flag-title" :title="f.title">{{ f.title }}</span>
                <span class="flag-type"><span class="dot" :class="`dot--${f.tone}`"></span>{{ f.label }}</span>
              </RouterLink>
            </li>
          </ol>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rail {
  --p: 0;
  position: relative;
}
.stage {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 40px;
  overflow: hidden;
  padding-top: var(--topnav-h);
}
.head {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px 24px;
}
.head .kicker {
  width: 100%;
}
.display {
  margin-top: 0;
}
.hint {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
  opacity: calc(1 - var(--p) * 4);
}

.viewport {
  position: relative;
}
/* 整條往左移：移動量 = 進度 × 要移的距離 */
.track {
  position: relative;
  width: calc(var(--day) * 61 + var(--gutter) * 2);
  height: 420px;
  margin-left: max(var(--gutter), calc((100vw - var(--side-w, 0px) - var(--content-max)) / 2)); /* 扣掉側邊欄，和上面的內容對齊 */
  transform: translate3d(calc(var(--p) * var(--shift) * -1px), 0, 0);
  will-change: transform;
}

/* 刻度 */
.ticks {
  list-style: none;
  margin: 0;
  padding: 0;
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 56px;
  border-top: 2px solid var(--ink);
}
.tick {
  position: absolute;
  left: calc(var(--i) * var(--day));
  top: 0;
  width: var(--day);
}
.tick::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 1px;
  height: 10px;
  background: var(--ink);
}
.tick.is-weekend::before {
  background: var(--line-strong);
}
.tick.is-first::before {
  height: 22px;
  width: 2px;
}
.date {
  position: absolute;
  left: 3px;
  top: 12px;
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.tick.is-weekend .date {
  color: var(--line-strong);
}
.month {
  position: absolute;
  left: 4px;
  top: 30px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}

/* 今天：一條紫色直線 */
.today {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 56px;
  width: 2px;
  background: var(--brand);
}
.today > span {
  position: absolute;
  left: 8px;
  top: 0;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--brand);
  white-space: nowrap;
}

/* 旗子：一條細線插在那一天，上面是剩幾天、標題 */
.flags {
  list-style: none;
  margin: 0;
  padding: 0;
}
.flag {
  --tone: var(--ink);
  position: absolute;
  left: calc(var(--i) * var(--day));
  bottom: 56px;
  height: calc(64px + var(--row) * 74px);
  padding-left: 10px;
  border-left: 1px solid var(--tone);
}
.flag {
  z-index: calc(10 - var(--row)); /* 低排的字蓋在高排旗子的細線上面 */
}
.flag-link {
  display: flex;
  flex-direction: column;
  padding-right: 6px;
  background: var(--bg);
  width: max-content;
  max-width: 13em;
  transition: transform var(--dur-2) var(--ease-out);
}
.flag-days {
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--tone);
}
.flag-days b {
  font-size: 1.75rem;
  line-height: 1;
  letter-spacing: -0.03em;
  margin-right: 2px;
}
.flag-title {
  max-width: var(--w, 13em);
  overflow: hidden;
  font-weight: 700;
  line-height: 1.35;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.flag-type {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: var(--ink-3);
}
@media (hover: hover) {
  .flag-link:hover {
    transform: translateY(-4px);
  }
}

/* 減少動態效果：不釘住，改成左右滑 */
.is-static .stage {
  position: static;
  height: auto;
  padding: 72px 0;
}
.is-static .viewport {
  overflow-x: auto;
}
.is-static .track {
  transform: none;
}
@media (max-width: 719.98px) {
  .track {
    height: 400px;
  }
  .flag {
    height: calc(64px + var(--row) * 72px);
  }
  .flag-title {
    font-size: 0.9375rem;
  }
  .flag-days b {
    font-size: 1.375rem;
  }
}
</style>
