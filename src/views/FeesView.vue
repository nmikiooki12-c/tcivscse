<script setup>
// 科費收支 /fees：科學會收的科費和每一筆花費，只給資訊科的人看（規則 isCseMember）。
// 先講結論（這學年結餘多少），再照帳本順序列每一筆和當下的結算。資料在後台「科費收支」分頁輸入或從試算表匯入。
import { computed, ref, watch } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { useFees, totalsOf, formatMoney, signedMoney, withRunning } from '@/stores/fees'
import { useAuth } from '@/stores/auth'
import { formatDate, schoolYear } from '@/utils/date'

const { fees, terms, status } = useFees()
const { isOfficer } = useAuth()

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
</script>

<template>
  <main class="page">
    <PageHero title="科費收支">
      <p class="hero-lead">科學會收的科費，每一筆花在哪裡都列在這裡，全資訊科的同學都看得到。</p>
    </PageHero>

    <div class="sheet">
      <section v-if="status === 'guest'" class="section glass glass-card">
        <p class="notice">用學校帳號登入才看得到科費收支。</p>
        <RouterLink to="/login" class="btn">用學校帳號登入</RouterLink>
      </section>

      <section v-else-if="status === 'other'" class="section glass glass-card">
        <p class="notice">科費收支只有資訊科的同學和老師看得到。</p>
      </section>

      <p v-else-if="status === 'loading'" class="empty">讀取中…</p>
      <p v-else-if="status === 'error'" class="empty">讀不到科費收支，請重新整理再試一次。</p>

      <template v-else>
        <div v-if="terms.length > 1" class="chips term-chips" role="group" aria-label="學年度">
          <button v-for="t in terms" :key="t" type="button" class="chip" :aria-pressed="term === t" @click="term = t">{{ t }} 學年</button>
        </div>

        <!-- 結論：結餘最大，收入、支出在旁邊 -->
        <section class="section totals" aria-label="合計">
          <div class="section-head"><h2 class="section-title">{{ term }} 學年</h2></div>
          <div class="nums">
            <div class="num-block main">
              <p class="num-label">目前結餘</p>
              <p class="num-value num">{{ signedMoney(totals.balance) }}</p>
            </div>
            <div class="num-block">
              <p class="num-label">上期結餘</p>
              <p class="num-value small num">{{ signedMoney(totals.opening) }}</p>
            </div>
            <div class="num-block">
              <p class="num-label">收入</p>
              <p class="num-value small num">{{ formatMoney(totals.income) }}</p>
            </div>
            <div class="num-block">
              <p class="num-label">支出</p>
              <p class="num-value small num">{{ formatMoney(totals.expense) }}</p>
            </div>
          </div>
          <p v-if="lastUpdated" class="updated">最後更新 {{ fullDate(lastUpdated) }}・共 {{ list.filter((f) => f.kind !== 'opening').length }} 筆</p>
        </section>

        <section class="section" aria-label="每一筆">
          <div class="section-head"><h2 class="section-title">每一筆</h2></div>
          <p v-if="!list.length" class="empty">
            這學年還沒有收支紀錄，科學會整理好就會放上來。<template v-if="isOfficer">在後台「科費收支」分頁新增。</template>
          </p>
          <ul v-else class="rows" :class="{ dated: hasDates }">
            <li class="row row-head" aria-hidden="true">
              <span v-if="hasDates"></span><span>用途</span><span class="r">金額</span><span class="r">結算</span>
            </li>
            <li v-for="f in rows" :key="f.id" class="row" :class="{ opening: f.kind === 'opening' }">
              <span v-if="hasDates" class="row-date num">{{ f.date ? formatDate(f.date) : '' }}</span>
              <span class="row-main">
                <span class="row-title">{{ f.title }}</span>
                <span v-if="f.note" class="row-note">{{ f.note }}</span>
              </span>
              <span class="row-amount num" :class="f.kind">
                <template v-if="f.kind === 'opening'"><span class="sr-only">上期結餘</span>{{ signedMoney(f.amount) }}</template>
                <template v-else><span class="sr-only">{{ f.kind === 'income' ? '收入' : '支出' }}</span>{{ f.kind === 'income' ? '+' : '−' }}{{ formatMoney(f.amount) }}</template>
              </span>
              <span class="row-run num"><span class="sr-only">結算</span>{{ signedMoney(f.running) }}</span>
            </li>
          </ul>
          <p v-if="list.length" class="legend">「+」是收入、「−」是支出，最右邊是那一筆之後剩下多少，單位是新臺幣元。</p>
        </section>
      </template>
    </div>
  </main>
</template>

<style scoped>
.term-chips {
  margin-bottom: 8px;
}
.nums {
  display: grid;
  grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr));
  gap: 16px 24px;
  align-items: end;
  margin-top: 16px;
}
@media (max-width: 559.98px) {
  .nums {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .num-block.main {
    grid-column: 1 / -1;
  }
}
.num-label {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}
.num-value {
  margin: 4px 0 0;
  font-size: clamp(2.5rem, 7vw, 4rem);
  font-weight: 800;
  line-height: 1;
}
.num-value.small {
  font-size: clamp(1.25rem, 3vw, 1.75rem);
  color: var(--ink-2);
}
.updated {
  margin: 16px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.rows {
  list-style: none;
  margin: 0;
  padding: 0;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 7em 6.5em;
  gap: 12px;
  align-items: baseline;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.rows.dated .row {
  grid-template-columns: 6.5em minmax(0, 1fr) 7em 6.5em;
}
@media (max-width: 559.98px) {
  .rows.dated .row {
    grid-template-columns: minmax(0, 1fr) 6em 5.5em;
  }
  .rows.dated .row-date,
  .rows.dated .row-head > :first-child {
    display: none;
  }
  .row {
    grid-template-columns: minmax(0, 1fr) 6em 5.5em;
  }
}
.row-head {
  padding: 0 0 8px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}
.r {
  text-align: right;
}
.row.opening .row-title {
  color: var(--ink-2);
}
.row-run {
  font-family: var(--font-mono);
  font-size: 0.875rem;
  color: var(--ink-3);
  text-align: right;
  white-space: nowrap;
}
.row-date {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.row-main {
  display: grid;
  gap: 2px;
}
.row-title {
  font-weight: 700;
}
.row-note {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.row-amount {
  font-family: var(--font-mono);
  font-weight: 700;
  text-align: right;
  white-space: nowrap;
}
.row-amount.opening {
  font-weight: 500;
  color: var(--ink-2);
}
/* 收入、支出不用顏色分（顏色只留給考試、活動、放假），靠正負號和粗細 */
.row-amount.expense {
  font-weight: 500;
  color: var(--ink-2);
}
.legend {
  margin-top: 12px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
