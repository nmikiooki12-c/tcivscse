<script setup>
import { DEPT_SITE } from '@/constants/dept'
import { computed, defineAsyncComponent, ref } from 'vue'
import { useRoute } from 'vue-router'
import { isFound } from '@/eggs'
import AppIcon from '@/components/AppIcon.vue'
import LinkGroups from '@/components/LinkGroups.vue'
import PageHero from '@/components/PageHero.vue'
import { useSiteContent, useTeachers } from '@/stores/content'
import { useAuth } from '@/stores/auth'
import { TEACHERS_SOURCE } from '@/constants/teachers'
import { departmentHistory, curriculum } from '@/constants/about'
import { safeUrl, safeInternalPath } from '@/utils/safeUrl'

// 網站暫時沒有登入入口；科幹登入後這裡會多一個「後台管理」
const { isOfficer } = useAuth()
// 連結、新生專區、科系簡介：後台「網站內容」分頁改，沒改過就是預設內容
const { content } = useSiteContent()
const { teachers, retired, usingDefault } = useTeachers()
const headTeacher = computed(() => teachers.value.find((t) => t.title === '科主任')?.name ?? '')

// 彩蛋（3D 模型只有觸發時才下載）
const StandeeViewer = defineAsyncComponent(() => import('@/components/eggs/StandeeViewer.vue'))
const standee = ref(useRoute().query.play === 'standee' && isFound('standee')) // 找到過的人從「我的帳號」的彩蛋再看
function teacherTap(t) {
  if (t.title === '科主任') standee.value = true
}

// 最上面的一排跳轉膠囊
const jumps = [
  { id: 'department', title: '科系簡介' },
  { id: 'courses', title: '課程' },
  { id: 'certs', title: '證照' },
  { id: 'freshman', title: '新生專區' },
  { id: 'teachers', title: '教師團隊' },
  { id: 'links', title: '常用連結' }
]
function jump(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(history.state, '', '#' + id)
}
const TOPIC_ICONS = ['code', 'shield', 'oj', 'book']

const departmentIntro = computed(() => content.value.intro)
const totalCourses = curriculum.reduce((n, y) => n + y.courses.length, 0)
// 步驟的連結：預設內容是 action: { label, to|href }，後台存的是 linkLabel、link（/開頭是站內頁面）
const freshmanSteps = computed(() =>
  content.value.freshman.steps.map((s) => {
    // action 是預設內容（CONTENT_DEFAULTS）用的；Firestore 存的資料也可能帶 action，一樣要過網址檢查，
    // 不然科幹從 console 寫進 javascript: 網址就能在別人（包括管理員）點的時候執行。
    if (s.action) {
      const a = s.action
      if (a.to) {
        const to = safeInternalPath(a.to)
        return { ...s, action: to ? { label: String(a.label || ''), to } : null }
      }
      const href = a.href ? safeUrl(a.href) : null
      return { ...s, action: href ? { label: String(a.label || ''), href } : null }
    }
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
      <p class="hero-lead">科系簡介、新生專區、老師和常用連結都在這頁。也可以從頭像選單直接跳到想看的那一段。</p>
    </PageHero>

    <div class="sheet">
    <RouterLink v-if="isOfficer" to="/admin" class="link-row admin-link">
      <span>後台管理</span>
      <AppIcon name="chevron-right" :size="18" class="link-go" />
    </RouterLink>

    <nav class="more-nav" aria-label="這頁有什麼">
      <a v-for="(d, i) in jumps" :key="d.id" :href="'#' + d.id" class="jump" @click.prevent="jump(d.id)"><span class="num">0{{ i + 1 }}</span>{{ d.title }}</a>
      <RouterLink to="/sig" class="jump">共學社群</RouterLink>
      <RouterLink to="/awards" class="jump">競賽成績</RouterLink>
    </nav>

    <div class="gstack">
    <section id="department" v-reveal class="glass gcard intro">
      <p class="intro-eyebrow">{{ departmentHistory.founded }}成立</p>
      <h2 class="intro-title">{{ departmentIntro.lead }}</h2>
      <ul class="topics">
        <li v-for="(t, i) in departmentIntro.topics" :key="t.title">
          <span class="topic-icon"><AppIcon :name="TOPIC_ICONS[i % TOPIC_ICONS.length]" :size="20" /></span>
          <span>
            <p class="topic-title">{{ t.title }}</p>
            <p class="topic-desc">{{ t.desc }}</p>
          </span>
        </li>
      </ul>
      <p class="source">資料來源：<a :href="DEPT_SITE" target="_blank" rel="noopener">資訊科官網</a></p>
    </section>

    <section id="courses" v-reveal class="glass gcard">
      <div class="gcard-head"><h2 class="gcard-title">三年的專業課程</h2><span class="gcard-note num">{{ totalCourses }} 門</span></div>
      <!-- 紫色和白色的課差在哪：一行說明，不然只看得到顏色不一樣 -->
      <p class="cur-key"><span class="cur-course lab">實習課</span><span class="cur-course">學科</span>實習課在實驗室動手做，學科在教室上</p>
      <ol class="curriculum">
        <li v-for="y in curriculum" :key="y.year">
          <span class="cur-year">{{ y.year }}<span class="num">{{ y.courses.length }} 門</span></span>
          <span class="cur-list">
            <span v-for="c in y.courses" :key="c" class="cur-course" :class="{ lab: c.includes('實習') }">{{ c }}</span>
          </span>
        </li>
      </ol>
      <p class="source">資料來源：<a :href="DEPT_SITE" target="_blank" rel="noopener">資訊科官網</a></p>
    </section>

    <div class="pair">
    <section id="certs" v-reveal class="glass gcard">
      <div class="gcard-head"><h2 class="gcard-title">在校可以考的證照</h2></div>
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
      <p class="exam-sites">
        資訊科也是這些技術士檢定的術科考場：<strong>{{ departmentHistory.examSites.join('、') }}</strong>，術科在自己熟悉的教室考。
      </p>
    </section>

    <section id="freshman" v-reveal class="glass gcard">
      <div class="gcard-head"><h2 class="gcard-title">新生專區</h2><span class="gcard-note">先做這 {{ freshmanSteps.length }} 件事</span></div>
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
    </div>

    <section id="teachers" v-reveal class="glass gcard">
      <div class="gcard-head">
        <h2 class="gcard-title">教師團隊</h2>
        <!-- 讀取中（還沒有老師）不顯示「0 位・科主任—老師」這種半成品，讀到才出現 -->
        <span v-if="teachers.length" class="gcard-note num">{{ teachers.length }} 位<template v-if="headTeacher">・科主任{{ headTeacher }}老師</template></span>
        <span v-else class="gcard-note">讀取中…</span>
      </div>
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

    <div class="pair">
    <section id="history" v-reveal class="glass gcard">
      <div class="gcard-head"><h2 class="gcard-title">科史</h2></div>
      <p class="history-summary">{{ departmentHistory.summary }}</p>
      <ol class="heads" aria-label="歷任科主任">
        <li v-for="(h, i) in departmentHistory.heads" :key="h.name" :class="{ 'is-now': !h.to }">
          <span class="head-no num">第 {{ i + 1 }} 任</span>
          <span class="head-name">{{ h.name }}</span>
          <span class="head-years num">{{ h.from }}–{{ h.to || '現在' }}</span>
        </li>
      </ol>
    </section>
    <section id="future" v-reveal class="glass gcard">
      <div class="gcard-head"><h2 class="gcard-title">畢業以後</h2></div>
      <ul class="future">
        <li v-for="f in departmentIntro.future" :key="f.title">
          <span class="future-title">{{ f.title }}</span><span class="future-desc">{{ f.desc }}</span>
        </li>
      </ul>
    </section>
    </div>

    <section id="links" v-reveal class="glass gcard">
      <div class="gcard-head"><h2 class="gcard-title">常用連結</h2></div>
      <LinkGroups />
    </section>
    </div>
    </div>
    <StandeeViewer v-if="standee" @close="standee = false" />
  </main>
</template>
<style scoped>
.more-nav {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  margin: 0 0 16px;
  padding: 2px;
}
.more-nav::-webkit-scrollbar {
  display: none;
}
.jump {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--surface);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
  color: var(--ink);
  font-weight: 600;
  font-size: 0.875rem;
  text-decoration: none;
  transition: transform 160ms var(--ease-out), color 160ms ease;
}
.jump .num {
  color: var(--brand);
  font-size: 0.75rem;
}
.jump:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  .jump:hover {
    color: var(--brand);
  }
}
.intro-eyebrow {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--brand);
}
.intro-title {
  margin: 6px 0 18px;
  font-size: clamp(1.375rem, 2.6vw, 1.875rem);
  line-height: 1.3;
  letter-spacing: -0.01em;
}
/* 四個重點：卡片裡不再包四張灰卡（框中框），改成細線分隔的清單；icon 不放色塊底，直接是紫色線條 */
.intro .topics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 32px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.intro .topics li {
  display: flex;
  gap: 14px;
  padding: 16px 0;
  border-top: 1px solid var(--line);
}
.topic-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  margin-top: 1px;
  color: var(--brand);
}
.pair {
  display: grid;
  gap: inherit;
}
@media (min-width: 900px) {
  .pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    /* 並排的兩張卡片一樣高，上下緣對齊（證照／新生專區、科史／畢業以後） */
    align-items: stretch;
  }
}
@media (max-width: 559.98px) {
  .intro .topics {
    grid-template-columns: minmax(0, 1fr);
  }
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
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.curriculum li {
  display: grid;
  align-content: start;
  gap: 10px;
}
.cur-year {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-weight: 800;
}
.cur-year .num {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ink-3);
}
.cur-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cur-course {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.cur-course.lab {
  border-color: transparent;
  background: var(--brand-soft);
  color: var(--brand);
}
.cur-key {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  margin: -4px 0 18px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.cur-key .cur-course {
  padding: 2px 9px;
  font-size: 0.75rem;
}
@media (max-width: 719.98px) {
  .curriculum {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* 升學：一句結論在上，下面是歷年細長條（從 70% 開始畫） */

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
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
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

</style>
