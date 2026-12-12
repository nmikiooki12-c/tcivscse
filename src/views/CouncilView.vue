<script setup>
import { computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { useOfficers, useEvents, useSettings } from '@/stores/content'
import { councilAsk, councilContact } from '@/constants/about'
import { formatDate, formatRange, eventCountdown } from '@/utils/date'

// 科幹讀 Firestore（最新一屆）
const { officers: currentOfficers, term: currentTerm, status: officersStatus } = useOfficers()
const { settings } = useSettings()

// 有事找誰：用職位對到這一屆的科幹
const askList = computed(() =>
  councilAsk.map((a) => ({ ...a, who: currentOfficers.value.find((o) => o.position === a.position)?.name ?? '' }))
)

// 活動紀錄 = 行事曆裡類型是「活動」的事項：過去的是紀錄，還沒到的列在「即將舉辦」。
// 科幹在後台的行事曆新增活動，這裡就會自動出現，不用另外維護。
const { events, status: eventsStatus } = useEvents()
const activityEvents = computed(() => events.value.filter((e) => e.type === 'activity'))
const upcomingActs = computed(() =>
  activityEvents.value.filter((e) => eventCountdown(e).state !== 'past').sort((a, b) => a.start - b.start)
)
// 依年份分組，新的在上面
const pastGroups = computed(() => {
  const past = activityEvents.value.filter((e) => eventCountdown(e).state === 'past').sort((a, b) => b.start - a.start)
  const map = new Map()
  for (const e of past) {
    const y = e.start.getFullYear()
    if (!map.has(y)) map.set(y, [])
    map.get(y).push(e)
  }
  return [...map.entries()].map(([year, list]) => ({ year, list }))
})
const pastCount = computed(() => pastGroups.value.reduce((n, g) => n + g.list.length, 0))
const actsLead = computed(() => {
  const next = upcomingActs.value[0]
  if (next) return `下一場是「${next.title}」，${eventCountdown(next).text}`
  if (pastCount.value) return `目前沒有排定的活動，之前辦過 ${pastCount.value} 場`
  return '還沒有活動紀錄'
})

</script>

<template>
  <main class="page">
    <PageHero title="科學會">
      <p v-if="currentOfficers.length" class="hero-lead">
        第 <strong class="num">{{ currentTerm }}</strong> 屆，<strong>{{ currentOfficers.length }} 位科幹</strong>。有事不知道找誰，看下面就對了
      </p>
      <p v-else-if="officersStatus === 'loading'" class="hero-lead">讀取科幹資料中…</p>
      <p v-else class="hero-lead">科幹資料還沒建立</p>
    </PageHero>

    <!-- 和其他頁一樣：區塊用「粗線＋標題」開頭，內容用細線分隔的條列 -->
    <div class="sheet">
      <section v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">科幹介紹</h2>
          <span v-if="currentTerm" class="head-note num">第 {{ currentTerm }} 屆・{{ currentOfficers.length }} 位</span>
        </div>
        <p v-if="officersStatus === 'loading'" class="empty">載入中…</p>
        <p v-else-if="!currentOfficers.length" class="empty">科幹資料還沒建立</p>
        <ul v-else class="entries">
          <li v-for="(o, i) in currentOfficers" :key="o.id" v-reveal="i * 50">
            <div class="entry officer">
              <span class="entry-meta">{{ o.position }}</span>
              <span class="entry-title">{{ o.name }}</span>
              <span v-if="o.duty" class="entry-sub">{{ o.duty }}</span>
              <span class="entry-aside">
                <img v-if="o.photo" :src="o.photo" :alt="''" class="avatar" loading="lazy" />
                <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
              </span>
            </div>
          </li>
        </ul>
      </section>

      <section v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">有事找誰</h2>
        </div>
        <div class="split ask-split">
          <ul class="entries">
            <li v-for="a in askList" :key="a.topic">
              <div class="entry ask">
                <span class="entry-title">{{ a.topic }}</span>
                <span class="entry-aside"><span class="ask-pos">{{ a.position }}</span>{{ a.who }}</span>
              </div>
            </li>
          </ul>
          <dl class="contact">
            <dt>在哪裡</dt>
            <dd>{{ councilContact.place }}</dd>
            <dt>什麼時候</dt>
            <dd>{{ councilContact.meeting }}</dd>
            <template v-if="settings.igUrl">
              <dt>線上</dt>
              <dd><a :href="settings.igUrl" target="_blank" rel="noopener" class="contact-link">IG 私訊科學會 ↗</a></dd>
            </template>
          </dl>
        </div>
      </section>

      <section v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">活動紀錄</h2>
          <RouterLink to="/calendar" class="section-link">看行事曆</RouterLink>
        </div>
        <p class="lead">{{ eventsStatus === 'loading' ? '讀取中…' : actsLead }}</p>

        <template v-if="upcomingActs.length">
          <p class="group-label">即將舉辦</p>
          <ul class="entries">
            <li v-for="a in upcomingActs" :key="a.id">
              <RouterLink to="/calendar" class="entry tone-activity" data-cursor="行事曆">
                <span class="entry-meta num">
                  <span class="entry-type"><span class="dot dot--activity"></span>活動</span>
                  <span>{{ formatRange(a.start, a.end) }}</span>
                </span>
                <span class="entry-title">{{ a.title }}</span>
                <span v-if="a.note" class="entry-sub">{{ a.note }}</span>
                <span class="entry-aside num">
                  <template v-if="eventCountdown(a).state === 'future'"><b>{{ eventCountdown(a).days }}</b>天後</template>
                  <template v-else>{{ eventCountdown(a).text }}</template>
                </span>
              </RouterLink>
            </li>
          </ul>
        </template>

        <template v-for="g in pastGroups" :key="g.year">
          <p class="group-label num">{{ g.year }}・{{ g.list.length }} 場</p>
          <ul class="entries">
            <li v-for="a in g.list" :key="a.id">
              <div class="entry">
                <span class="entry-meta num">{{ formatDate(a.start) }}</span>
                <span class="entry-title">{{ a.title }}</span>
                <span v-if="a.note" class="entry-sub">{{ a.note }}</span>
              </div>
            </li>
          </ul>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.head-note {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.officer .entry-title {
  font-size: clamp(1.25rem, 2vw, 1.5rem);
  font-weight: 900;
}
.avatar {
  display: block;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  object-fit: cover;
}
.avatar--initial {
  display: grid;
  place-items: center;
  background: var(--night);
  color: #fff;
  font-size: 0.875rem;
  font-weight: 700;
}
.ask .entry-title {
  font-size: 1.0625rem;
}
.ask .entry-aside {
  font-size: 1rem;
  color: var(--ink);
}
.ask-pos {
  margin-right: 10px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-3);
}
.contact {
  margin: 0;
  padding-top: 8px;
}
.contact dt {
  margin-top: 14px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}
.contact dd {
  margin: 2px 0 0;
  font-size: 1.0625rem;
  font-weight: 700;
}
.contact-link {
  text-decoration: underline;
  text-underline-offset: 4px;
}
.lead {
  margin: 12px 0 8px;
  font-size: clamp(1.125rem, 1.8vw, 1.375rem);
  font-weight: 700;
}
.group-label {
  margin-top: 28px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-strong);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}
</style>
