<script setup>
// 共學社群（SIG）/sig：學習資源、共學平台、解題系統（解題系統已上線，另外兩塊即將推出）。
// 說明、三塊、教學步驟、常見問題在後台「共學社群」分頁改（content/sig），沒改過就用 src/constants/platforms.js。
import { computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { OJ_GUIDE, OJ_URL } from '@/constants/platforms'
import { useSiteContent, sigModules } from '@/stores/content'
import { safeUrl } from '@/utils/safeUrl'

const { content } = useSiteContent()
const sig = computed(() => content.value.sig)
const SIG_MODULES = computed(() => sigModules(sig.value.modules))
const ojUrl = computed(() => safeUrl(SIG_MODULES.value.find((m) => m.id === 'oj')?.url) || OJ_URL)
// 已經能用的放最上面大大的，還在做的縮成一列小的
const liveModules = computed(() => SIG_MODULES.value.filter((m) => safeUrl(m.url)))
const soonModules = computed(() => SIG_MODULES.value.filter((m) => !safeUrl(m.url)))
</script>

<template>
  <main class="page">
    <PageHero title="共學社群">
      <p class="hero-lead">{{ sig.lead }}</p>
    </PageHero>

    <div class="sheet">
      <!-- 能用的先講：解題系統放最上面，一個大按鈕直接開始；右邊一片玻璃是「結果怎麼看」 -->
      <div class="sig-top">
      <section v-for="m in liveModules" :id="m.id" :key="m.id" v-reveal class="live">
        <span class="state-kicker">可以用了</span>
        <h2 class="live-title">{{ m.label }}<span v-if="m.tag" class="live-alias">{{ m.tag }}</span></h2>
        <p class="live-lead">{{ m.lead }}</p>
        <ul class="points">
          <li v-for="p in m.points" :key="p">{{ p }}</li>
        </ul>
        <div class="live-actions">
          <a :href="safeUrl(m.url)" target="_blank" rel="noopener" class="btn live-go" data-cursor="開啟 ↗">
            {{ m.id === 'oj' ? '開始解題' : `前往${m.label}` }}<span aria-hidden="true">↗</span>
          </a>
          <a v-if="m.id === 'oj'" href="#oj-guide" class="btn btn--plain">第一次用？看教學</a>
        </div>
      </section>
      <section v-reveal="80" class="verdict-card" aria-labelledby="verdicts-title">
        <h3 id="verdicts-title" class="verdict-head">結果怎麼看</h3>
        <ul class="verdicts">
          <li v-for="v in OJ_GUIDE.verdicts" :key="v.code" :class="`v--${v.code.toLowerCase()}`">
            <span class="verdict-code num">{{ v.code }}</span>
            <b class="verdict-label">{{ v.label }}</b>
            <span class="verdict-text">{{ v.text }}</span>
          </li>
        </ul>
      </section>
      </div>

      <!-- 共學筆記：資訊科同學互相分享筆記（站內功能，已上線） -->
      <section id="notes" v-reveal class="live">
        <span class="state-kicker">可以用了</span>
        <h2 class="live-title">共學筆記</h2>
        <p class="live-lead">資訊科的同學互相分享筆記：貼一個好用的連結，或自己寫一篇。只有資訊科的同學和老師看得到。</p>
        <div class="live-actions">
          <RouterLink to="/sig/notes" class="btn live-go" data-cursor="看筆記">看共學筆記<span aria-hidden="true">→</span></RouterLink>
        </div>
      </section>

      <!-- 還在做的：縮成小小一列 -->
      <ul v-if="soonModules.length" v-reveal class="soon-list" aria-label="即將推出">
        <li v-for="m in soonModules" :id="m.id" :key="m.id" class="soon-item">
          <span class="soon-name">{{ m.label }}</span>
          <span class="soon-lead">{{ m.lead }}</span>
          <span class="soon-state">即將推出</span>
        </li>
      </ul>

      <!-- 解題系統教學：怎麼用科網帳號登入、怎麼送出、結果怎麼看 -->
      <section id="oj-guide" v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">解題系統怎麼用</h2>
          <a :href="ojUrl" target="_blank" rel="noopener" class="section-link" data-cursor="開啟 ↗">開始解題</a>
        </div>
        <ol class="steps">
          <li v-for="(s, i) in sig.steps" :key="i">
            <span class="step-no num">{{ i + 1 }}</span>
            <span class="step-title">{{ s.title }}</span>
            <span class="step-text">{{ s.text }}</span>
          </li>
        </ol>

        <h3 class="sub-title">遇到問題</h3>
        <dl class="faq">
          <div v-for="(f, i) in sig.faq" :key="i">
            <dt>{{ f.q }}</dt>
            <dd>{{ f.a }}</dd>
          </div>
        </dl>
      </section>

    </div>
  </main>
</template>

<style scoped>
/* 解題系統教學 */
.steps {
  list-style: none;
  margin: 0;
  padding: 0;
}
.steps li {
  display: grid;
  grid-template-columns: 2.2em minmax(0, 1fr);
  column-gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.step-no {
  grid-row: 1 / span 2;
  font-family: var(--font-mono);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--ink-3);
}
.step-title {
  font-weight: 700;
}
.step-text {
  color: var(--ink-2);
  font-size: 0.9375rem;
}
.sub-title {
  margin: 32px 0 6px;
  font-size: 1rem;
  font-weight: 800;
}
/* 結果怎麼看：一片玻璃卡，代碼用各自的顏色小標籤（2026-12-17 新版 UI） */
.verdict-card {
  margin: 16px 0 0;
  padding: 22px 24px;
  border: 1px solid var(--glass-border);
  border-radius: 28px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  backdrop-filter: blur(16px) saturate(180%);
  box-shadow: var(--glass-shadow);
}
.verdict-head {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 800;
}
.verdicts {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
}
.verdicts li {
  display: grid;
  grid-template-columns: 44px 4.6em minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
}
.verdicts li:last-child {
  border-bottom: 0;
}
.verdict-code {
  padding: 3px 0;
  border-radius: 8px;
  background: var(--brand-soft);
  color: var(--lens-ink);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  font-weight: 700;
  text-align: center;
}
.v--ac .verdict-code { background: var(--activity-soft); color: var(--activity); }
.v--wa .verdict-code { background: var(--exam-soft); color: var(--exam); }
.v--tle .verdict-code { background: var(--holiday-soft); color: var(--holiday); }
.verdict-label {
  font-size: 0.875rem;
}
.verdict-text {
  color: var(--ink-2);
  font-size: 0.8125rem;
}
.state-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 12px;
  background: var(--activity-soft);
  color: var(--activity);
  font-size: 0.75rem;
  font-weight: 700;
}
.state-kicker::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
@media (min-width: 900px) {
  :root:not(.m-app) .sig-top {
    display: grid;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 24px;
    align-items: start;
  }
  :root:not(.m-app) .live {
    padding: 28px 30px;
    border: 1px solid var(--glass-border);
    border-radius: 32px;
    background: var(--glass-bg);
    -webkit-backdrop-filter: blur(16px) saturate(180%);
    backdrop-filter: blur(16px) saturate(180%);
    box-shadow: var(--glass-shadow);
  }
  :root:not(.m-app) .live-title {
    margin-top: 14px;
    font-size: 2.25rem;
  }
  :root:not(.m-app) .verdict-card {
    margin: 0;
  }
  /* 即將推出：兩張虛線框 */
  :root:not(.m-app) .soon-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    margin: 24px 0 8px;
  }
  :root:not(.m-app) .soon-item {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'name state' 'lead state';
    padding: 18px 22px;
    border: 1.5px dashed var(--line-strong);
    border-radius: 24px;
  }
  :root:not(.m-app) .soon-name { grid-area: name; font-size: 1rem; }
  :root:not(.m-app) .soon-lead { grid-area: lead; white-space: normal; font-size: 0.8125rem; color: var(--ink-2); }
  :root:not(.m-app) .soon-state { grid-area: state; align-self: center; }
  /* 教學五步：一排五張淺灰小卡，數字是黑色圓 */
  :root:not(.m-app) .steps {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 12px;
    margin-top: 16px;
  }
  :root:not(.m-app) .steps li {
    display: block;
    padding: 16px;
    border: 0;
    border-radius: 20px;
    background: var(--surface-2);
  }
  :root:not(.m-app) .step-no {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    margin-bottom: 10px;
    border-radius: 50%;
    background: var(--ink);
    color: var(--bg);
    font-size: 0.8125rem;
  }
  :root:not(.m-app) .step-title {
    display: block;
    font-size: 0.875rem;
  }
  :root:not(.m-app) .step-text {
    display: block;
    margin-top: 4px;
    font-size: 0.75rem;
    color: var(--ink-2);
  }
  :root:not(.m-app) .faq {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }
}
.faq dt {
  margin-top: 12px;
  font-weight: 700;
}
.faq dd {
  margin: 2px 0 0;
  color: var(--ink-2);
  font-size: 0.9375rem;
}
/* 能用的：大區塊 */
.live {
  padding: 4px 0 36px;
  border-bottom: 1px solid var(--line);
}
.live-title {
  margin: 8px 0 0;
  font-size: clamp(2rem, 4.4vw, 3rem);
  font-weight: 900;
  line-height: 1.15;
}
.live-lead {
  margin: 8px 0 14px;
  font-size: clamp(1rem, 1.4vw, 1.125rem);
  color: var(--ink-2);
}
.live .points {
  max-width: 40em;
}
.live-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 24px;
}
.live-go {
  gap: 8px;
  padding: 14px 28px;
  font-size: 1.0625rem;
}
/* 還在做的：一列小字 */
.soon-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.soon-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: baseline;
  column-gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.soon-name {
  font-weight: 800;
}
.soon-lead {
  font-size: 0.875rem;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.head-note {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.sub-lead {
  margin: 8px 0 12px;
  color: var(--ink-2);
}
/* 標題後面的別名（Online Judge）：一般字、小一號、淡一點，不加框 */
.live-alias {
  margin-left: 0.4em;
  font-size: 0.42em;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--ink-3);
}
.soon-state {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
  white-space: nowrap;
}
.points {
  list-style: none;
  margin: 0;
  padding: 0;
}
.points li {
  position: relative;
  padding: 12px 0 12px 22px;
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
}
.points li::before {
  content: '';
  position: absolute;
  left: 2px;
  top: 1.35em;
  width: 8px;
  height: 1.5px;
  background: var(--ink-3);
}
</style>
