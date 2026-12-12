<script setup>
import { computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { useOfficers, useEvents } from '@/stores/content'
import { formatDate, eventCountdown, schoolYear } from '@/utils/date'

// 科幹讀 Firestore（最新一屆），每一位都點得進去看個人頁（/council/:id）
const { officers: currentOfficers, term: currentTerm, status: officersStatus } = useOfficers()

// 活動紀錄 = 行事曆裡類型是「活動」、而且已經結束的事項，依學年度分組（新的在上面）。
// 科幹在後台的行事曆新增活動，結束後這裡就會自動出現，不用另外維護。
// 只算後台新增的（科學會自己的活動）；學校行事曆同步來的（社團、運動會…）不算科學會的活動紀錄。
const { own, status: eventsStatus } = useEvents()
const pastGroups = computed(() => {
  const past = own.value
    .filter((e) => e.type === 'activity' && eventCountdown(e).state === 'past')
    .sort((a, b) => b.start - a.start)
  const map = new Map()
  for (const e of past) {
    const y = schoolYear(e.start)
    if (!map.has(y)) map.set(y, [])
    map.get(y).push(e)
  }
  return [...map.entries()].map(([year, list]) => ({ year, list }))
})
const pastCount = computed(() => pastGroups.value.reduce((n, g) => n + g.list.length, 0))
</script>

<template>
  <main class="page">
    <PageHero title="科學會">
      <p v-if="currentOfficers.length" class="hero-lead">
        第 <strong class="num">{{ currentTerm }}</strong> 屆，<strong>{{ currentOfficers.length }} 位科幹</strong>。點名字可以看每個人負責什麼、幹介貼文。
      </p>
      <p v-else-if="officersStatus === 'loading'" class="hero-lead">讀取科幹資料中…</p>
      <p v-else class="hero-lead">科幹資料還沒建立</p>
    </PageHero>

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
            <RouterLink :to="`/council/${o.id}`" class="entry officer" data-cursor="認識">
              <span class="entry-meta">{{ o.position }}</span>
              <span class="entry-title">{{ o.name }}</span>
              <span v-if="o.duty" class="entry-sub">{{ o.duty }}</span>
              <span class="entry-aside">
                <img v-if="o.photo" :src="o.photo" alt="" class="avatar" loading="lazy" />
                <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
                <span class="entry-go" aria-hidden="true">→</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">活動紀錄</h2>
          <span v-if="pastCount" class="head-note num">共 {{ pastCount }} 場</span>
        </div>
        <p v-if="eventsStatus === 'loading' && !pastCount" class="empty">讀取中…</p>
        <p v-else-if="!pastCount" class="empty">還沒有活動紀錄</p>

        <div v-for="g in pastGroups" :key="g.year" class="year">
          <h3 class="year-title num">
            <span class="year-num">{{ g.year }}</span>學年度<span class="year-count">{{ g.list.length }} 場</span>
          </h3>
          <ul class="entries">
            <li v-for="(a, i) in g.list" :key="a.id" v-reveal="i * 60">
              <div class="entry">
                <span class="entry-meta num">
                  <span class="entry-type"><span class="dot dot--activity"></span>活動</span>
                  <span>{{ formatDate(a.start) }}</span>
                </span>
                <span class="entry-title">{{ a.title }}</span>
                <span v-if="a.note" class="entry-sub">{{ a.note }}</span>
              </div>
            </li>
          </ul>
        </div>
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
.officer .entry-aside {
  display: flex;
  align-items: center;
  gap: 16px;
}
.avatar {
  display: block;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  object-fit: cover;
  transition: transform var(--dur-2) var(--ease-spring);
}
.avatar--initial {
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--bg);
  font-size: 0.875rem;
  font-weight: 700;
}
@media (hover: hover) and (pointer: fine) {
  a.entry:hover .avatar--initial {
    background: var(--bg);
    color: var(--ink);
  }
  a.entry:hover .avatar {
    transform: rotate(-8deg) scale(1.08);
  }
}

/* 學年度：大號數字開頭，像年鑑的分隔頁 */
.year {
  margin-top: 28px;
}
.year-title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line-strong);
  font-size: 0.9375rem;
  font-weight: 700;
}
.year-num {
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.04em;
}
.year-count {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-3);
}
</style>
