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
</script>

<template>
  <main class="page">
    <PageHero title="共學社群">
      <p class="hero-lead">{{ sig.lead }}</p>
    </PageHero>

    <div class="sheet">
      <!-- 三塊一覽：先講結論，哪些能用、哪些還在做 -->
      <ol v-reveal class="modules" aria-label="共學社群的內容">
        <li v-for="(m, i) in SIG_MODULES" :key="m.id">
          <a :href="`#${m.id}`" class="module" data-cursor="看看">
            <span class="module-no num">0{{ i + 1 }}</span>
            <span class="module-name">{{ m.label }}</span>
            <span class="module-state" :class="{ 'is-live': safeUrl(m.url) }">{{ safeUrl(m.url) ? '可以用了' : '即將推出' }}</span>
          </a>
        </li>
      </ol>

      <!-- 解題系統教學：怎麼用科網帳號登入、怎麼送出、結果怎麼看 -->
      <section id="oj-guide" v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">解題系統怎麼用<span class="tag num">How to</span></h2>
          <a :href="ojUrl" target="_blank" rel="noopener" class="section-link" data-cursor="開啟 ↗">開始解題</a>
        </div>
        <ol class="steps">
          <li v-for="(s, i) in sig.steps" :key="i">
            <span class="step-no num">{{ i + 1 }}</span>
            <span class="step-title">{{ s.title }}</span>
            <span class="step-text">{{ s.text }}</span>
          </li>
        </ol>

        <h3 class="sub-title">結果怎麼看</h3>
        <ul class="entries entries--ruled verdicts">
          <li v-for="v in OJ_GUIDE.verdicts" :key="v.code" class="entry">
            <span class="verdict-code num">{{ v.code }}</span>
            <span class="verdict-label">{{ v.label }}</span>
            <span class="verdict-text">{{ v.text }}</span>
          </li>
        </ul>

        <h3 class="sub-title">遇到問題</h3>
        <dl class="faq">
          <template v-for="(f, i) in sig.faq" :key="i">
            <dt>{{ f.q }}</dt>
            <dd>{{ f.a }}</dd>
          </template>
        </dl>
      </section>

      <section v-for="m in SIG_MODULES" :id="m.id" :key="m.id" v-reveal class="section soon">
        <div class="section-head">
          <h2 class="section-title">{{ m.label }}<span class="tag num">{{ m.tag }}</span></h2>
          <a v-if="safeUrl(m.url)" :href="safeUrl(m.url)" target="_blank" rel="noopener" class="section-link" data-cursor="開啟 ↗">前往</a>
          <span v-else class="soon-badge">即將推出</span>
        </div>
        <p class="sub-lead">{{ m.lead }}</p>
        <ul class="points">
          <li v-for="p in m.points" :key="p">{{ p }}</li>
        </ul>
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
.verdicts .entry {
  display: grid;
  grid-template-columns: 3.4em 5.5em minmax(0, 1fr);
  gap: 12px;
  align-items: baseline;
}
.verdict-code {
  font-family: var(--font-mono);
  font-weight: 700;
}
.verdict-label {
  font-weight: 700;
}
.verdict-text {
  color: var(--ink-2);
  font-size: 0.9375rem;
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
.modules {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  border-top: 2px solid var(--ink);
}
@media (min-width: 720px) {
  .modules {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .modules > li + li {
    border-left: 1px solid var(--line);
  }
}
.modules > li {
  border-bottom: 1px solid var(--line);
}
.module {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 12px;
  padding: 18px 4px;
  transition: background var(--dur-2) var(--ease-out);
}
@media (min-width: 720px) {
  .module {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    padding: 20px 20px 22px;
  }
}
@media (hover: hover) {
  .module:hover {
    background: var(--surface);
  }
}
.module-no {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.module-name {
  font-size: clamp(1.125rem, 1.8vw, 1.5rem);
  font-weight: 800;
}
.module-state {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}
.module-state.is-live {
  color: var(--ink);
  font-weight: 700;
}
.module-state.is-live::before {
  content: '● ';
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
.tag {
  margin-left: 10px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-3);
}
.soon-badge {
  padding: 3px 10px;
  border: 1px dashed var(--line-strong);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: var(--ink-3);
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
