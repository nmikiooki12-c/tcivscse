<script setup>
import { launch, homeward } from '@/eggs/portal'
import { DEPT_SITE } from '@/constants/dept'
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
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

// 彩蛋（3D 模型只有觸發時才下載）；卡片縮起來，變成立牌跳出來
const StandeeViewer = defineAsyncComponent(() => import('@/components/eggs/StandeeViewer.vue'))
const standee = ref(useRoute().query.play === 'standee' && isFound('standee')) // 找到過的人從「我的帳號」的彩蛋再看
function teacherTap(t, e) {
  if (t.title === '科主任' && !standee.value) launch(() => (standee.value = true), e.currentTarget, 'board')
}

// 目錄：電腦版在左邊跟著捲、手機版是最上面一排字。只放這一頁的段落；
// 共學社群、競賽成績是別的頁面，放在課程和畢業以後那兩段裡
const jumps = [
  { id: 'department', title: '科系簡介' },
  { id: 'courses', title: '課程' },
  { id: 'certs', title: '證照' },
  { id: 'freshman', title: '新生專區' },
  { id: 'teachers', title: '教師團隊' },
  { id: 'history', title: '科史' },
  { id: 'future', title: '畢業以後' },
  { id: 'links', title: '常用連結' }
]
function jump(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(history.state, '', '#' + id)
}
// 捲到哪一段，目錄就標哪一段
const current = ref('department')
let raf = 0
function onScroll() {
  if (raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    const line = innerHeight * 0.35
    let cur = jumps[0].id
    for (const d of jumps) {
      const el = document.getElementById(d.id)
      if (el && el.getBoundingClientRect().top <= line) cur = d.id
    }
    // 最後一段比較短，捲到底也到不了那條線
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = jumps[jumps.length - 1].id
    current.value = cur
  })
}
onMounted(() => addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => {
  removeEventListener('scroll', onScroll)
  cancelAnimationFrame(raf)
})

// 歷任科主任：每個人一列，長條的位置和長度照任期，看得出誰做多久
const heads = computed(() => {
  const now = new Date().getFullYear() - 1911
  const list = departmentHistory.heads
  const first = Number(list[0].from)
  const span = now - first
  return list.map((h, i) => {
    const a = Number(h.from)
    const b = Number(h.to || now)
    return {
      name: h.name,
      now: !h.to,
      years: `${h.from}–${h.to || '現在'}`,
      left: ((a - first) / span) * 100,
      width: ((b - a) / span) * 100,
      tip: { title: `${h.name}主任`, rows: [['第幾任', `第 ${i + 1} 任`], ['任期', `${h.from}–${h.to || '現在'}`], ['大約', `${b - a} 年`]] }
    }
  })
})

const departmentIntro = computed(() => content.value.intro)
// 同一年級分成學科、實習課
const courseGroups = (list) =>
  [
    { label: '學科', items: list.filter((c) => !c.includes('實習')) },
    { label: '實習課', items: list.filter((c) => c.includes('實習')) }
  ].filter((g) => g.items.length)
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
      <p class="hero-lead">學什麼、考什麼證照、有哪些老師，還有剛進來要先做的事。</p>
    </PageHero>

    <div class="sheet">
    <RouterLink v-if="isOfficer" to="/admin" class="link-row admin-link">
      <span>後台管理</span>
      <AppIcon name="chevron-right" :size="18" class="link-go" />
    </RouterLink>

    <div class="about">
    <nav class="toc" aria-label="這頁有什麼">
      <a v-for="d in jumps" :key="d.id" :href="'#' + d.id" :aria-current="current === d.id ? 'true' : undefined" @click.prevent="jump(d.id)">{{ d.title }}</a>
    </nav>

    <div class="parts">
    <section id="department" class="part part--lead" aria-labelledby="dept-title">
      <h2 id="dept-title" class="lead">{{ departmentIntro.lead }}</h2>
      <dl class="rows">
        <div v-for="t in departmentIntro.topics" :key="t.title"><dt>{{ t.title }}</dt><dd>{{ t.desc }}</dd></div>
      </dl>
      <p class="source">資料來源：<a :href="DEPT_SITE" target="_blank" rel="noopener">資訊科官網</a></p>
    </section>

    <section id="courses" v-reveal class="part">
      <div class="part-head"><h2 class="part-title">三年的專業課程</h2><span class="part-note num">{{ totalCourses }} 門</span></div>
      <ol class="curriculum">
        <li v-for="y in curriculum" :key="y.year">
          <span class="cur-year">{{ y.year }}<span class="num">{{ y.courses.length }} 門</span></span>
          <template v-for="g in courseGroups(y.courses)" :key="g.label">
            <span class="cur-kind">{{ g.label }}</span>
            <ul class="cur-list"><li v-for="c in g.items" :key="c">{{ c }}</li></ul>
          </template>
        </li>
      </ol>
      <p class="more-line">想先練寫程式，解題系統和教學在<RouterLink to="/sig">共學社群</RouterLink></p>
      <p class="source">資料來源：<a :href="DEPT_SITE" target="_blank" rel="noopener">資訊科官網</a></p>
    </section>

    <section id="certs" v-reveal class="part">
      <div class="part-head"><h2 class="part-title">在校可以考的證照</h2></div>
      <div class="certs">
        <table class="cert-table">
          <thead>
            <tr><th scope="col">職類</th><th scope="col">級別</th><th scope="col">大概什麼時候</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in departmentIntro.certificates" :key="c.name + c.level">
              <td>{{ c.name }}</td><td>{{ c.level }}</td><td>{{ c.when }}</td>
            </tr>
          </tbody>
        </table>
        <div class="sites">
          <h3 class="sites-title">術科在自己的教室考</h3>
          <p>資訊科也是這些檢定的術科考場：</p>
          <ul><li v-for="x in departmentHistory.examSites" :key="x">{{ x }}</li></ul>
        </div>
      </div>
    </section>

    <!-- 整頁只有這一段是一張玻璃卡：剛進來的人最需要的就是這三件事 -->
    <section id="freshman" v-reveal class="part part--card glass">
      <div class="part-head"><h2 class="part-title">新生先做這 {{ freshmanSteps.length }} 件事</h2></div>
      <ol class="steps">
        <li v-for="(s, i) in freshmanSteps" :key="s.title" class="step">
          <span class="step-no num">{{ i + 1 }}</span>
          <div class="step-body">
            <p class="step-title">{{ s.title }}</p>
            <p class="step-desc">{{ s.desc }}</p>
          </div>
          <RouterLink v-if="s.action?.to" :to="s.action.to" class="step-link">{{ s.action.label }}</RouterLink>
          <a v-else-if="s.action?.href" :href="s.action.href" target="_blank" rel="noopener" class="step-link">{{ s.action.label }} ↗</a>
        </li>
      </ol>
    </section>

    <section id="teachers" v-reveal class="part part--after-card">
      <div class="part-head">
        <h2 class="part-title">教師團隊</h2>
        <!-- 讀取中（還沒有老師）不顯示「0 位・科主任—老師」這種半成品，讀到才出現 -->
        <span v-if="teachers.length" class="part-note num">{{ teachers.length }} 位<template v-if="headTeacher">・科主任{{ headTeacher }}老師</template></span>
        <span v-else class="part-note">讀取中…</span>
      </div>
      <ul class="teachers">
        <li v-for="t in teachers" :key="t.id" class="teacher" @click="teacherTap(t, $event)">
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

    <section id="history" v-reveal class="part">
      <div class="part-head"><h2 class="part-title">科史</h2><span class="part-note">{{ departmentHistory.founded }}成立</span></div>
      <p class="history-summary">{{ departmentHistory.summary }}</p>
      <h3 class="heads-title">歷任科主任</h3>
      <ol class="heads">
        <li v-for="h in heads" :key="h.name" v-tip="h.tip" :class="{ 'is-now': h.now }">
          <span class="head-name">{{ h.name }}</span>
          <span class="head-track" aria-hidden="true"><span :style="{ left: `${h.left}%`, width: `${h.width}%` }"></span></span>
          <span class="head-years num">{{ h.years }}</span>
        </li>
      </ol>
    </section>

    <section id="future" v-reveal class="part">
      <div class="part-head"><h2 class="part-title">畢業以後</h2></div>
      <dl class="rows">
        <div v-for="f in departmentIntro.future" :key="f.title"><dt>{{ f.title }}</dt><dd>{{ f.desc }}</dd></div>
      </dl>
      <p class="more-line">學長姐比賽拿過的名次在<RouterLink to="/awards">競賽成績</RouterLink></p>
    </section>

    <section id="links" v-reveal class="part">
      <div class="part-head"><h2 class="part-title">常用連結</h2></div>
      <LinkGroups />
    </section>
    </div>
    </div>
    </div>
    <Transition name="egg" @before-leave="homeward"><StandeeViewer v-if="standee" @close="standee = false" /></Transition>
  </main>
</template>
<style scoped>
/* 整頁是一份接著讀的介紹：左邊目錄跟著捲，右邊用大標和留白分段，不是一疊卡片 */
.admin-link {
  margin-bottom: 8px;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  font-weight: 700;
}
.toc {
  display: flex;
  gap: 22px;
  overflow-x: auto;
  scrollbar-width: none;
  margin-inline: calc(var(--gutter) * -1);
  padding-inline: var(--gutter);
}
.toc::-webkit-scrollbar {
  display: none;
}
.toc a {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  min-height: 44px;
  color: var(--ink-2);
  font-size: 1rem;
  font-weight: 600;
  text-decoration: none;
  transition: color 160ms ease;
}
.toc a[aria-current] {
  color: var(--ink);
  font-weight: 800;
}
.toc a[aria-current]::after {
  content: '';
  position: absolute;
  inset: auto 0 6px;
  height: 3px;
  border-radius: 99px;
  background: var(--brand);
}
@media (hover: hover) and (pointer: fine) {
  .toc a:hover {
    color: var(--brand);
  }
}

.part {
  padding: 36px 0;
  border-top: 1px solid var(--line-strong);
  scroll-margin-top: var(--topnav-h);
}
.part--lead {
  padding-top: 20px;
  border-top: 0;
}
.part-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  margin-bottom: 18px;
}
.part-title {
  margin: 0;
  font-size: clamp(1.5rem, 2.6vw, 2rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.01em;
}
.part-note {
  color: var(--ink-3);
  font-size: 0.9375rem;
}
.lead {
  max-width: 20em;
  margin: 0 0 24px;
  font-size: clamp(1.625rem, 3.6vw, 2.75rem);
  font-weight: 800;
  line-height: 1.35;
  letter-spacing: -0.015em;
  text-wrap: balance;
}
.part--card {
  margin: 12px 0 44px;
  padding: clamp(22px, 3.4vw, 40px);
  border-radius: 32px;
}
.part--card.glass {
  border: 1px solid var(--glass-border);
}
.part--after-card {
  padding-top: 0;
  border-top: 0;
}
@media (min-width: 900px) {
  .about {
    display: grid;
    grid-template-columns: 148px minmax(0, 1fr);
    gap: 72px;
    align-items: start;
  }
  .toc {
    position: sticky;
    top: 32px;
    flex-direction: column;
    gap: 0;
    margin: 0;
    padding: 0;
    overflow: visible;
  }
  .toc a {
    padding-left: 16px;
  }
  .toc a[aria-current]::after {
    inset: 12px auto 12px 0;
    width: 3px;
    height: auto;
  }
  .part {
    padding: 56px 0;
    scroll-margin-top: 0;
  }
  .part--lead {
    padding-top: 6px;
  }
  .part--card {
    margin-bottom: 56px;
    padding: 36px 40px 28px;
    scroll-margin-top: 28px;
  }
  .part--after-card {
    padding-top: 0;
  }
}

/* 名稱一欄、說明一欄 */
.rows {
  margin: 0;
}
.rows > div {
  display: grid;
  gap: 2px 24px;
  padding: 16px 0;
  border-top: 1px solid var(--line);
}
.rows dt {
  font-size: 1.0625rem;
  font-weight: 800;
}
.rows dd {
  max-width: 38em;
  margin: 0;
  color: var(--ink-2);
  line-height: 1.75;
}
@media (min-width: 640px) {
  .rows > div {
    grid-template-columns: 10em minmax(0, 1fr);
    align-items: baseline;
  }
}
.source {
  margin: 16px 0 0;
  color: var(--ink-3);
  font-size: 0.8125rem;
}
.source a {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.more-line {
  margin: 20px 0 0;
  color: var(--ink-2);
}
.more-line a {
  margin-left: 0.25em;
  color: var(--ink);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}

/* 課程：一個年級一欄，三欄的「學科」「實習課」對在同一條線上 */
.curriculum {
  display: grid;
  gap: 32px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.curriculum > li {
  display: grid;
  align-content: start;
}
.cur-year {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 2px solid var(--ink);
  font-size: 1.25rem;
  font-weight: 800;
}
.cur-year .num {
  color: var(--ink-3);
  font-size: 0.875rem;
  font-weight: 600;
}
.cur-kind {
  margin-top: 16px;
  color: var(--ink-3);
  font-size: 0.875rem;
}
.cur-list {
  margin: 2px 0 0;
  padding: 0;
  list-style: none;
}
.cur-list li {
  padding: 5px 0;
  font-weight: 600;
}
@media (min-width: 720px) {
  .curriculum {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0 36px;
  }
  .curriculum > li {
    grid-row: span 5;
    grid-template-rows: subgrid;
  }
}

/* 證照：左邊表格、右邊考場 */
.certs {
  display: grid;
  gap: 28px 64px;
}
@media (min-width: 900px) {
  .certs {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  }
}
.cert-table {
  width: 100%;
  border-collapse: collapse;
}
.cert-table th,
.cert-table td {
  padding: 12px 12px 12px 0;
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-weight: 400;
  text-align: left;
}
.cert-table th {
  border-bottom-color: var(--line-strong);
  color: var(--ink-3);
  font-size: 0.875rem;
}
.cert-table td:first-child {
  color: var(--ink);
  font-weight: 700;
}
.sites {
  color: var(--ink-2);
  line-height: 1.8;
}
.sites-title {
  margin: 10px 0 6px;
  color: var(--ink);
  font-size: 1.0625rem;
  font-weight: 800;
}
.sites p {
  margin: 0;
}
.sites ul {
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
  color: var(--ink);
  font-weight: 600;
}

/* 新生：一步一列，左邊大號數字，要去的頁面靠右 */
.steps {
  margin: 0;
  padding: 0;
  list-style: none;
}
.step {
  display: grid;
  grid-template-columns: 1.6em minmax(0, 1fr);
  gap: 6px 14px;
  padding: 18px 0;
  border-top: 1px solid var(--line);
}
.step:first-child {
  border-top: 0;
}
.step-no {
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1.1;
  color: var(--brand);
}
.step-title {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 800;
}
.step-desc {
  margin: 4px 0 0;
  color: var(--ink-2);
  line-height: 1.7;
}
.step-link {
  grid-column: 2;
  justify-self: start;
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--ink);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 4px;
}
@media (min-width: 720px) {
  .step {
    grid-template-columns: 2em minmax(0, 1fr) auto;
    align-items: start;
    column-gap: 16px;
  }
  .step-link {
    grid-column: 3;
    min-height: 0;
    margin-left: 24px;
    line-height: 1.8;
  }
}

.teachers {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}
.teacher {
  display: flex;
  gap: 16px;
  padding: 18px 0;
  border-top: 1px solid var(--line);
}
@media (min-width: 900px) {
  .teachers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 48px;
  }
}
.teacher-photo {
  flex: none;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  object-fit: cover;
}
.teacher-name {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 800;
}
.teacher-title {
  margin-left: 8px;
  color: var(--ink-3);
  font-size: 0.875rem;
  font-weight: 500;
}
.teacher-line {
  margin: 4px 0 0;
  color: var(--ink-2);
  font-size: 0.9375rem;
  line-height: 1.6;
}
.teacher-cert {
  color: var(--ink-3);
  font-size: 0.875rem;
}
.retired {
  margin-top: 14px;
  color: var(--ink-2);
  font-size: 0.9375rem;
}
.retired summary {
  display: flex;
  align-items: center;
  min-height: 44px;
  cursor: pointer;
}
.retired-list {
  margin: 4px 0 0;
  line-height: 1.8;
}

/* 科史：歷任科主任，長條的位置和長度就是任期 */
.history-summary {
  max-width: 44em;
  margin: 0;
  color: var(--ink-2);
  line-height: 1.85;
}
.heads-title {
  margin: 28px 0 8px;
  font-size: 1.0625rem;
  font-weight: 800;
}
.heads {
  margin: 0;
  padding: 0;
  list-style: none;
}
.heads li {
  display: grid;
  grid-template-columns: 4em minmax(0, 1fr) 5.5em;
  align-items: center;
  gap: 14px;
  min-height: 44px;
  transition: opacity 0.16s ease;
}
.heads:has(.is-tipped) li:not(.is-tipped) {
  opacity: 0.45;
}
.head-name {
  font-weight: 700;
}
.head-track {
  position: relative;
  height: 10px;
  border-radius: 99px;
  background: var(--line);
}
.head-track > span {
  position: absolute;
  inset-block: 0;
  min-width: 10px;
  border-radius: inherit;
  background: color-mix(in srgb, var(--ink) 55%, var(--surface));
}
.heads .is-now .head-track > span {
  background: var(--brand);
}
.head-years {
  color: var(--ink-2);
  font-size: 0.9375rem;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
/* 手機版底色是灰的，分隔線深一點才看得到 */
.m-app .parts {
  --line: color-mix(in srgb, var(--ink) 13%, transparent);
}
</style>
