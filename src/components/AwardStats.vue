<script setup>
// 競賽成績頁最上面的統計：先講結論的大數字，下面每個職類一條堆疊長條（長度＝得獎人次，顏色＝名次）。
// 進場時數字往上數、長條從左長出來；有開「減少動態效果」就直接顯示結果。
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { reducedMotion } from '@/utils/motion'

const props = defineProps({
  // [{ label, value, unit }]
  numbers: { type: Array, required: true },
  // [{ label, segs: [{ kind, n }] }]，kind 對應 legend
  bars: { type: Array, required: true },
  // [{ kind, label }]
  legend: { type: Array, required: true },
  caption: { type: String, default: '' }
})

const max = computed(() => Math.max(1, ...props.bars.map((b) => b.segs.reduce((s, x) => s + x.n, 0))))
const rows = computed(() =>
  props.bars.map((b) => {
    const total = b.segs.reduce((s, x) => s + x.n, 0)
    return { ...b, total, width: (total / max.value) * 100, segs: b.segs.filter((s) => s.n > 0) }
  })
)

const root = ref(null)
const shown = ref(false)
const counts = ref(props.numbers.map(() => 0))
let io = null
let raf = 0

function play() {
  shown.value = true
  if (reducedMotion()) {
    counts.value = props.numbers.map((n) => n.value)
    return
  }
  const start = performance.now()
  const step = (t) => {
    const p = Math.min(1, (t - start) / 900)
    const e = 1 - Math.pow(1 - p, 3)
    counts.value = props.numbers.map((n) => Math.round(n.value * e))
    if (p < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
}

onMounted(() => {
  if (!('IntersectionObserver' in window)) return play()
  io = new IntersectionObserver(
    (es) => {
      if (es.some((e) => e.isIntersecting)) {
        io.disconnect()
        play()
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
</script>

<template>
  <section ref="root" class="stats" :class="{ 'is-shown': shown }">
    <dl class="stats-nums">
      <div v-for="(n, i) in numbers" :key="n.label" class="stats-num">
        <dt>{{ n.label }}</dt>
        <dd class="num">
          <span class="stats-big">{{ counts[i] }}</span><span class="stats-unit">{{ n.unit }}</span>
        </dd>
      </div>
    </dl>

    <ul class="stats-bars" role="list">
      <li
        v-for="(r, i) in rows"
        :key="r.label"
        class="stats-row"
        :style="{ '--i': i }"
        :aria-label="`${r.label}：${r.segs.map((s) => `${legend.find((l) => l.kind === s.kind)?.label} ${s.n}`).join('、')}`"
      >
        <span class="stats-label">{{ r.label }}</span>
        <span class="stats-track">
          <span class="stats-fill" :style="{ width: r.width + '%' }">
            <span
              v-for="s in r.segs"
              :key="s.kind"
              class="stats-seg"
              :class="`seg--${s.kind}`"
              :style="{ flexGrow: s.n }"
            />
          </span>
        </span>
        <span class="stats-total num">{{ r.total }}</span>
      </li>
    </ul>

    <p class="stats-legend">
      <span v-for="l in legend" :key="l.kind" class="stats-key">
        <span class="stats-dot" :class="`seg--${l.kind}`" />{{ l.label }}
      </span>
      <span v-if="caption" class="stats-caption">{{ caption }}</span>
    </p>
  </section>
</template>

<style scoped>
.stats {
  margin: 20px 0 28px;
  padding: 22px 0 18px;
  border-top: 2px solid var(--ink);
  border-bottom: 1px solid var(--line);
}
.stats-nums {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 0 0 22px;
}
.stats-num dt {
  font-size: 13px;
  color: var(--ink-2);
}
.stats-num dd {
  margin: 4px 0 0;
  display: flex;
  align-items: baseline;
  gap: 4px;
}
.stats-big {
  font-family: 'Space Grotesk', var(--font-sans, sans-serif);
  font-size: clamp(34px, 6vw, 54px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.stats-num:first-child .stats-big {
  background: linear-gradient(120deg, var(--brand) 10%, var(--brand-light));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.stats-unit {
  font-size: 14px;
  color: var(--ink-2);
}

.stats-bars {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.stats-row {
  display: grid;
  grid-template-columns: 8.5em 1fr 2.2em;
  align-items: center;
  gap: 12px;
}
.stats-label {
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.stats-total {
  text-align: right;
  font-weight: 700;
  font-size: 14px;
}
.stats-track {
  height: 12px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--line), transparent 30%);
  overflow: hidden;
}
.stats-fill {
  display: flex;
  height: 100%;
  gap: 2px;
  border-radius: 999px;
  overflow: hidden;
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 0.9s var(--ease-out) calc(var(--i) * 70ms);
}
.is-shown .stats-fill {
  transform: none;
}
.stats-seg {
  display: block;
  min-width: 3px;
  flex-basis: 0;
}

/* 名次的顏色：紫色＝最好的成績、黑色＝分區賽前三、灰色＝其他得獎 */
.seg--gold {
  background: linear-gradient(90deg, color-mix(in srgb, var(--brand), var(--ink) 30%), var(--brand));
}
.seg--top {
  background: linear-gradient(90deg, var(--brand), var(--brand-light));
}
.seg--soft {
  background: linear-gradient(90deg, var(--brand-light), color-mix(in srgb, var(--brand-light), transparent 45%));
}
.seg--near {
  background: linear-gradient(90deg, var(--ink), var(--ink-2));
}
.seg--rest {
  background: color-mix(in srgb, var(--ink-3), transparent 50%);
}

.stats-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 16px 0 0;
  font-size: 13px;
  color: var(--ink-2);
}
.stats-key {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.stats-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}
.stats-caption {
  margin-left: auto;
  color: var(--ink-3);
}

@media (max-width: 600px) {
  .stats-row {
    grid-template-columns: 6.5em 1fr 2em;
    gap: 8px;
  }
  .stats-caption {
    margin-left: 0;
    width: 100%;
  }
}
.m-app .stats {
  background: var(--surface);
  border: 0;
  border-radius: var(--card-radius);
  padding: var(--card-pad);
  margin-bottom: 16px;
}
@media (prefers-reduced-motion: reduce) {
  .stats-fill {
    transition: none;
  }
}
:root[data-motion='reduce'] .stats-fill {
  transition: none;
}
</style>
