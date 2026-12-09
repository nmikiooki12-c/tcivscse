<script setup>
import { computed } from 'vue'
import EventRow from '@/components/EventRow.vue'
import AnnouncementCard from '@/components/AnnouncementCard.vue'
import { settings, events, announcements } from '@/data/mock'
import { daysUntil, formatFullDate, eventCountdown } from '@/utils/date'
import { sortAnnouncements, canSeeAnnouncement } from '@/utils/announcements'
import { useAuth } from '@/stores/auth'

const { isSchoolMember } = useAuth()

const examDays = computed(() => daysUntil(settings.examDate))

// 還沒結束的事項，依開始日期排序，取前 5 則
const upcoming = computed(() =>
  events
    .filter((e) => eventCountdown(e).state !== 'past')
    .sort((a, b) => a.start - b.start)
    .slice(0, 5)
)

const pinned = computed(() =>
  sortAnnouncements(announcements.filter((a) => a.pinned && canSeeAnnouncement(a, isSchoolMember.value)))
)
</script>

<template>
  <main class="page">
    <h1 class="sr-only">台中高工資訊科</h1>

    <!-- 統測倒數：整頁最重要的資訊 -->
    <section class="hero" aria-labelledby="exam-title">
      <p id="exam-title" class="hero-label">距離統測還有</p>
      <p v-if="examDays > 0" class="hero-count">
        <strong class="hero-num num">{{ examDays }}</strong>
        <span class="hero-unit">天</span>
      </p>
      <p v-else-if="examDays === 0" class="hero-count"><strong class="hero-num">就是今天</strong></p>
      <p v-else class="hero-count"><strong class="hero-num hero-num--sm">統測已結束</strong></p>
      <p class="hero-date num">{{ formatFullDate(settings.examDate) }}</p>
    </section>

    <section class="section" aria-labelledby="upcoming-title">
      <div class="section-head">
        <h2 id="upcoming-title" class="section-title">近期事項</h2>
        <RouterLink to="/calendar" class="section-link">看行事曆</RouterLink>
      </div>
      <ul v-if="upcoming.length" class="list card stack">
        <li v-for="e in upcoming" :key="e.id">
          <EventRow :event="e" />
        </li>
      </ul>
      <p v-else class="card empty">最近沒有排定的事項</p>
    </section>

    <section class="section" aria-labelledby="pinned-title">
      <div class="section-head">
        <h2 id="pinned-title" class="section-title">置頂公告</h2>
        <RouterLink to="/news" class="section-link">全部公告</RouterLink>
      </div>
      <ul v-if="pinned.length" class="list cards">
        <li v-for="a in pinned" :key="a.id"><AnnouncementCard :item="a" /></li>
      </ul>
      <p v-else class="card empty">目前沒有置頂公告</p>
    </section>
  </main>
</template>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.hero {
  margin-top: calc(env(safe-area-inset-top) + 8px);
  padding: 22px 22px 20px;
  border-radius: 20px;
  background: linear-gradient(145deg, var(--brand) 0%, var(--brand-strong) 100%);
  color: var(--on-brand);
  box-shadow: 0 8px 24px rgb(74 47 181 / 0.25);
}
.hero-label {
  font-size: 1rem;
  font-weight: 600;
  opacity: 0.9;
}
.hero-count {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin: 2px 0 6px;
}
.hero-num {
  font-size: clamp(4.5rem, 24vw, 6.5rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
}
.hero-num--sm {
  font-size: 2.25rem;
}
.hero-unit {
  font-size: 1.5rem;
  font-weight: 700;
}
.hero-date {
  font-size: 0.875rem;
  opacity: 0.85;
}

.stack li + li {
  border-top: 1px solid var(--line);
}
.stack {
  overflow: hidden;
}

.cards {
  display: grid;
  gap: 10px;
}
</style>
