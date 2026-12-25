<script setup>
// 開票：一句結論、每組總票數、各班明細（正字＋數字）。前台結果和後台核對共用。
import { computed } from 'vue'
import { className, options, percent, shortClass, totals } from '@/election/logic'
import TallyMarks from './TallyMarks.vue'

const props = defineProps({
  e: { type: Object, required: true },
  classes: { type: Object, required: true }, // { 班級代碼: { size, cast, invalid, votes } }
  list: { type: Array, default: () => [] },
  elected: { type: Number, default: 0 },
  table: { type: Boolean, default: true } // 各班明細
})
const t = computed(() => totals(props.e, props.classes))
const labels = computed(() => options(props.e))
const who = (i) => {
  const c = props.e.yesno ? null : props.list[i]
  return c ? `${c.lead.name}、${c.vice.name}` : ''
}
const max = computed(() => Math.max(1, ...t.value.votes))
const won = (i) => props.elected > 0 && (props.e.yesno ? i === 0 : props.elected === i + 1)
</script>

<template>
  <div class="board">
    <ol class="bars">
      <li v-for="(v, i) in t.votes" :key="i" :class="{ 'is-won': won(i) }">
        <span class="bar-name"><b class="num">{{ labels[i] }}</b> {{ who(i) }}</span>
        <span class="bar-n num">{{ v }}<small>票</small></span>
        <span class="bar" aria-hidden="true"><i :style="{ width: `${(v / max) * 100}%` }"></i></span>
      </li>
    </ol>
    <p class="turnout num">
      {{ t.done < t.all ? `${t.done} 個班的數字，` : '' }}{{ t.cast }} 人投票，投票率 {{ percent(t.cast, t.size) }}，有效票 {{ t.valid }}，廢票 {{ t.invalid }}
    </p>
    <div v-if="table" class="table-wrap">
      <table class="by-class">
        <thead>
          <tr>
            <th scope="col">班級</th>
            <th v-for="l in labels" :key="l" scope="col" class="num">{{ l }}</th>
            <th scope="col">廢票</th>
            <th scope="col">投票</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in t.rows" :key="r.cls">
            <th scope="row"><span class="long">{{ className(r.cls) }}</span><span class="short">{{ shortClass(r.cls) }}</span></th>
            <template v-if="r.has">
              <td v-for="(v, i) in r.votes" :key="i"><b class="num">{{ v }}</b><TallyMarks :n="v" :size="15" /></td>
              <td><b class="num">{{ r.invalid }}</b><TallyMarks :n="r.invalid" :size="15" /></td>
              <td class="num">{{ r.cast }}<span class="of">／{{ r.size }}</span></td>
            </template>
            <td v-else :colspan="labels.length + 2" class="none">還沒有數字</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.bars {
  display: grid;
  gap: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.bars li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 8px 16px;
}
.bar-name {
  font-size: 1.0625rem;
  line-height: 1.4;
}
.bar-n {
  font-size: clamp(2.25rem, 6vw, 3.25rem);
  font-weight: 700;
  line-height: 0.95;
  letter-spacing: -0.03em;
}
.bar-n small {
  margin-left: 4px;
  font-size: 1rem;
  font-weight: 500;
  letter-spacing: 0;
}
.bar {
  grid-column: 1 / -1;
  height: 14px;
  border-radius: 999px;
  background: var(--clear);
}
.bar i {
  display: block;
  height: 100%;
  min-width: 14px;
  border-radius: inherit;
  background: var(--ink-3);
}
.is-won .bar i {
  background: var(--brand);
}
.turnout {
  margin: 20px 0 0;
  color: var(--ink-2);
}
.table-wrap {
  margin-top: 28px;
  overflow-x: auto;
}
.by-class {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}
.by-class th,
.by-class td {
  padding: 12px 12px 12px 0;
  border-bottom: 1px solid var(--line);
  vertical-align: top;
}
.by-class thead th {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-2);
}
.by-class tbody th {
  font-weight: 700;
  white-space: nowrap;
}
.by-class td b {
  display: block;
  margin-bottom: 4px;
  font-size: 1.125rem;
}
.by-class td:last-child {
  padding-right: 0;
  white-space: nowrap;
}
.of,
.none {
  color: var(--ink-3);
}
.short {
  display: none;
}
@media (max-width: 599.98px) {
  .long {
    display: none;
  }
  .short {
    display: inline;
  }
}
</style>
