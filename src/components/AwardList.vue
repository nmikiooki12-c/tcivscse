<script setup>
// 競賽成績的緊湊列表：一列一筆（前欄｜名字＋指導老師｜比賽學校或賽別｜名次）。
// rows：[{ key, lead, name, teacher, place, rank, top, near, year, work }]
// top：前三名（全國性的比賽）用紫色；near：分區賽前三名用黑色（比一般的灰色明顯，但跟紫色分得開）（work：作品題目，科展用，寫在名字上面）
// foldBefore：年份（民國）比它早的收進「更早的 N 筆」，點開才顯示。
import { computed, ref } from 'vue'

const props = defineProps({
  rows: { type: Array, required: true },
  foldBefore: { type: Number, default: 0 },
  big: { type: Boolean, default: false }
})

const open = ref(false)
const recent = computed(() => props.rows.filter((r) => !props.foldBefore || !(r.year < props.foldBefore)))
const older = computed(() => props.rows.filter((r) => props.foldBefore && r.year < props.foldBefore))
const shown = computed(() => (open.value ? props.rows : recent.value))
</script>

<template>
  <div class="award-list" :class="{ 'is-big': big }">
    <ul class="ar-rows">
      <li v-for="r in shown" :key="r.key" class="ar" :class="{ 'is-top': r.top, 'is-near': r.near, 'has-work': r.work }">
        <span class="ar-lead num">{{ r.lead }}</span>
        <span class="ar-main">
          <span v-if="r.work" class="ar-work">{{ r.work }}</span>
          <span class="ar-name">{{ r.name }}</span>
          <span v-if="r.teacher" class="ar-teacher">指導 {{ r.teacher }}</span>
        </span>
        <span v-if="r.place" class="ar-place">{{ r.place }}</span>
        <span class="ar-rank">
          <template v-if="typeof r.rank === 'number'"><b class="num">{{ r.rank }}</b><small>名</small></template>
          <span v-else class="ar-word">{{ r.rank || '參賽' }}</span>
        </span>
      </li>
    </ul>
    <button v-if="older.length" type="button" class="ar-more" :aria-expanded="open" @click="open = !open">
      {{ open ? '收起較早的成績' : `更早的 ${older.length} 筆` }}
      <span class="ar-chev" aria-hidden="true">{{ open ? '↑' : '↓' }}</span>
    </button>
  </div>
</template>

<style scoped>
.award-list {
  container-type: inline-size;
}
.ar-rows {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line-strong);
}
.ar {
  display: grid;
  grid-template-columns: 3.2em minmax(0, 1fr) auto;
  grid-template-areas: 'lead main rank' 'lead place rank';
  align-items: baseline;
  column-gap: 14px;
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
}
@container (min-width: 520px) {
  .ar {
    grid-template-columns: 3.6em minmax(0, 1fr) minmax(0, 9em) 4.2em;
    grid-template-areas: 'lead main place rank';
    column-gap: 18px;
  }
}
.ar-lead {
  grid-area: lead;
  font-variant-numeric: tabular-nums;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.ar-main {
  grid-area: main;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 10px;
  min-width: 0;
}
.ar-name {
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--ink);
}
.ar-work {
  flex-basis: 100%;
  margin-bottom: 2px;
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.45;
  color: var(--ink);
}
.has-work .ar-name {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--ink-2);
}
.ar-teacher {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.ar-place {
  grid-area: place;
  font-size: 0.8125rem;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ar-rank {
  grid-area: rank;
  justify-self: end;
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  color: var(--ink-3);
}
.ar-rank b {
  font-size: 1.375rem;
  font-weight: 900;
  line-height: 1;
}
.ar-rank small {
  font-size: 0.75rem;
}
.ar-word {
  font-size: 0.875rem;
}
/* 前三名：名次和名字左邊的細線都用科色，一眼看出好成績 */
.is-top .ar-rank {
  color: var(--brand);
}
.is-near .ar-rank,
.is-near .ar-lead {
  color: var(--ink);
  font-weight: 700;
}
.is-top .ar-lead {
  color: var(--brand);
  font-weight: 700;
}
.is-big .ar {
  grid-template-columns: max-content minmax(0, 1fr) auto; /* 職類全名（電腦軟體設計）一行放得下 */
  grid-template-areas: 'lead main rank';
  padding: 16px 0;
}
.is-big .ar-name {
  font-size: 1.25rem;
  font-weight: 900;
}
.is-big .ar-rank b {
  font-size: clamp(2rem, 5vw, 2.75rem);
}
.is-big .ar-lead {
  font-family: inherit;
  font-weight: 700;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.ar-more {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  padding: 8px 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink-2);
  cursor: pointer;
  transition: color var(--dur-1);
}
.ar-more:hover {
  color: var(--brand);
}
.ar-more:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 3px;
  border-radius: 4px;
}
</style>
