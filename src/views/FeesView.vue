<script setup>
// 科費收支 /fees：科學會收的科費和每一筆花費，只給資訊科的人看（規則 isCseMember）。
// 先講結論（這學年結餘多少），再照帳本順序列每一筆和當下的結算。資料在後台「科費收支」分頁輸入或從試算表匯入。
import { computed, ref, watch } from 'vue'
import PageHero from '@/components/PageHero.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useFees, totalsOf, formatMoney, signedMoney, withRunning } from '@/stores/fees'
import { useAuth } from '@/stores/auth'
import { formatDate, schoolYear } from '@/utils/date'

const { fees, terms, status } = useFees()
const { isOfficer, isStaff } = useAuth()

// 學年度：預設最新一年；沒有資料時顯示今年
const term = ref('')
watch(
  terms,
  (list) => {
    if (!list.includes(term.value)) term.value = list[0] ?? String(schoolYear(new Date()))
  },
  { immediate: true }
)
const list = computed(() => fees.value.filter((f) => f.term === term.value))
const totals = computed(() => totalsOf(list.value))
const rows = computed(() => withRunning(list.value))
const hasDates = computed(() => list.value.some((f) => f.date))
const lastUpdated = computed(() => {
  const times = list.value.map((f) => f.updatedAt).filter(Boolean)
  return times.length ? new Date(Math.max(...times)) : null
})
const fullDate = (d) => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
const shortDate = (d) => `${d.getMonth() + 1}/${d.getDate()}`
const count = computed(() => list.value.filter((f) => f.kind !== 'opening').length)

// 結餘的變化：每一筆之後剩多少，連成一條線（第一點是上期結餘）
const W = 560
const H = 200
const PAD = 14
const chart = computed(() => {
  const vals = rows.value.map((r) => r.running)
  if (vals.length < 2) return null
  const max = Math.max(...vals, 0)
  const min = Math.min(...vals, 0)
  const span = max - min || 1
  const pts = vals.map((v, i) => [
    PAD + (i * (W - PAD * 2)) / (vals.length - 1),
    PAD + ((max - v) * (H - PAD * 2)) / span
  ])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const area = `${line} L${pts.at(-1)[0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z`
  return { pts, line, area, first: vals[0], last: vals.at(-1) }
})

// 錢花在哪：同一個用途加起來，取支出最多的 6 個
const spend = computed(() => {
  const m = new Map()
  for (const f of list.value) {
    if (f.kind !== 'expense') continue
    const x = m.get(f.title) ?? { title: f.title, amount: 0, times: 0 }
    x.amount += f.amount
    x.times++
    m.set(f.title, x)
  }
  const top = [...m.values()].sort((a, b) => b.amount - a.amount).slice(0, 6)
  const max = top[0]?.amount || 1
  return top.map(({ title, amount, times }) => ({ title, amount, times, w: Math.max(4, (amount / max) * 100) }))
})
// 滑鼠移到線上：那一筆是什麼、多少、之後剩多少（格子從左到右各管一個點）
const pointTip = (i) => {
  const f = rows.value[i]
  const sign = f.kind === 'opening' ? '' : f.kind === 'income' ? '+' : '−'
  return {
    title: f.kind === 'opening' ? '上期結餘' : f.title,
    rows: [...(f.kind === 'opening' ? [] : [[kindLabel[f.kind], `${sign}${formatMoney(f.amount)}`]]), ['之後剩', signedMoney(f.running)]],
    note: f.date ? fullDate(f.date) : ''
  }
}
const hover = ref(-1)
const cols = computed(() => {
  const p = chart.value?.pts ?? []
  return p.map((q, i) => {
    const l = i ? (p[i - 1][0] + q[0]) / 2 : 0
    const r = i < p.length - 1 ? (q[0] + p[i + 1][0]) / 2 : W
    return { left: `${(l / W) * 100}%`, width: `${((r - l) / W) * 100}%` }
  })
})
const spendTip = (b) => ({ title: b.title, rows: [['支出', formatMoney(b.amount)], ['占全部支出', `${Math.round((b.amount / (totals.value.expense || 1)) * 100)}%`]], note: b.times > 1 ? `分 ${b.times} 次花的` : '' })
const kindLabel = { opening: '結餘', income: '收入', expense: '支出' }
</script>

<template>
  <main class="page">
    <PageHero title="科費收支">
      <p class="hero-lead">科學會收的科費，每一筆花在哪裡都列在這裡，全資訊科的同學都看得到。</p>
    </PageHero>

    <div class="sheet">
      <section v-if="status === 'guest'" class="glass gcard">
        <p class="notice">用學校帳號登入才看得到科費收支。</p>
        <RouterLink to="/login" class="btn">用學校帳號登入</RouterLink>
      </section>

      <section v-else-if="status === 'other'" class="glass gcard">
        <p class="notice">科費收支只有資訊科的同學和老師看得到。</p>
        <p v-if="isStaff" class="notice">老師帳號要先請科學會管理員在後台認證，才看得到。</p>
      </section>

      <p v-else-if="status === 'loading'" class="empty">讀取中…</p>
      <p v-else-if="status === 'error'" class="empty">讀不到科費收支，請重新整理再試一次。</p>

      <div v-else class="gstack">
        <div v-if="terms.length > 1" class="chips term-chips" role="group" aria-label="學年度">
          <button v-for="t in terms" :key="t" type="button" class="chip" :aria-pressed="term === t" @click="term = t">{{ t }} 學年</button>
        </div>

        <!-- 結論：目前結餘最大，下面上期、收入、支出；右邊（手機在下面）是結餘的變化 -->
        <section class="glass gcard summary" aria-label="合計">
          <div class="sum-main">
            <p class="sum-label"><AppIcon name="coins" :size="18" />{{ term }} 學年・目前結餘</p>
            <p class="sum-value num">{{ signedMoney(totals.balance) }}</p>
            <dl class="sum-row">
              <div><dt>上期結餘</dt><dd class="num">{{ signedMoney(totals.opening) }}</dd></div>
              <div><dt>收入</dt><dd class="num pos">+{{ formatMoney(totals.income) }}</dd></div>
              <div><dt>支出</dt><dd class="num neg">−{{ formatMoney(totals.expense) }}</dd></div>
            </dl>
            <p v-if="lastUpdated" class="sum-foot desktop-only">最後更新 {{ fullDate(lastUpdated) }}・共 {{ count }} 筆</p>
          </div>
          <figure v-if="chart" class="trend">
            <figcaption class="trend-title desktop-only">結餘的變化</figcaption>
            <div class="trend-plot">
            <svg :viewBox="`0 0 ${W} ${H}`" class="trend-svg" role="img" :aria-label="`結餘從 ${signedMoney(chart.first)} 變成 ${signedMoney(chart.last)}`">
              <path :d="chart.area" fill="var(--brand)" fill-opacity="0.07" />
              <line v-if="hover >= 0" :x1="chart.pts[hover]?.[0]" :x2="chart.pts[hover]?.[0]" y1="0" :y2="H" class="guide" />
              <path :d="chart.line" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
              <circle
                v-for="(p, i) in chart.pts"
                :key="i"
                :cx="p[0]"
                :cy="p[1]"
                :r="i === 0 || i === chart.pts.length - 1 ? 6 : 5"
                :class="[i === 0 || i === chart.pts.length - 1 ? 'pt-end' : 'pt', { 'is-hot': i === hover }]"
              />
            </svg>
            <div class="hits" @pointerleave="hover = -1">
              <span
                v-for="(c, i) in cols"
                :key="i"
                v-tip="pointTip(i)"
                class="hit"
                tabindex="0"
                role="img"
                :aria-label="`${pointTip(i).title}，之後剩 ${signedMoney(rows[i].running)}`"
                :style="c"
                @pointerenter="hover = i"
                @focus="hover = i"
                @blur="hover = -1"
                @click="hover = i"
              ></span>
            </div>
            <span class="trend-tag start num" :style="{ top: `${(chart.pts[0][1] / H) * 100}%` }">{{ signedMoney(chart.first) }}</span>
            <span class="trend-tag end num" :style="{ top: `${(chart.pts.at(-1)[1] / H) * 100}%` }">{{ signedMoney(chart.last) }}</span>
            </div>
            <p class="trend-foot"><span>上期結餘</span><span v-if="lastUpdated" class="num">第 {{ count }} 筆・{{ shortDate(lastUpdated) }} 更新</span></p>
          </figure>
        </section>

        <div class="detail">
          <section class="glass gcard" aria-labelledby="fee-rows">
            <div class="gcard-head">
              <h2 id="fee-rows" class="gcard-title">每一筆</h2>
              <span class="gcard-note desktop-only">單位：新臺幣元</span>
            </div>
            <p v-if="!list.length" class="empty">
              這學年還沒有收支紀錄，科學會整理好就會放上來。<template v-if="isOfficer">在後台「科費收支」分頁新增。</template>
            </p>
            <ul v-else class="rows">
              <li class="row row-head desktop-only" aria-hidden="true">
                <span>用途</span><span>類型</span><span class="r">金額</span><span class="r">之後剩</span>
              </li>
              <li v-for="f in rows" :key="f.id" class="row" :class="f.kind">
                <span class="row-main">
                  <span class="row-title">{{ f.title }}</span>
                  <span class="row-sub">
                    <template v-if="f.date">{{ formatDate(f.date) }}・</template>{{ kindLabel[f.kind] }}・之後剩 <span class="num">{{ signedMoney(f.running) }}</span>
                  </span>
                  <span v-if="f.note" class="row-note">{{ f.note }}</span>
                </span>
                <span class="row-kind desktop-only"><span class="tag" :class="f.kind">{{ kindLabel[f.kind] }}</span></span>
                <span class="row-amount num" :class="f.kind">
                  <template v-if="f.kind === 'opening'"><span class="sr-only">上期結餘</span>{{ signedMoney(f.amount) }}</template>
                  <template v-else><span class="sr-only">{{ kindLabel[f.kind] }}</span>{{ f.kind === 'income' ? '+' : '−' }}{{ formatMoney(f.amount) }}</template>
                </span>
                <span class="row-run num desktop-only"><span class="sr-only">之後剩</span>{{ signedMoney(f.running) }}</span>
              </li>
            </ul>
          </section>

          <section v-if="spend.length" class="glass gcard where" aria-labelledby="fee-where">
            <div class="gcard-head">
              <h2 id="fee-where" class="gcard-title">錢花在哪</h2>
              <span class="gcard-note">支出最多的 {{ spend.length }} 筆</span>
            </div>
            <ul class="bars">
              <li v-for="b in spend" :key="b.title" v-tip="spendTip(b)">
                <span class="bar-title">{{ b.title }}</span>
                <span class="bar-track" aria-hidden="true"><span :style="{ width: `${b.w}%` }"></span></span>
                <span class="bar-amount num">{{ formatMoney(b.amount) }}</span>
              </li>
            </ul>
            <p class="legend">「+」是收入、「−」是支出；之後剩，是那一筆之後的結餘。</p>
          </section>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.term-chips {
  justify-self: start;
}
.summary {
  display: grid;
  gap: 18px;
}
@media (min-width: 900px) {
  .summary {
    grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
    gap: 32px;
    align-items: stretch;
  }
}
.sum-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.sum-value {
  margin: 6px 0 18px;
  font-size: clamp(3rem, 7vw, 4.75rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  background: linear-gradient(180deg, var(--ink-3), var(--ink));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.sum-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.sum-row dt {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.sum-row dd {
  margin: 2px 0 0;
  font-size: clamp(1.125rem, 2.2vw, 1.5rem);
  font-weight: 700;
  color: var(--ink);
}
.pos,
.row-amount.income {
  color: var(--activity);
}
.neg,
.row-amount.expense {
  color: var(--exam);
}
.sum-foot {
  margin: 14px 0 0;
  font-size: 0.75rem;
  color: var(--ink-3);
}
.trend {
  position: relative;
  margin: 0;
  display: flex;
  flex-direction: column;
}
.trend-title {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink);
}
.trend-svg {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 18px;
  overflow: visible;
}
.pt {
  fill: var(--surface);
  stroke: var(--brand);
  stroke-width: 2;
}
.pt-end {
  fill: var(--brand);
}
.guide {
  stroke: var(--ink-3);
  stroke-width: 1;
  stroke-dasharray: 3 4;
}
.pt,
.pt-end {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 140ms var(--ease-out);
}
.is-hot {
  fill: var(--brand);
  transform: scale(1.5);
}
.hits {
  position: absolute;
  inset: -12px 0;
}
.hit {
  position: absolute;
  top: 0;
  bottom: 0;
  outline: none;
}
.bars li {
  transition: opacity 0.16s ease;
}
.bars:has(.is-tipped) li:not(.is-tipped) {
  opacity: 0.45;
}
.trend-plot {
  position: relative;
  margin-top: 18px;
}
.trend-plot .trend-svg {
  margin-top: 0;
}
.trend-tag {
  position: absolute;
  font-size: 0.75rem;
  font-weight: 700;
  transform: translateY(-150%);
}
.trend-tag.start {
  left: 0;
  color: var(--ink);
}
.trend-tag.end {
  right: 0;
  color: var(--brand);
}
.trend-foot {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin: 12px 0 0;
  font-size: 0.75rem;
  color: var(--ink-3);
}

.detail {
  display: grid;
  gap: 16px;
}
@media (min-width: 900px) {
  .detail {
    grid-template-columns: minmax(0, 5fr) minmax(0, 3fr);
    align-items: start;
  }
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 16px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.row:last-child {
  border-bottom: 0;
}
@media (min-width: 900px) {
  .row {
    grid-template-columns: minmax(0, 1fr) 72px 110px 110px;
    padding: 12px 0;
  }
  .row-sub {
    display: none !important;
  }
}
.row-head {
  padding-top: 0;
  border-bottom: 1px solid var(--ink);
  font-size: 0.75rem;
  color: var(--ink-3);
}
.r {
  text-align: right;
}
.row-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.row-title {
  font-weight: 700;
}
.row-sub,
.row-note {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.row-amount,
.row-run {
  text-align: right;
  font-weight: 700;
}
.row-amount {
  font-size: 1.0625rem;
}
.row-run {
  font-weight: 500;
  color: var(--ink-3);
}
.tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 700;
  background: var(--surface-2);
  color: var(--ink-2);
}
.tag.income {
  background: var(--activity-soft);
  color: var(--activity);
}
.tag.expense {
  background: var(--exam-soft);
  color: var(--exam);
}

.bars {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.bars li {
  display: grid;
  grid-template-columns: minmax(0, 6em) minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  font-size: 0.8125rem;
}
.bar-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bar-track {
  height: 8px;
  border-radius: 4px;
  background: var(--line);
  overflow: hidden;
}
.bar-track span {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--exam);
  transform-origin: left;
  animation: bar-in 700ms var(--ease-out) both;
}
@keyframes bar-in {
  from {
    transform: scaleX(0);
  }
}
.bar-amount {
  font-weight: 700;
  text-align: right;
}
.legend {
  margin: 16px 0 0;
  font-size: 0.75rem;
  color: var(--ink-3);
}
@media (max-width: 899.98px) {
  .desktop-only {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bar-track span {
    animation: none;
  }
}
</style>
