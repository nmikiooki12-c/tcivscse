<script setup>
import { computed, defineAsyncComponent, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { useSettings, useSiteContent, useTeachers } from '@/stores/content'
import { useAuth } from '@/stores/auth'
import { TEACHERS_SOURCE } from '@/constants/teachers'
import { departmentHistory, curriculum, admissionRates, ADMISSION_SOURCE, learningLinks } from '@/constants/about'
import { safeUrl, safeInternalPath } from '@/utils/safeUrl'
import { craftResults } from '@/constants/competitions'

// 網站暫時沒有登入入口；科幹登入後這裡會多一個「後台管理」
const { isOfficer } = useAuth()
const { settings } = useSettings()
// 連結、新生專區、科系簡介：後台「網站內容」分頁改，沒改過就是預設內容
const { content } = useSiteContent()
const { teachers, retired, usingDefault } = useTeachers()

// 彩蛋（3D 模型只有觸發時才下載）
const StandeeViewer = defineAsyncComponent(() => import('@/components/eggs/StandeeViewer.vue'))
const standee = ref(false)
function teacherTap(t) {
  if (t.title === '科主任') standee.value = true
}

// 最上面的目錄：先看到這頁有什麼、可以去哪
const latestCraft = craftResults[0]
const directory = [
  { to: '/sig', title: '共學社群', desc: '解題系統上線了；學習資源、共學平台即將推出', tag: '解題系統' },
  { to: '/awards', title: '競賽成績', desc: `${latestCraft.year} 工科賽・歷屆技藝、技能競賽` },
  { to: { hash: '#department' }, title: '科系簡介', desc: '學什麼、課程、證照、升學' },
  { to: { hash: '#freshman' }, title: '新生專區', desc: '剛進資訊科先做這幾件事' },
  { to: { hash: '#teachers' }, title: '教師團隊', desc: '資訊科的老師' }
]

const links = computed(() => content.value.links.items.filter((l) => safeUrl(l.url)))
const departmentIntro = computed(() => content.value.intro)
const latestRate = admissionRates[0]
// 長條從 70% 開始畫，差幾個百分點才看得出來（數字照實寫在旁邊）
const rateWidth = (r) => `${Math.max(0, Math.min(1, (r - 70) / 30)) * 100}%`
const totalCourses = curriculum.reduce((n, y) => n + y.courses.length, 0)
// 步驟的連結：預設內容是 action: { label, to|href }，後台存的是 linkLabel、link（/開頭是站內頁面）
const freshmanSteps = computed(() =>
  content.value.freshman.steps.map((s) => {
    if (s.action) return s
    if (!s.link || !s.linkLabel) return { ...s, action: null }
    if (s.link.startsWith('/')) {
      const to = safeInternalPath(s.link)
      return { ...s, action: to ? { label: s.linkLabel, to } : null }
    }
    const href = safeUrl(s.link)
    return { ...s, action: href ? { label: s.linkLabel, href } : null }
  })
)
</script>

<template>
  <main class="page">
    <PageHero title="關於資訊科">
      <p class="hero-lead">科系簡介、新生專區、老師和常用連結都在這頁。也可以點右上角的頭像，從選單直接跳到想看的那一段。</p>
    </PageHero>

    <div class="sheet">
    <RouterLink v-if="isOfficer" to="/admin" class="link-row admin-link">
      <span>後台管理</span>
      <AppIcon name="chevron-right" :size="18" class="link-go" />
    </RouterLink>

    <ol v-reveal class="directory" aria-label="這頁有什麼">
      <li v-for="(d, i) in directory" :key="d.title">
        <RouterLink :to="d.to" class="dir-item" data-cursor="前往">
          <span class="dir-no num">0{{ i + 1 }}</span>
          <span class="dir-title">{{ d.title }}<span v-if="d.tag" class="dir-tag">{{ d.tag }}</span></span>
          <span class="dir-desc">{{ d.desc }}</span>
          <AppIcon name="chevron-right" :size="18" class="dir-go" />
        </RouterLink>
      </li>
    </ol>

    <div class="split">
    <div>

    <section id="links" v-reveal class="section">
      <div class="section-head"><h2 class="section-title">常用連結</h2></div>
      <ul class="link-list">
        <li v-for="l in links" :key="l.label">
          <a :href="safeUrl(l.url)" target="_blank" rel="noopener" class="link-row" data-cursor="開啟 ↗">
            <span>{{ l.label }}</span><AppIcon name="external" :size="16" class="link-go" />
          </a>
        </li>
        <li v-for="l in learningLinks" :key="l.url">
          <a :href="l.url" target="_blank" rel="noopener" class="link-row" data-cursor="開啟 ↗">
            <span class="learn-text"><span>{{ l.label }}</span><span class="learn-note">{{ l.note }}</span></span>
            <AppIcon name="external" :size="16" class="link-go" />
          </a>
        </li>
        <li v-if="settings.igUrl">
          <a :href="settings.igUrl" target="_blank" rel="noopener" class="link-row" data-cursor="開啟 ↗">
            <span>科學會 Instagram</span><AppIcon name="external" :size="16" class="link-go" />
          </a>
        </li>
      </ul>
    </section>


    <section id="teachers" v-reveal="200" class="section">
      <div class="section-head">
        <h2 class="section-title">教師團隊</h2>
        <span class="head-note num">{{ teachers.length }} 位</span>
      </div>
      <p class="sub-lead">資訊科的老師，科主任是{{ teachers.find((t) => t.title === '科主任')?.name ?? '—' }}老師</p>
      <ul class="teachers">
        <li v-for="t in teachers" :key="t.id" class="teacher" @click="teacherTap(t)">
          <img v-if="t.photo" :src="t.photo" :alt="t.name" class="teacher-photo" loading="lazy" />
          <div>
            <p class="teacher-name">{{ t.name }}<span class="teacher-title">{{ t.title }}</span></p>
            <p v-if="t.education" class="teacher-line">{{ t.education }}</p>
            <p v-if="t.certificates" class="teacher-line teacher-cert">{{ t.certificates }}</p>
          </div>
        </li>
      </ul>
      <details v-if="retired.length" class="retired">
        <summary>退休、已離校的老師（{{ retired.length }} 位）</summary>
        <p class="retired-list">{{ retired.map((t) => t.name).join('、') }}</p>
      </details>
      <p v-if="usingDefault" class="source">
        資料來源：<a :href="TEACHERS_SOURCE" target="_blank" rel="noopener">資訊科官網「教師團隊」</a>
      </p>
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
      <h3 class="mini-title">三年的專業課程<span class="mini-note num">{{ totalCourses }} 門</span></h3>
      <ol class="curriculum">
        <li v-for="y in curriculum" :key="y.year">
          <span class="cur-year">{{ y.year }}</span>
          <span class="cur-list">
            <span v-for="c in y.courses" :key="c" class="cur-course">{{ c }}</span>
          </span>
        </li>
      </ol>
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
      <h3 class="mini-title">科史</h3>
      <p class="history-summary">{{ departmentHistory.summary }}</p>
      <ol class="heads" aria-label="歷任科主任">
        <li v-for="(h, i) in departmentHistory.heads" :key="h.name" :class="{ 'is-now': !h.to }">
          <span class="head-no num">第 {{ i + 1 }} 任</span>
          <span class="head-name">{{ h.name }}</span>
          <span class="head-years num">{{ h.from }}–{{ h.to || '現在' }}</span>
        </li>
      </ol>
      <p class="exam-sites">
        資訊科也是這些技術士檢定的術科考場：<strong>{{ departmentHistory.examSites.join('、') }}</strong>，術科在自己熟悉的教室考。
      </p>
      <h3 class="mini-title">升學</h3>
      <p class="rate-lead">
        {{ latestRate.year }} 年畢業的學長姐，<strong class="num">{{ latestRate.rate }}%</strong> 考上國立學校
      </p>
      <ul class="rates" aria-label="歷年畢業生錄取國立學校比例">
        <li v-for="r in admissionRates" :key="r.year">
          <span class="rate-year num">{{ r.year }}</span>
          <span class="rate-bar" aria-hidden="true"><span :style="{ width: rateWidth(r.rate) }"></span></span>
          <span class="rate-num num">{{ r.rate.toFixed(2) }}%</span>
        </li>
      </ul>
      <p class="source">資料來源：<a :href="ADMISSION_SOURCE" target="_blank" rel="noopener">資訊科官網「畢業生國立學校錄取率」</a></p>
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
    <StandeeViewer v-if="standee" @close="standee = false" />
  </main>
</template>
<style scoped>
.teachers {
  margin: 0;
  padding: 0;
  list-style: none;
}
.teacher {
  display: flex;
  gap: 14px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.teacher-photo {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  flex: none;
}
.teacher-name {
  margin: 0;
  font-weight: 700;
}
.teacher-title {
  margin-left: 8px;
  color: var(--ink-3);
  font-size: 0.85rem;
  font-weight: 500;
}
.teacher-line {
  margin: 4px 0 0;
  color: var(--ink-2);
  font-size: 0.875rem;
  line-height: 1.6;
}
.teacher-cert {
  color: var(--ink-3);
  font-size: 0.8125rem;
}
.retired {
  margin-top: 14px;
  color: var(--ink-3);
  font-size: 0.875rem;
}
.retired summary {
  cursor: pointer;
}
.retired-list {
  margin: 8px 0 0;
  line-height: 1.7;
}
.source {
  margin: 14px 0 0;
  color: var(--ink-3);
  font-size: 0.8125rem;
}
.source a {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.head-note {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}

.cert-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9375rem;
}
.cert-table th,
.cert-table td {
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
  text-align: left;
  font-weight: 400;
}
.cert-table th {
  font-size: 0.75rem;
  color: var(--ink-3);
  border-bottom-color: var(--line-strong);
}
.cert-table td:first-child {
  font-weight: 700;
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
.mini-note {
  margin-left: 8px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 400;
}

/* 學習資源：名稱下面一行小字說明 */
.learn-text {
  display: grid;
  gap: 2px;
}
.learn-note {
  font-size: 0.8125rem;
  color: var(--ink-3);
}


/* 課程：一個年級一列，課名用細分隔排成一段，不用色塊標籤 */
.curriculum {
  margin: 0;
  padding: 0;
  list-style: none;
}
.curriculum li {
  display: grid;
  grid-template-columns: 3.5em minmax(0, 1fr);
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--line);
}
.cur-year {
  font-weight: 800;
}
.cur-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 0;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.cur-course:not(:last-child)::after {
  content: '／';
  margin: 0 6px;
  color: var(--line-strong);
}

/* 升學：一句結論在上，下面是歷年細長條（從 70% 開始畫） */
.rate-lead {
  margin-top: 4px;
  font-size: 1.0625rem;
  font-weight: 700;
}
.rate-lead strong {
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.rates {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.rates li {
  display: grid;
  grid-template-columns: 3em minmax(0, 1fr) 4.5em;
  align-items: center;
  gap: 12px;
  padding: 7px 0;
  border-bottom: 1px solid var(--line);
}
.rate-year,
.rate-num {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.rate-num {
  text-align: right;
  color: var(--ink);
}
.rate-bar {
  height: 2px;
  background: var(--line);
}
.rate-bar > span {
  display: block;
  height: 100%;
  background: var(--ink);
}
.rates li:first-child .rate-bar > span {
  height: 4px;
  margin-top: -1px;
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
/* 科史：歷任科主任排成一條時間軸（電腦橫的、手機直的），現任那格用「目前所在」的紫色細線 */
.history-summary {
  margin-top: 8px;
  color: var(--ink-2);
  line-height: 1.8;
}
.heads {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  margin: 18px 0 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line-strong);
}
.heads li {
  display: grid;
  gap: 2px;
  padding: 12px 10px 12px 0;
  border-top: 2px solid transparent;
  margin-top: -1px;
}
.heads li.is-now {
  border-top-color: var(--brand);
}
.head-no,
.head-years {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.head-name {
  font-weight: 700;
}
@media (max-width: 719.98px) {
  .heads {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 16px;
  }
}
.exam-sites {
  margin-top: 16px;
  color: var(--ink-2);
  line-height: 1.8;
}
.exam-sites strong {
  color: var(--ink);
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

/* ---------- 目錄 ---------- */
.directory {
  list-style: none;
  margin: 0 0 16px;
  padding: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  border-top: 2px solid var(--ink);
}
@media (min-width: 720px) {
  .directory {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 48px;
  }
}
@media (min-width: 1100px) {
  .directory {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.directory > li {
  border-bottom: 1px solid var(--line);
}
.dir-item {
  display: grid;
  grid-template-columns: 2.4em minmax(0, 1fr) auto;
  grid-template-areas: 'no title go' 'no desc go';
  align-items: center;
  column-gap: 8px;
  padding: 16px 0;
}
.dir-no {
  grid-area: no;
  align-self: start;
  padding-top: 0.35em;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.dir-title {
  grid-area: title;
  font-size: 1.125rem;
  font-weight: 800;
}
.dir-tag {
  margin-left: 8px;
  padding: 1px 7px;
  border: 1px dashed var(--line-strong);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 500;
  vertical-align: 0.15em;
  color: var(--ink-3);
}
.dir-desc {
  grid-area: desc;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.dir-go {
  grid-area: go;
  color: var(--ink-3);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
@media (hover: hover) {
  .dir-item:hover .dir-go {
    color: var(--ink);
    transform: translateX(4px);
  }
  .dir-item:hover .dir-title {
    text-decoration: underline;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 4px;
  }
}
.dir-item:active {
  opacity: 0.6;
}
</style>
