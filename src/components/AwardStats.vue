<script setup>
// 競賽成績分頁最上面：一句結論（數字放在句子裡），下面一張圖。滑鼠移到圖上看得到是誰、幾人次。
//   lead：[{ t: 文字, n?: 這段是數字 }]；sub：結論下面補充的一句
//   dist：名次分布，一列一個職類 [{ label, total, side, segs: [{ kind, n, who }] }]，每段寬度＝占這一列的百分比
//   columns：每一屆一組直條 [{ label, sub, values: [n, n], who }]，values 的順序跟 legend 一樣
// 進到畫面時長條長出來；「減少動態效果」時直接顯示。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { reducedMotion } from '@/utils/motion'

const props = defineProps({
  lead: { type: Array, required: true },
  sub: { type: String, default: '' },
  title: { type: String, default: '' },
  dist: { type: Array, default: null },
  columns: { type: Array, default: null },
  legend: { type: Array, default: () => [] },
  axis: { type: String, default: '' },
  caption: { type: String, default: '' }
})

const root = ref(null)
const shown = ref(false)
let io = null

onMounted(() => {
  if (!('IntersectionObserver' in window) || reducedMotion()) {
    shown.value = true
    return
  }
  io = new IntersectionObserver(
    (list) => {
      if (list.some((e) => e.isIntersecting)) {
        shown.value = true
        io.disconnect()
      }
    },
    { threshold: 0.25 }
  )
  io.observe(root.value)
})
onBeforeUnmount(() => io?.disconnect())

const rows = computed(() =>
  (props.dist ?? []).map((r) => {
    const total = r.segs.reduce((s, x) => s + x.n, 0) || 1
    return { ...r, segs: r.segs.filter((s) => s.n).map((s) => ({ ...s, p: Math.round((s.n / total) * 100) })) }
  })
)
const colMax = computed(() => Math.max(1, ...(props.columns ?? []).flatMap((c) => c.values)))
const segLabel = (kind) => props.legend.find((l) => l.kind === kind)?.label ?? ''
// 名單太長就只列前面幾個
const names = (who, n = 5) => (who?.length ? who.slice(0, n).join('、') + (who.length > n ? ` 等 ${who.length} 位` : '') : '')
const segTip = (r, s) => ({ title: `${r.label}・${segLabel(s.kind)}`, rows: [['人次', `${s.n}`], ['占這個職類', `${s.p}%`]], note: names(s.who) })
const colTip = (c) => ({
  title: `第 ${c.label} 屆${c.sub ? `（${c.sub} 學年度）` : ''}`,
  rows: c.values.map((v, j) => [props.legend[j]?.label ?? '', `${v} 人次`, `col--${props.legend[j]?.kind}`]),
  note: c.who
})
</script>

<template>
  <div ref="root" class="stats" :class="{ 'is-in': shown }">
    <p class="lead"><template v-for="(x, i) in lead" :key="i"><b v-if="x.n" class="num">{{ x.t }}</b><template v-else>{{ x.t }}</template></template></p>
    <p v-if="sub" class="lead-sub">{{ sub }}</p>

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
              v-tip="segTip(r, s)"
            >
              <i v-if="s.p >= 9" class="piece-p num">{{ s.p }}%</i>
            </span>
          </div>
          <p class="dist-side num">{{ r.side }}</p>
        </div>
      </div>

      <!-- 每一屆的直條 -->
      <div v-if="columns?.length" class="cols" role="group" :aria-label="title">
        <div v-for="(c, i) in columns" :key="c.label" v-tip="colTip(c)" class="col-group" tabindex="0" :aria-label="`第 ${c.label} 屆：` + c.values.map((v, j) => `${legend[j]?.label} ${v} 人次`).join('、')">
          <div class="col-bars">
            <span
              v-for="(v, j) in c.values"
              :key="j"
              class="col"
              :class="`col--${legend[j]?.kind}`"
              :style="{ height: `${(v / colMax) * 100}%`, '--d': `${i * 60 + j * 30}ms` }"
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

/* ---------- 一句結論 ---------- */
.lead {
  max-width: 26em;
  padding-top: 18px;
  font-size: clamp(1.25rem, 2.6vw, 1.75rem);
  font-weight: 700;
  line-height: 1.5;
  letter-spacing: -0.01em;
  color: var(--ink-2);
  text-wrap: balance;
}
.lead b {
  padding: 0 0.08em;
  font-size: 1.35em;
  font-weight: 800;
  line-height: 1;
  color: var(--ink);
}
.lead-sub {
  margin-top: 8px;
  padding-bottom: 22px;
  font-size: 0.9375rem;
  color: var(--ink-2);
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
  height: 32px;
  overflow: hidden;
  border-radius: 999px;
}
/* 一條玻璃：每一段上緣亮、下緣有反光 */
.piece {
  box-shadow: inset 0 1px 0.5px rgb(255 255 255 / 0.5), inset 0 9px 10px -8px rgb(255 255 255 / 0.4), inset 0 -8px 10px -8px rgb(255 255 255 / 0.32);
}
/* 滑鼠停在哪一段，其他段退後 */
.piece,
.col {
  cursor: default;
}
.dist-bar:has(.is-tipped) .piece:not(.is-tipped),
.cols:has(.is-tipped) .col-group:not(.is-tipped) .col {
  opacity: 0.32;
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
  transition: transform 0.7s var(--ease-out) var(--d, 0ms), opacity 0.16s ease;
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
  background: var(--brand);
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
  border-radius: 999px 999px 2px 2px;
  box-shadow: inset 1px 1px 0.5px rgb(255 255 255 / 0.5), inset 5px 0 6px -5px rgb(255 255 255 / 0.5);
  transition: transform 0.7s var(--ease-out) var(--d, 0ms), opacity 0.16s ease;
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
  background: var(--brand);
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
  border-radius: 4px;
}
.caption {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--ink-3);
}

@media (max-width: 899px) {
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
.m-app .lead {
  padding-top: 0;
}

@media (prefers-reduced-motion: reduce) {
  .piece,
  .col,
  .piece-p {
    transition: none;
  }
}
</style>
