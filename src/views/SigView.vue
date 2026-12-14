<script setup>
// 共學社群（SIG）/sig：學習資源、共學平台、解題系統（解題系統已上線，另外兩塊即將推出）。
// 說明、三塊、教學步驟、常見問題在後台「共學社群」分頁改（content/sig），沒改過就用 src/constants/platforms.js。
import { computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { OJ_GUIDE, OJ_URL } from '@/constants/platforms'
import { useSiteContent, sigModules } from '@/stores/content'
import { safeUrl } from '@/utils/safeUrl'
import AppIcon from '@/components/AppIcon.vue'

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
      <!-- 能用的先講：解題系統放最上面，一個大按鈕直接開始 -->
      <section v-for="m in liveModules" :id="m.id" :key="m.id" v-reveal class="live">
        <span class="live-state">可以用了</span>
        <h2 class="live-title">{{ m.label }}<span class="tag num">{{ m.tag }}</span></h2>
        <p class="live-lead">{{ m.lead }}</p>
        <ul class="points">
          <li v-for="p in m.points" :key="p">{{ p }}</li>
        </ul>
        <div class="live-actions">
          <a :href="safeUrl(m.url)" target="_blank" rel="noopener" class="btn live-go" data-cursor="開啟 ↗">
            {{ m.id === 'oj' ? '開始解題' : `前往${m.label}` }}<AppIcon name="external" :size="16" class="btn-ext" />
          </a>
          <a v-if="m.id === 'oj'" href="#oj-guide" class="btn btn--plain">第一次用？看教學</a>
        </div>
      </section>

      <!-- 還在做的：縮成小小一列 -->
      <ul v-if="soonModules.length" v-reveal class="soon-list" aria-label="即將推出">
        <li v-for="m in soonModules" :id="m.id" :key="m.id" class="soon-item">
          <span class="soon-name">{{ m.label }}</span>
          <span class="soon-lead">{{ m.lead }}</span>
          <span class="soon-badge">即將推出</span>
        </li>
      </ul>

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
/* 能用的：大區塊 */
.live {
  padding: 4px 0 36px;
  border-bottom: 1px solid var(--line);
}
.live-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--brand);
}
.live-state::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  animation: live-pulse 2.4s var(--ease-out) infinite;
}
@keyframes live-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
@media (prefers-reduced-motion: reduce) {
  .live-state::before {
    animation: none;
  }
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
