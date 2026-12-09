<script setup>
import { ref, computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { useOfficers, useEvents } from '@/stores/content'
import { formatDate, formatRange, eventCountdown } from '@/utils/date'

const tab = ref('officers')
const tabs = [
  { key: 'officers', label: '科幹介紹' },
  { key: 'activities', label: '活動紀錄' }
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
      <ul class="people">
        <li v-for="(o, i) in currentOfficers" :key="o.id" v-reveal="i * 60" class="person">
          <img v-if="o.photo" :src="o.photo" :alt="o.name" class="avatar" loading="lazy" />
          <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
          <div>
            <p class="position">{{ o.position }}</p>
            <p class="name">{{ o.name }}</p>
            <p v-if="o.duty" class="duty">{{ o.duty }}</p>
          </div>
        </li>
      </ul>
    </section>

    <section v-else class="acts">
      <p class="tab-lead">{{ eventsStatus === 'loading' ? '讀取中…' : actsLead }}</p>

      <section v-if="upcomingActs.length" v-reveal class="section">
        <div class="section-head"><h2 class="section-title">即將舉辦</h2></div>
        <ul class="entries">
          <li v-for="a in upcomingActs" :key="a.id">
            <div class="entry tone-activity">
              <span class="entry-meta num">{{ formatRange(a.start, a.end) }}</span>
              <span class="entry-title">{{ a.title }}</span>
              <span v-if="a.note" class="entry-sub">{{ a.note }}</span>
              <span class="entry-aside num">
                <template v-if="eventCountdown(a).state === 'future'"><b>{{ eventCountdown(a).days }}</b>天後</template>
                <template v-else>{{ eventCountdown(a).text }}</template>
              </span>
            </div>
          </li>
        </ul>
      </section>

      <section v-for="g in pastGroups" :key="g.year" v-reveal class="section">
        <div class="section-head"><h2 class="section-title num">{{ g.year }} 年</h2><span class="muted">{{ g.list.length }} 場</span></div>
        <ul class="entries">
          <li v-for="a in g.list" :key="a.id">
            <div class="entry">
              <span class="entry-meta num">{{ formatDate(a.start) }}</span>
              <span class="entry-title">{{ a.title }}</span>
              <span v-if="a.note" class="entry-sub">{{ a.note }}</span>
            </div>
          </li>
        </ul>
      </section>
    </section>
    </div>
  </main>
</template>

<style scoped>
/* 科幹：沒有框，一個人一格，上面一條細線 */
.people {
  list-style: none;
  margin: 32px 0 0;
  padding: 0;
  display: grid;
  gap: 0 40px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
}
.person {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 22px 0 26px;
  border-top: 1px solid var(--line-strong);
}
.avatar {
  flex: none;
  display: block;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  object-fit: cover;
  transition: transform var(--dur-2) var(--ease-out);
}
.avatar--initial {
  display: grid;
  place-items: center;
  background: var(--night);
  color: #fff;
  font-size: 0.9375rem;
  font-weight: 800;
}
@media (hover: hover) {
  .person:hover .avatar {
    transform: rotate(-6deg);
  }
}
.position {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-3);
}
.name {
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.3;
}
.duty {
  margin-top: 4px;
  font-size: 0.875rem;
  color: var(--ink-2);
}

.tab-lead {
  margin-top: 28px;
  font-size: clamp(1.25rem, 2vw, 1.625rem);
  font-weight: 800;
}
.acts {
  max-width: 880px;
}
.acts .section {
  margin-top: 40px;
}
</style>
