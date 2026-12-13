<script setup>
// 共學社群（SIG）/sig：學習資源（現在就能用）＋共學平台、解題系統（即將推出）。
// 內容在 src/constants/platforms.js（SIG_MODULES）和 src/constants/about.js（learningLinks）。
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { SIG_MODULES } from '@/constants/platforms'
import { learningLinks } from '@/constants/about'
import { safeUrl } from '@/utils/safeUrl'
</script>

<template>
  <main class="page">
    <PageHero title="共學社群">
      <p class="hero-lead">
        資訊科的 SIG（興趣小組）：一起學、一起解題。<strong>學習資源現在就能用</strong>，共學平台和解題系統正在準備中。
      </p>
    </PageHero>

    <div class="sheet">
      <!-- 三塊一覽：先講結論，哪些能用、哪些還在做 -->
      <ol v-reveal class="modules" aria-label="共學社群的內容">
        <li>
          <a href="#resources" class="module" data-cursor="看看">
            <span class="module-no num">01</span>
            <span class="module-name">學習資源</span>
            <span class="module-state is-live">可以用了</span>
          </a>
        </li>
        <li v-for="(m, i) in SIG_MODULES" :key="m.id">
          <a :href="`#${m.id}`" class="module" data-cursor="看看">
            <span class="module-no num">0{{ i + 2 }}</span>
            <span class="module-name">{{ m.label }}</span>
            <span class="module-state" :class="{ 'is-live': safeUrl(m.url) }">{{ safeUrl(m.url) ? '可以用了' : '即將推出' }}</span>
          </a>
        </li>
      </ol>

      <section id="resources" v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">學習資源</h2>
          <span class="head-note num">{{ learningLinks.length }} 個</span>
        </div>
        <p class="sub-lead">練程式、準備檢測和比賽，先從這些開始</p>
        <ul class="link-list link-list--2">
          <li v-for="l in learningLinks" :key="l.url">
            <a :href="l.url" target="_blank" rel="noopener" class="link-row" data-cursor="開啟 ↗">
              <span class="learn-text"><span>{{ l.label }}</span><span class="learn-note">{{ l.note }}</span></span>
              <AppIcon name="external" :size="16" class="link-go" />
            </a>
          </li>
        </ul>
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
.learn-text {
  display: grid;
  gap: 2px;
}
.learn-note {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-3);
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
