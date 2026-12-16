<script setup>
// 競賽成績分頁最上面的統計：三個算出來的數字（比例、次數、中位數…），下面一張圖。
//   kpis：[{ label, value, unit, prefix?, note?, accent? }]（accent 的數字用紫色）
//   dist：名次分布，一列一個職類 [{ label, total, side, segs: [{ kind, n }] }]，每段寬度＝占這一列的百分比
//   columns：每一屆一組直條 [{ label, sub, values: [n, n] }]，values 的順序跟 legend 一樣
// 進到畫面時數字從 0 數上去、長條長出來；「減少動態效果」時直接顯示。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { reducedMotion } from '@/utils/motion'

const props = defineProps({
  kpis: { type: Array, required: true },
  title: { type: String, default: '' },
  dist: { type: Array, default: null },
  columns: { type: Array, default: null },
  legend: { type: Array, default: () => [] },
  axis: { type: String, default: '' },
  caption: { type: String, default: '' }
})

const root = ref(null)
const shown = ref(false)
const shownValues = ref(props.kpis.map(() => 0))
let io = null
let raf = 0

function countUp() {
  const target = props.kpis.map((k) => Number(k.value) || 0)
  if (reducedMotion()) {
    shownValues.value = target
    return
  }
  const t0 = performance.now()
  const step = (t) => {
    const p = Math.min(1, (t - t0) / 900)
    const e = 1 - Math.pow(1 - p, 3)
    shownValues.value = target.map((v) => (Number.isInteger(v) ? Math.round(v * e) : Math.round(v * e * 10) / 10))
    if (p < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
}

onMounted(() => {
  if (!('IntersectionObserver' in window) || reducedMotion()) {
    shown.value = true
    countUp()
    return
  }
  io = new IntersectionObserver(
    (list) => {
      if (list.some((e) => e.isIntersecting)) {
        shown.value = true
        countUp()
        io.disconnect()
      }
    },
    { threshold: 0.25 }
  )
  io.observe(root.value)
})
onBeforeUnmount(() => {
  io?.disconnect()
  cancelAnimationFrame(raf)
})
// 後台改了資料，數字直接換成新的
watch(
  () => props.kpis.map((k) => k.value).join(),
  () => {
    if (shown.value) shownValues.value = props.kpis.map((k) => Number(k.value) || 0)
  }
)

const rows = computed(() =>
  (props.dist ?? []).map((r) => {
    const total = r.segs.reduce((s, x) => s + x.n, 0) || 1
    return { ...r, segs: r.segs.filter((s) => s.n).map((s) => ({ ...s, p: Math.round((s.n / total) * 100) })) }
  })
)
const colMax = computed(() => Math.max(1, ...(props.columns ?? []).flatMap((c) => c.values)))
const segLabel = (kind) => props.legend.find((l) => l.kind === kind)?.label ?? ''
</script>

<template>
  <div ref="root" class="stats" :class="{ 'is-in': shown }">
    <dl class="kpis">
      <div v-for="(k, i) in kpis" :key="k.label" class="kpi" :class="{ 'kpi--accent': k.accent }">
        <dt class="kpi-label">{{ k.label }}</dt>
        <dd class="kpi-value">
          <span v-if="k.prefix" class="kpi-unit">{{ k.prefix }}</span>
          <span class="num">{{ shownValues[i] }}</span>
          <span class="kpi-unit">{{ k.unit }}</span>
        </dd>
        <dd v-if="k.note" class="kpi-note">{{ k.note }}</dd>
      </div>
    </dl>

    <figure class="chart">
      <figcaption v-if="title" class="chart-title">{{ title }}</figcaption>

      <!-- 名次分布：每一段是百分比 -->
      <div v-if="rows.length" class="dist">
        <div v-for="r in rows.filter((x) => x.total)" :key="r.label" class="dist-row">
          <p class="dist-label">
            {{ r.label }}<span class="dist-total num">{{ r.total }} 人次</span>
          </p>
          <div class="dist-bar" role="img" :aria-label="`${r.label}：` + r.segs.map((s) => `${segLabel(s.kind)} ${s.p}%`).join('、')">
            <span
              v-for="(s, j) in r.segs"
              :key="s.kind"
              class="piece"
              :class="`piece--${s.kind}`"
              :style="{ flexGrow: s.n, '--d': `${j * 70}ms` }"
              :title="`${segLabel(s.kind)}：${s.n} 人次（${s.p}%）`"
            >
              <i v-if="s.p >= 9" class="piece-p num">{{ s.p }}%</i>
            </span>
          </div>
          <p class="dist-side num">{{ r.side }}</p>
        </div>
      </div>

      <!-- 每一屆的直條 -->
      <div v-if="columns?.length" class="cols" role="img" :aria-label="title">
        <div v-for="(c, i) in columns" :key="c.label" class="col-group">
          <div class="col-bars">
            <span
              v-for="(v, j) in c.values"
              :key="j"
              class="col"
              :class="`col--${legend[j]?.kind}`"
              :style="{ height: `${(v / colMax) * 100}%`, '--d': `${i * 60 + j * 30}ms` }"
              :title="`第 ${c.label} 屆${legend[j]?.label ?? ''}：${v} 人次`"
            >
              <i class="col-v num">{{ v }}</i>
            </span>
          </div>
          <span class="col-label num">{{ c.label }}</span>
          <span class="col-sub num">{{ c.sub }}</span>
        </div>
      </div>
      <p v-if="axis" class="axis num">{{ axis }}</p>

      <ul v-if="legend.length" class="legend">
        <li v-for="l in legend" :key="l.kind"><i class="key" :class="[`piece--${l.kind}`, `col--${l.kind}`]"></i>{{ l.label }}</li>
      </ul>
      <p v-if="caption" class="caption">{{ caption }}</p>
    </figure>
  </div>
</template>

<style scoped>
.stats {
  margin-top: 20px;
  border-top: 2px solid var(--ink);
}

/* ---------- 三個數字 ---------- */
.kpis {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin: 0;
}
.kpi {
  padding: 16px 16px 18px;
  border-left: 1px solid var(--line);
}
.kpi:first-child {
  padding-left: 0;
  border-left: 0;
}
.kpi-label {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-3);
}
.kpi-value {
  margin: 6px 0 0;
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: clamp(2rem, 5vw, 3rem);
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--ink);
}
.kpi--accent .kpi-value {
  color: var(--brand);
}
.kpi-unit {
  font-size: 15px;
  font-weight: 500;
  letter-spacing: 0;
  color: var(--ink-2);
}
.kpi-note {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--ink-3);
}

/* ---------- 圖 ---------- */
.chart {
  margin: 0;
  padding: 18px 0 4px;
  border-top: 1px solid var(--line);
}
.chart-title {
  margin-bottom: 14px;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

/* 名次分布 */
.dist {
  display: grid;
  gap: 14px;
}
.dist-row {
  display: grid;
  grid-template-columns: 9.5em 1fr 7.5em;
  align-items: center;
  gap: 12px;
}
.dist-label {
  margin: 0;
  font-size: 14px;
  color: var(--ink);
}
.dist-total {
  display: block;
  font-size: 12px;
  color: var(--ink-3);
}
.dist-side {
  margin: 0;
  font-size: 13px;
  color: var(--ink-2);
  text-align: right;
}
.dist-bar {
  display: flex;
  gap: 2px;
  height: 30px;
}
.piece {
  position: relative;
  flex-basis: 0;
  min-width: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 0.7s var(--ease-out) var(--d, 0ms);
}
.is-in .piece {
  transform: scaleX(1);
}
.piece-p {
  font-style: normal;
  font-size: 12px;
  font-weight: 600;
  color: var(--bg);
  opacity: 0;
  transition: opacity var(--dur-2, 0.3s) var(--ease-out) calc(var(--d, 0ms) + 0.4s);
}
.is-in .piece-p {
  opacity: 1;
}
.piece--first {
  background: linear-gradient(135deg, var(--brand-light), var(--brand) 55%);
}
.piece--first .piece-p,
.piece--top .piece-p {
  color: var(--on-brand);
}
.piece--top {
  background: color-mix(in srgb, var(--brand) 62%, var(--bg));
}
.piece--mid {
  background: var(--ink);
}
.piece--low {
  background: var(--ink-3);
}
.piece--other {
  background: var(--line-strong);
}
.piece--other .piece-p {
  color: var(--ink-2);
}

/* 每一屆的直條 */
.cols {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 8px;
  height: 200px;
  padding-top: 18px;
}
.col-group {
  display: grid;
  grid-template-rows: 1fr auto auto;
  min-width: 0;
}
.col-bars {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 3px;
  border-bottom: 1px solid var(--ink);
}
.col {
  position: relative;
  width: min(22px, 42%);
  min-height: 2px;
  transform: scaleY(0);
  transform-origin: bottom;
  transition: transform 0.7s var(--ease-out) var(--d, 0ms);
}
.is-in .col {
  transform: scaleY(1);
}
.col-v {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translate(-50%, -3px);
  font-style: normal;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-2);
}
.col--national {
  background: linear-gradient(180deg, var(--brand-light), var(--brand) 70%);
}
.col--national .col-v {
  color: var(--brand);
}
.col--regional {
  background: var(--ink-3);
}
.col-label {
  margin-top: 6px;
  font-size: 13px;
  text-align: center;
  color: var(--ink);
}
.col-sub {
  font-size: 11px;
  text-align: center;
  color: var(--ink-3);
}
.axis {
  margin: 6px 0 0;
  font-size: 11px;
  color: var(--ink-3);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  color: var(--ink-2);
}
.legend li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.key {
  width: 12px;
  height: 12px;
}
.caption {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--ink-3);
}

@media (max-width: 899px) {
  .kpi {
    padding: 14px 10px 16px;
  }
  .kpi-label {
    font-size: 11px;
  }
  .kpi-value {
    font-size: 1.75rem;
  }
  .kpi-unit {
    font-size: 12px;
  }
  .kpi-note {
    font-size: 11px;
    line-height: 1.4;
  }
  .dist-row {
    grid-template-columns: 1fr auto;
    gap: 6px 10px;
  }
  .dist-bar {
    grid-column: 1 / -1;
    grid-row: 2;
    height: 26px;
  }
  .cols {
    gap: 4px;
    height: 170px;
  }
  .col {
    width: 44%;
  }
  .col-v {
    font-size: 11px;
  }
}

.m-app .stats {
  margin-top: 16px;
  padding: var(--card-pad);
  border-top: 0;
  border-radius: var(--card-radius);
  background: var(--surface);
}
.m-app .kpi:first-child {
  padding-left: 0;
}

@media (prefers-reduced-motion: reduce) {
  .piece,
  .col,
  .piece-p {
    transition: none;
  }
}
</style>
