<script setup>
import { ref, computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { useOfficers, useEvents } from '@/stores/content'
import { formatDate, formatRange, eventCountdown } from '@/utils/date'

const tab = ref('officers')
const tabs = [
  { key: 'officers', label: '科幹介紹' },
  { key: 'activities', label: '活動紀錄' },
  { key: 'election', label: '選舉專區' }
]

// 科幹讀 Firestore（最新一屆）
const { officers: currentOfficers, term: currentTerm, status: officersStatus } = useOfficers()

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

// 選舉專區：先放版型，選舉公告後再填
const electionSteps = [
  { title: '選舉公告', desc: '公布選舉時程與參選資格' },
  { title: '登記參選', desc: '候選人登記與資格審查' },
  { title: '政見發表', desc: '候選人介紹與政見發表會' },
  { title: '投票', desc: '投票時間、地點與方式' },
  { title: '開票結果', desc: '公布當選名單' }
]
</script>

<template>
  <main class="page">
    <PageHero title="科學會">
      <p v-if="currentOfficers.length" class="hero-lead">
        第 <strong class="num">{{ currentTerm }}</strong> 屆，共 <strong>{{ currentOfficers.length }} 位科幹</strong>為大家服務
      </p>
      <p v-else-if="officersStatus === 'loading'" class="hero-lead">讀取科幹資料中…</p>
      <p v-else class="hero-lead">科幹資料還沒建立</p>
    </PageHero>

    <div class="sheet">
    <div class="segmented" role="tablist" aria-label="科學會分頁">
      <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" @click="tab = t.key">
        {{ t.label }}
      </button>
    </div>

    <section v-if="tab === 'officers'">
      <ul class="card-grid officers">
        <li v-for="(o, i) in currentOfficers" :key="o.id" v-reveal="i * 70">
          <div v-tilt v-spotlight class="officer glow">
            <img v-if="o.photo" :src="o.photo" :alt="o.name" class="avatar" loading="lazy" />
            <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
            <p class="position">{{ o.position }}</p>
            <p class="name">{{ o.name }}</p>
            <p class="duty">{{ o.duty }}</p>
          </div>
        </li>
      </ul>
    </section>

    <section v-else-if="tab === 'activities'" class="acts">
      <p class="tab-lead">{{ eventsStatus === 'loading' ? '讀取中…' : actsLead }}</p>

      <template v-if="upcomingActs.length">
        <h2 class="group-title">即將舉辦</h2>
        <ul class="timeline">
          <li v-for="(a, i) in upcomingActs" :key="a.id" v-reveal="i * 70" class="act act--next">
            <span class="act-dot" aria-hidden="true"></span>
            <p class="act-date num">{{ formatRange(a.start, a.end) }}<span class="act-count">{{ eventCountdown(a).text }}</span></p>
            <h3 class="act-title">{{ a.title }}</h3>
            <p v-if="a.note" class="act-summary">{{ a.note }}</p>
          </li>
        </ul>
      </template>

      <template v-for="g in pastGroups" :key="g.year">
        <h2 class="group-title num">{{ g.year }}</h2>
        <ul class="timeline">
          <li v-for="(a, i) in g.list" :key="a.id" v-reveal="i * 70" class="act">
            <span class="act-dot" aria-hidden="true"></span>
            <p class="act-date num">{{ formatDate(a.start) }}</p>
            <h3 class="act-title">{{ a.title }}</h3>
            <p v-if="a.note" class="act-summary">{{ a.note }}</p>
          </li>
        </ul>
      </template>
    </section>

    <section v-else class="election">
      <p class="tab-lead">目前沒有進行中的選舉</p>
      <p class="muted">選舉公告後，這裡會依照下面的流程公布時程、候選人和投票方式。</p>
      <ol class="steps">
        <li v-for="(s, i) in electionSteps" :key="s.title" v-reveal="i * 70" class="step">
          <span class="step-no num">{{ String(i + 1).padStart(2, '0') }}</span>
          <p class="step-title">{{ s.title }}</p>
          <p class="step-desc">{{ s.desc }}</p>
          <p class="step-status">尚未公布</p>
        </li>
      </ol>
    </section>
    </div>
  </main>
</template>

<style scoped>
.officers {
  margin-top: 24px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
}
.officer {
  height: 100%;
  padding: 24px;
}
.avatar {
  display: block;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
}
.avatar--initial {
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #5a3bf0, #241070);
  color: #fff;
  font-size: 1.0625rem;
  font-weight: 800;
}
.position {
  margin-top: 18px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--brand);
}
.name {
  font-size: 1.375rem;
  font-weight: 800;
}
.duty {
  margin-top: 4px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.tab-lead {
  margin-top: 24px;
  font-size: 1.25rem;
  font-weight: 800;
}
.acts {
  max-width: 760px;
}
.group-title {
  margin: 32px 0 8px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink-3);
  letter-spacing: 0.06em;
}
.timeline {
  list-style: none;
  margin: 0;
  padding: 0 0 0 24px;
  border-left: 2px solid var(--line);
}
.act {
  position: relative;
  padding: 10px 0 18px;
}
.act-dot {
  position: absolute;
  left: -31px;
  top: 16px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--bg);
  border: 2px solid var(--activity);
}
.act--next .act-dot {
  background: var(--activity);
  box-shadow: 0 0 0 4px var(--activity-soft);
}
.act-date {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.act-count {
  margin-left: 10px;
  font-weight: 700;
  color: var(--activity);
}
.act-title {
  font-size: 1.0625rem;
  font-weight: 700;
}
.act-summary {
  font-size: 0.875rem;
  color: var(--ink-2);
}

.election .muted {
  margin-top: 4px;
}
.steps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 12px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
  counter-reset: none;
}
.step {
  padding: 20px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius);
}
.step-no {
  font-size: 0.8125rem;
  font-weight: 800;
  color: var(--ink-3);
}
.step-title {
  margin-top: 8px;
  font-size: 1.0625rem;
  font-weight: 800;
}
.step-desc {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.step-status {
  margin-top: 12px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
</style>
