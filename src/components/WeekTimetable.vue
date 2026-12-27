<script setup>
// 一週課表：電腦是「節次 × 星期」的表格，手機改成上面選星期、下面列出那天的課（比較好讀）。
// days：{ 1: [{ period, subject, teachers: [...], note }], … }（1 = 星期一），老師的課 teachers 放的是班級
import { computed, ref } from 'vue'
import { siteNow } from '@/utils/siteNow'

const props = defineProps({
  days: { type: Object, required: true },
  /** 每列右邊顯示什麼：老師的課表顯示班級 */
  whoLabel: { type: String, default: '' },
  /** 今天放假（國定假日、寒暑假）的話傳名稱：今天那一欄改寫「今天放假」，不照課表走 */
  holiday: { type: String, default: '' }
})
const NAMES = ['', '一', '二', '三', '四', '五', '六']
const dayList = computed(() => {
  const hasSat = (props.days[6] || []).length > 0
  return [1, 2, 3, 4, 5, ...(hasSat ? [6] : [])]
})
const maxPeriod = computed(() => Math.max(8, ...Object.values(props.days).flat().map((l) => l.period)))
const periods = computed(() => Array.from({ length: maxPeriod.value }, (_, i) => i + 1))
const cell = (d, p) => (props.days[d] || []).find((l) => l.period === p) || null
const total = computed(() => Object.values(props.days).reduce((n, l) => n + l.length, 0))

const todayDow = siteNow().getDay()
const day = ref(dayList.value.includes(todayDow) ? todayDow : 1)
</script>

<template>
  <div class="tt">
    <p v-if="!total" class="tt-empty">這學期在資訊科班級沒有排課。</p>
    <template v-else>
      <!-- 電腦：表格 -->
      <table class="tt-table">
        <thead>
          <tr>
            <th scope="col"><span class="sr-only">節次</span></th>
            <th v-for="d in dayList" :key="d" scope="col" :class="[d === todayDow && 'is-today', d === todayDow && holiday && 'is-off']">{{ NAMES[d] }}<span v-if="d === todayDow && holiday" class="tt-off-tag">今天放假</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in periods" :key="p">
            <th scope="row" class="num">{{ p }}</th>
            <td v-for="d in dayList" :key="d" :class="[cell(d, p) && 'has', d === todayDow && 'is-today', d === todayDow && holiday && 'is-off']">
              <template v-if="cell(d, p)">
                <span class="tt-subject">{{ cell(d, p).subject }}</span>
                <span class="tt-who">{{ cell(d, p).teachers.join('、') }}</span>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
      <!-- 手機：選星期 -->
      <div class="tt-phone">
        <div class="seg" role="tablist" aria-label="星期">
          <button
            v-for="d in dayList"
            :key="d"
            type="button"
            role="tab"
            :aria-selected="day === d"
            :aria-checked="day === d"
            @click="day = d"
          >
            {{ NAMES[d] }}
          </button>
        </div>
        <p v-if="day === todayDow && holiday" class="tt-off"><b>今天放假</b>{{ holiday }}，不用照課表上課。</p>
        <ol v-else-if="(days[day] || []).length" class="tt-list">
          <li v-for="l in days[day]" :key="l.period">
            <span class="tt-no num">{{ l.period }}</span>
            <span class="tt-subject">{{ l.subject }}</span>
            <span class="tt-who">{{ l.teachers.join('、') }}</span>
          </li>
        </ol>
        <p v-else class="tt-empty">星期{{ NAMES[day] }}沒有課</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.tt-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 0.8125rem;
}
.tt-table th,
.tt-table td {
  border-bottom: 1px solid var(--line);
  padding: 8px 6px;
  text-align: left;
  vertical-align: top;
}
.tt-table thead th {
  font-weight: 700;
  color: var(--ink-3);
  border-bottom: 2px solid var(--ink);
}
.tt-table tbody th {
  width: 2.2em;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
  font-weight: 500;
}
.tt-table .is-today {
  background: color-mix(in srgb, var(--brand) 6%, transparent);
}
.tt-table thead .is-today {
  color: var(--brand);
}
/* 國定假日：今天那欄淡掉，上面寫「今天放假」 */
.tt-table td.is-off {
  background: transparent;
}
.tt-table td.is-off > * {
  color: var(--ink-3);
  text-decoration: line-through;
  text-decoration-color: var(--ink-3);
}
.tt-off-tag {
  display: block;
  width: max-content;
  margin: 4px auto 0;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--brand-fill);
  color: var(--on-brand);
  font-size: 0.6875rem;
  font-weight: 700;
}
.tt-off {
  margin: 12px 0 0;
  padding: 14px 16px;
  border-radius: 22px;
  background: var(--brand-soft);
  color: var(--ink-2);
}
.tt-off b {
  display: block;
  margin-bottom: 2px;
  color: var(--brand-ink);
  font-size: 1.0625rem;
}
.tt-subject {
  display: block;
  font-weight: 700;
  color: var(--ink);
}
.tt-who {
  display: block;
  color: var(--ink-3);
  font-size: 0.75rem;
}
.tt-phone {
  display: none;
}
.tt-list {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
}
.tt-list li {
  display: grid;
  grid-template-columns: 1.8em 1fr auto;
  gap: 10px;
  align-items: baseline;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.tt-list .tt-subject,
.tt-list .tt-who {
  display: inline;
}
.tt-no {
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}
.tt-empty {
  color: var(--ink-3);
}
@media (max-width: 640px) {
  .tt-table {
    display: none;
  }
  .tt-phone {
    display: block;
  }
}
</style>
