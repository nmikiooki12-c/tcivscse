<script setup>
// 首頁：形象官網的樣子。一整個螢幕的統測倒數，往下捲依序是
// 近期事項 → 公告 → 科學會 → 常用連結（最後接 App.vue 裡的頁尾）
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { links } from '@/constants/links'
import { EVENT_TYPES, categoryTone } from '@/constants/types'
import { daysUntil, formatDate, formatFullDate, formatRange, eventCountdown, WEEKDAYS } from '@/utils/date'
import { sortAnnouncements } from '@/utils/announcements'
import { splashDone } from '@/utils/splash'
import { useAuth } from '@/stores/auth'
import { useEvents, useAnnouncements, useSettings, useOfficers } from '@/stores/content'

const { isSchoolMember } = useAuth()
const { settings, status: settingsStatus } = useSettings()
const { events, status: eventsStatus } = useEvents()
const { announcements, status: newsStatus } = useAnnouncements()
const { officers: team, term } = useOfficers()

const today = new Date()
const todayLabel = `${today.getMonth() + 1} 月 ${today.getDate()} 日 星期${WEEKDAYS[today.getDay()]}`

const examDate = computed(() => settings.value.examDate)
const examDays = computed(() => (examDate.value ? daysUntil(examDate.value) : null))
const examYear = computed(() => examDate.value?.getFullYear() ?? '')

// 倒數數字從 0 跑到目標值：等載入畫面收起來、Firestore 資料也到了才開始
const shownDays = ref(0)
let frame = 0
watch(
  examDays,
  async (target) => {
    if (target == null) return
    await splashDone()
    cancelAnimationFrame(frame)
    const from = shownDays.value
    if (target <= 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shownDays.value = target
      return
    }
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 1600)
      shownDays.value = Math.round(from + (target - from) * (1 - Math.pow(1 - t, 4)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  },
  { immediate: true }
)
onBeforeUnmount(() => cancelAnimationFrame(frame))

const activeEvents = computed(() =>
  events.value.filter((e) => eventCountdown(e).state !== 'past').sort((a, b) => a.start - b.start)
)

// 頁首的小膠囊：下一場考試、下一次放假、下一個活動
const chips = computed(() =>
  ['exam', 'holiday', 'activity']
    .map((t) => {
      const e = activeEvents.value.find((x) => x.type === t)
      return e && { type: t, tone: EVENT_TYPES[t].tone, label: EVENT_TYPES[t].label, text: eventCountdown(e).text }
    })
    .filter(Boolean)
)

const upcoming = computed(() =>
  activeEvents.value.slice(0, 5).map((e) => ({ ...e, count: eventCountdown(e), tone: EVENT_TYPES[e.type].tone }))
)
const within30 = computed(() => activeEvents.value.filter((e) => daysUntil(e.start) <= 30).length)

// 訪客查不到校內公告（規則擋掉），所以這裡拿到的就是「看得到的」公告
const latestNews = computed(() => sortAnnouncements(announcements.value).slice(0, 4))

const quickLinks = computed(() => [
  ...links.timetable,
  ...links.common,
  ...(settings.value.igUrl ? [{ label: '科學會 Instagram', url: settings.value.igUrl }] : [])
])

const keywords = ['程式設計', '電腦硬體', '網路', '數位電路', '專題製作', '統測加油']

function scrollDown() {
  document.getElementById('upcoming')?.scrollIntoView({ behavior: 'smooth' })
}
</script>

<template>
  <main class="page home">
    <!-- 1. 一整個螢幕的統測倒數 -->
    <header v-spotlight class="hero hero--full">
      <span class="hero-orb hero-orb--a" aria-hidden="true"></span>
      <span class="hero-orb hero-orb--b" aria-hidden="true"></span>
      <div class="hero-inner full-inner">
        <p class="hero-eyebrow">台中高工資訊科・{{ todayLabel }}</p>
        <h1 class="exam-label">距離{{ examYear ? ` ${examYear} ` : '' }}統測還有</h1>
        <p v-if="examDays > 0 || (examDays == null && settingsStatus === 'loading')" class="exam-count num" :aria-label="examDays ? `${examDays} 天` : '載入中'">
          <span class="exam-num" aria-hidden="true">{{ examDays == null ? '—' : shownDays }}</span><span class="exam-unit">天</span>
        </p>
        <p v-else-if="examDays === 0" class="exam-word">就是今天，加油！</p>
        <p v-else-if="examDays != null" class="exam-word">統測已結束</p>
        <p v-else class="exam-word exam-word--muted">統測日期尚未設定</p>
        <p v-if="examDate" class="exam-date num">{{ formatFullDate(examDate) }}</p>
        <div v-if="chips.length" class="hero-chips">
          <span v-for="c in chips" :key="c.type" class="hero-chip">
            <span class="dot" :class="`dot--${c.tone}`"></span>{{ c.label }} {{ c.text }}
          </span>
        </div>
      </div>
      <button class="scroll-cue" aria-label="往下看近期事項" @click="scrollDown">
        <span class="mouse" aria-hidden="true"><span class="wheel"></span></span>
        <span>往下捲</span>
      </button>
    </header>

    <!-- 跑馬燈 -->
    <div class="marquee" aria-hidden="true">
      <div class="marquee-track">
        <span v-for="(k, i) in [...keywords, ...keywords]" :key="i">{{ k }}</span>
      </div>
    </div>

    <!-- 2. 近期事項 -->
    <section id="upcoming" class="band" aria-labelledby="upcoming-title">
      <div class="container">
        <div v-reveal class="band-head">
          <div>
            <p class="kicker">01　近期事項</p>
            <h2 id="upcoming-title" class="display">
              接下來 <em>30 天</em>，<br />有 {{ within30 }} 件事要注意
            </h2>
          </div>
          <RouterLink to="/calendar" class="section-link">看完整行事曆</RouterLink>
        </div>

        <ol v-if="upcoming.length" class="ev-grid">
          <li v-for="(e, i) in upcoming" :key="e.id" v-reveal="i * 90">
            <RouterLink v-tilt="6" v-spotlight to="/calendar" class="ev glow" :class="`ev--${e.tone}`">
              <span class="ev-type"><span class="dot" :class="`dot--${e.tone}`"></span>{{ EVENT_TYPES[e.type].label }}</span>
              <span class="ev-title">{{ e.title }}</span>
              <span class="ev-date num">{{ formatRange(e.start, e.end) }}</span>
              <span class="ev-count num">
                <template v-if="e.count.state === 'future'"><b>{{ e.count.days }}</b> 天後</template>
                <b v-else>{{ e.count.text }}</b>
              </span>
            </RouterLink>
          </li>
        </ol>
        <p v-else-if="eventsStatus === 'loading'" class="empty">載入中…</p>
        <p v-else-if="eventsStatus === 'error'" class="empty">行事曆讀取失敗，請重新整理再試一次。</p>
        <p v-else class="empty">最近沒有排定的事項</p>
      </div>
    </section>

    <!-- 3. 公告 -->
    <section class="band band--tint" aria-labelledby="news-title">
      <div class="container news-layout">
        <div v-reveal class="news-intro">
          <p class="kicker">02　公告</p>
          <h2 id="news-title" class="display">最新公告</h2>
          <p class="display-lead">置頂的排在最前面。考試、活動的公告用和行事曆一樣的顏色標示。</p>
          <p v-if="!isSchoolMember" class="locked">
            <AppIcon name="lock" :size="16" />校內公告要用學校帳號登入才看得到
          </p>
          <RouterLink to="/news" class="btn news-btn">全部公告 →</RouterLink>
        </div>

        <p v-if="newsStatus === 'loading' && !latestNews.length" class="empty">載入中…</p>
        <p v-else-if="newsStatus === 'error'" class="empty">公告讀取失敗，請重新整理再試一次。</p>
        <p v-else-if="!latestNews.length" class="empty">目前沒有公告</p>
        <ul v-else class="news-list">
          <li v-for="(a, i) in latestNews" :key="a.id" v-reveal="i * 80">
            <RouterLink :to="`/news/${a.id}`" class="news-row">
              <span class="news-meta">
                <span v-if="a.pinned" class="pin"><AppIcon name="pin" :size="13" />置頂</span>
                <span class="tag" :class="categoryTone(a.category) && `tag--${categoryTone(a.category)}`">{{ a.category }}</span>
                <span class="num">{{ formatDate(a.createdAt) }}</span>
              </span>
              <span class="news-title">{{ a.title }}</span>
              <span class="news-arrow" aria-hidden="true">→</span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- 4. 科學會 -->
    <section v-if="team.length" v-spotlight class="band dark" aria-labelledby="council-title">
      <div class="container">
        <div v-reveal class="band-head">
          <div>
            <p class="kicker">03　科學會</p>
            <h2 id="council-title" class="display">
              第 <em>{{ term }}</em> 屆科學會，<br />{{ team.length }} 位科幹為大家服務
            </h2>
          </div>
          <RouterLink v-magnetic to="/council" class="btn btn--light">認識科學會 →</RouterLink>
        </div>
        <ul class="team">
          <li v-for="(o, i) in team" :key="o.id" v-reveal="i * 70" class="member">
            <img v-if="o.photo" :src="o.photo" :alt="o.name" class="face" loading="lazy" />
            <span v-else class="face face--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
            <span class="member-pos">{{ o.position }}</span>
            <span class="member-name">{{ o.name }}</span>
          </li>
        </ul>
      </div>
    </section>

    <!-- 5. 常用連結 -->
    <section class="band" aria-labelledby="links-title">
      <div class="container">
        <div v-reveal class="band-head">
          <div>
            <p class="kicker">04　常用連結</p>
            <h2 id="links-title" class="display">課表和常用連結</h2>
          </div>
        </div>
        <ul class="link-grid">
          <li v-for="(l, i) in quickLinks" :key="l.label" v-reveal="i * 50">
            <a v-spotlight :href="l.url" target="_blank" rel="noopener" class="link-tile glow">
              <span>{{ l.label }}</span>
              <AppIcon name="external" :size="18" class="link-icon" />
            </a>
          </li>
        </ul>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* ---------- 全螢幕倒數 ---------- */
.hero--full {
  min-height: 100svh;
  display: flex;
  flex-direction: column;
}
.full-inner {
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.exam-label {
  margin-top: 28px;
  font-size: clamp(1.125rem, 2vw, 1.75rem);
  font-weight: 600;
  color: var(--on-hero-2);
}
.exam-count {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 0.15em;
  margin-top: 4px;
  font-weight: 800;
  line-height: 0.9;
}
.exam-num {
  font-size: clamp(6.5rem, 22vw, 17rem);
  letter-spacing: -0.05em;
  background: linear-gradient(180deg, #fff 30%, #a993ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.exam-unit {
  font-size: clamp(1.5rem, 3vw, 2.75rem);
}
.exam-word {
  margin-top: 12px;
  font-size: clamp(2.5rem, 6vw, 5rem);
  font-weight: 800;
}
.exam-word--muted {
  font-size: clamp(1.75rem, 4vw, 3rem);
  color: var(--on-hero-2);
}
.exam-date {
  margin-top: 14px;
  font-size: 0.9375rem;
  color: var(--on-hero-2);
}
.full-inner .hero-chips {
  justify-content: center;
  margin-top: 28px;
}

.scroll-cue {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin: 0 auto 32px;
  border: 0;
  background: none;
  color: rgb(255 255 255 / 0.55);
  font-size: 0.75rem;
  letter-spacing: 0.2em;
  animation: rise 0.8s 0.6s var(--ease-out) backwards;
}
.scroll-cue:hover {
  color: #fff;
}
.mouse {
  display: grid;
  justify-items: center;
  width: 22px;
  height: 34px;
  padding-top: 6px;
  border: 1.5px solid currentColor;
  border-radius: 12px;
}
.wheel {
  width: 3px;
  height: 7px;
  border-radius: 2px;
  background: currentColor;
  animation: wheel 1.6s ease-in-out infinite;
}
@keyframes wheel {
  0% {
    opacity: 0;
    transform: translateY(-3px);
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(9px);
  }
}
@media (max-width: 899.98px) {
  .scroll-cue {
    margin-bottom: calc(var(--nav-h) + env(safe-area-inset-bottom) + 12px);
  }
}

/* ---------- 近期事項 ---------- */
.ev-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
}
@media (min-width: 1100px) {
  .ev-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
.ev {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 220px;
  padding: 22px;
}
.ev--exam { --tone: var(--exam); }
.ev--activity { --tone: var(--activity); }
.ev--holiday { --tone: var(--holiday); }
.ev-type {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--tone);
}
.ev-title {
  margin-top: 14px;
  font-size: 1.1875rem;
  font-weight: 800;
  line-height: 1.35;
}
.ev-date {
  margin-top: 4px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.ev-count {
  margin-top: auto;
  padding-top: 20px;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--tone);
}
.ev-count b {
  font-size: 2.75rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
}

/* ---------- 公告 ---------- */
.band--tint {
  background: var(--surface-2);
}
.news-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 40px;
}
@media (min-width: 900px) {
  .news-layout {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 80px;
    align-items: start;
  }
  .news-intro {
    position: sticky;
    top: calc(var(--topnav-h) + 40px);
  }
}
.locked {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 16px;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.news-btn {
  margin-top: 28px;
}

.news-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line-strong);
}
.news-list li {
  border-bottom: 1px solid var(--line-strong);
}
.news-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px 24px;
  align-items: center;
  padding: 24px 0;
}
.news-meta {
  grid-column: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.pin {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 700;
  color: var(--ink-2);
}
.news-title {
  grid-column: 1;
  font-size: clamp(1.125rem, 1.8vw, 1.5rem);
  font-weight: 800;
  line-height: 1.4;
  background: linear-gradient(currentColor, currentColor) left bottom / 0 2px no-repeat;
  transition: background-size 0.45s var(--ease-out), color 0.2s;
  justify-self: start;
}
.news-arrow {
  grid-column: 2;
  grid-row: 1 / span 2;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--line-strong);
  font-size: 1.125rem;
  transition: background 0.3s, color 0.3s, border-color 0.3s, transform 0.4s var(--ease-spring);
}
@media (hover: hover) {
  .news-row:hover .news-title {
    background-size: 100% 2px;
    color: var(--brand);
  }
  .news-row:hover .news-arrow {
    background: var(--brand);
    border-color: var(--brand);
    color: #fff;
    transform: rotate(-45deg);
  }
}

/* ---------- 科學會 ---------- */
.btn--light {
  background: #fff;
  color: var(--night);
}
.team {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 32px 16px;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
}
.member {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.face {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  object-fit: cover;
  transition: transform 0.5s var(--ease-spring), box-shadow 0.4s;
}
.face--initial {
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #5a3bf0, #241070);
  border: 1px solid var(--night-line);
  font-size: 1.25rem;
  font-weight: 800;
}
@media (hover: hover) {
  .member:hover .face {
    transform: translateY(-6px) scale(1.05);
    box-shadow: 0 16px 40px -12px rgb(139 108 255 / 0.7);
  }
}
.member-pos {
  margin-top: 14px;
  font-size: 0.8125rem;
  color: var(--brand-light);
  font-weight: 700;
}
.member-name {
  font-size: 1.0625rem;
  font-weight: 800;
}

/* ---------- 常用連結 ---------- */
.link-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
}
.link-tile {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 100%;
  padding: 22px 24px;
  font-size: 1.0625rem;
  font-weight: 700;
}
.link-icon {
  color: var(--ink-3);
  transition: transform 0.35s var(--ease-out), color 0.2s;
}
@media (hover: hover) {
  .link-tile:hover .link-icon {
    color: var(--brand);
    transform: translate(3px, -3px);
  }
}
</style>
