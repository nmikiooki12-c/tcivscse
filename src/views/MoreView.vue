<script setup>
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { links } from '@/constants/links'
import { useSettings } from '@/stores/content'
import { useAuth } from '@/stores/auth'
import { freshmanSteps, freshmanFaq, departmentIntro, buildingGuide } from '@/constants/about'
import { BELL, bellStatus } from '@/constants/schedule'

// 網站暫時沒有登入入口；科幹登入後這裡會多一個「後台管理」
const { isOfficer } = useAuth()
const { settings } = useSettings()

const bellNow = bellStatus()
const currentSlot = bellNow.state === 'slot' ? bellNow.slot.label : null
</script>

<template>
  <main class="page">
    <PageHero title="更多">
      <p class="hero-lead">作息時間、常用連結、新生專區和科系簡介。</p>
    </PageHero>

    <div class="sheet">
    <RouterLink v-if="isOfficer" to="/admin" class="link-row admin-link">
      <span>後台管理</span>
      <AppIcon name="chevron-right" :size="18" class="link-go" />
    </RouterLink>

    <div class="split">
    <div>

    <section v-reveal class="section">
      <div class="section-head"><h2 class="section-title">常用連結</h2></div>
      <ul class="link-list">
        <li v-for="l in links.common" :key="l.label">
          <a :href="l.url" target="_blank" rel="noopener" class="link-row" data-cursor="開啟 ↗">
            <span>{{ l.label }}</span><AppIcon name="external" :size="16" class="link-go" />
          </a>
        </li>
        <li v-if="settings.igUrl">
          <a :href="settings.igUrl" target="_blank" rel="noopener" class="link-row" data-cursor="開啟 ↗">
            <span>科學會 Instagram</span><AppIcon name="external" :size="16" class="link-go" />
          </a>
        </li>
      </ul>
    </section>

    <section id="bell" v-reveal="120" class="section">
      <div class="section-head">
        <h2 class="section-title">作息時間</h2>
        <span class="head-note">以學校公告為準</span>
      </div>
      <table class="bell-table num">
        <tbody>
          <tr v-for="b in BELL" :key="b.label" :class="{ 'is-class': b.kind === 'class', 'is-now': b.label === currentSlot }">
            <th scope="row">{{ b.label }}</th>
            <td>{{ b.start }} – {{ b.end }}</td>
            <td class="bell-note">{{ b.label === currentSlot ? '現在' : b.note || '' }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section id="building" v-reveal="160" class="section">
      <div class="section-head"><h2 class="section-title">資訊大樓</h2></div>
      <p class="sub-lead">科辦在 1F，電腦教室在 3F</p>
      <ul class="floors">
        <li v-for="f in buildingGuide" :key="f.floor">
          <span class="floor num">{{ f.floor }}</span>
          <span>
            <span class="floor-rooms">{{ f.rooms }}</span>
            <span class="floor-note">{{ f.note }}</span>
          </span>
        </li>
      </ul>
    </section>

    </div>
    <div>
    <section id="freshman" v-reveal="120" class="section">
      <div class="section-head"><h2 class="section-title">新生專區</h2></div>
      <p class="sub-lead">剛進資訊科？先做這 {{ freshmanSteps.length }} 件事</p>
      <ol class="steps">
        <li v-for="(s, i) in freshmanSteps" :key="s.title" class="step">
          <span class="step-no num">{{ i + 1 }}</span>
          <div class="step-body">
            <p class="step-title">{{ s.title }}</p>
            <p class="step-desc">{{ s.desc }}</p>
            <RouterLink v-if="s.action?.to" :to="s.action.to" class="step-link">{{ s.action.label }} →</RouterLink>
            <a v-else-if="s.action?.href" :href="s.action.href" target="_blank" rel="noopener" class="step-link">{{ s.action.label }} ↗</a>
          </div>
        </li>
      </ol>
      <dl class="faq">
        <template v-for="f in freshmanFaq" :key="f.q">
          <dt>{{ f.q }}</dt>
          <dd>{{ f.a }}</dd>
        </template>
      </dl>
    </section>

    <section id="department" v-reveal="200" class="section">
      <div class="section-head"><h2 class="section-title">科系簡介</h2></div>
      <p class="sub-lead">{{ departmentIntro.lead }}</p>
      <h3 class="mini-title">學什麼</h3>
      <ul class="topics">
        <li v-for="t in departmentIntro.topics" :key="t.title">
          <p class="topic-title">{{ t.title }}</p>
          <p class="topic-desc">{{ t.desc }}</p>
        </li>
      </ul>
      <h3 class="mini-title">在校可以考的證照</h3>
      <table class="cert-table">
        <thead>
          <tr><th scope="col">職類</th><th scope="col">級別</th><th scope="col">大概什麼時候</th></tr>
        </thead>
        <tbody>
          <tr v-for="c in departmentIntro.certificates" :key="c.name + c.level">
            <td>{{ c.name }}</td><td>{{ c.level }}</td><td class="muted">{{ c.when }}</td>
          </tr>
        </tbody>
      </table>
      <h3 class="mini-title">畢業以後</h3>
      <ul class="future">
        <li v-for="f in departmentIntro.future" :key="f.title">
          <span class="future-title">{{ f.title }}</span><span class="future-desc">{{ f.desc }}</span>
        </li>
      </ul>
    </section>
    </div>
    </div>
    </div>
  </main>
</template>
<style scoped>

.head-note {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}

/* 作息表：上課的列是黑字，其他時段灰字；現在這一節前面一條紫線 */
.bell-table,
.cert-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9375rem;
}
.bell-table th,
.bell-table td,
.cert-table th,
.cert-table td {
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
  text-align: left;
  font-weight: 400;
}
.bell-table tr {
  color: var(--ink-3);
}
.bell-table tr.is-class {
  color: var(--ink);
}
.bell-table th {
  width: 6em;
  font-weight: 700;
}
.bell-table td:nth-child(2) {
  font-family: var(--font-mono);
  font-size: 0.875rem;
}
.bell-note {
  text-align: right !important;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.bell-table tr.is-now th {
  box-shadow: inset 3px 0 0 var(--brand);
  padding-left: 12px;
}
.bell-table tr.is-now .bell-note {
  color: var(--brand);
  font-weight: 700;
}
.cert-table th {
  font-size: 0.75rem;
  color: var(--ink-3);
  border-bottom-color: var(--line-strong);
}
.cert-table td:first-child {
  font-weight: 700;
}

/* 樓層：大號樓層數字在左，由上往下是 4F → 1F，跟真的大樓一樣 */
.floors {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
}
.floors li {
  display: grid;
  grid-template-columns: 3.2em minmax(0, 1fr);
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.floor {
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
}
.floor-rooms {
  display: block;
  font-weight: 700;
}
.floor-note {
  display: block;
  font-size: 0.875rem;
  color: var(--ink-2);
}

.admin-link {
  color: var(--ink);
  font-weight: 700;
  border-bottom: 1px solid var(--line);
  margin-bottom: 8px;
}

.split > div > .section:first-child {
  margin-top: 0;
}

.sub-lead {
  margin-top: 12px;
  font-size: 1.125rem;
  font-weight: 800;
  line-height: 1.5;
}
.steps {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}
/* 一步一列：左邊大號數字，細線分隔，不用色塊 */
.step {
  display: flex;
  gap: 18px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
}
.step-no {
  flex: none;
  width: 1.6em;
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1;
  color: var(--ink);
}
.step-title {
  font-weight: 700;
}
.step-desc {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.step-link {
  display: inline-block;
  margin-top: 6px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.step-link:disabled {
  opacity: 0.45;
}
.faq {
  margin: 20px 0 0;
}
.faq dt {
  margin-top: 12px;
  font-weight: 700;
}
.faq dd {
  margin: 2px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.mini-title {
  margin: 20px 0 8px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink-3);
}
.topics {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 0 32px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.topics li {
  padding: 14px 0;
  border-top: 1px solid var(--line);
}
.topic-title {
  font-weight: 700;
}
.topic-desc {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.future {
  margin: 0;
  padding: 0;
  list-style: none;
}
.future li {
  border-top: 1px solid var(--line);
  display: grid;
  grid-template-columns: 4em minmax(0, 1fr);
  gap: 12px;
  padding: 12px 0;
}
.future-title {
  font-weight: 700;
}
.future-desc {
  font-size: 0.9375rem;
  color: var(--ink-2);
}
</style>
