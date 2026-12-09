<script setup>
import { ref, computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AnnouncementCard from '@/components/AnnouncementCard.vue'
import PageHero from '@/components/PageHero.vue'
import { announcements } from '@/data/mock'
import { ANNOUNCEMENT_CATEGORIES } from '@/constants/types'
import { sortAnnouncements, canSeeAnnouncement } from '@/utils/announcements'
import { useAuth } from '@/stores/auth'

const { isSchoolMember } = useAuth()
const filter = ref('全部')
const filters = ['全部', ...ANNOUNCEMENT_CATEGORIES.map((c) => c.value)]

const visible = computed(() => announcements.filter((a) => canSeeAnnouncement(a, isSchoolMember.value)))
const hiddenCount = computed(() => announcements.length - visible.value.length)

const list = computed(() =>
  sortAnnouncements(filter.value === '全部' ? visible.value : visible.value.filter((a) => a.category === filter.value))
)
</script>

<template>
  <main class="page">
    <PageHero title="公告">
      <p class="hero-lead">
        共 <strong class="num">{{ list.length }}</strong> 則{{ filter === '全部' ? '' : `「${filter}」` }}公告，置頂的排在最前面
      </p>
    </PageHero>

    <div class="sheet">
    <div class="chips" role="group" aria-label="依分類篩選">
      <button v-for="f in filters" :key="f" class="chip" :aria-pressed="filter === f" @click="filter = f">{{ f }}</button>
    </div>

    <p v-if="hiddenCount" class="notice hint">
      <AppIcon name="lock" :size="18" />
      <span>還有 {{ hiddenCount }} 則校內公告，用學校帳號登入後才看得到。</span>
    </p>

    <TransitionGroup v-if="list.length" tag="ul" name="card" class="card-grid news-list">
      <li v-for="(a, i) in list" :key="a.id" :style="{ '--i': i }"><AnnouncementCard :item="a" /></li>
    </TransitionGroup>
    <p v-else class="empty">這個分類目前沒有公告</p>
    </div>
  </main>
</template>

<style scoped>
.hint {
  margin-top: 12px;
}
.news-list {
  margin-top: 20px;
}
/* 切換分類時，卡片依序彈進來 */
.card-enter-active {
  transition: opacity 0.45s var(--ease-out), transform 0.45s var(--ease-out);
  transition-delay: calc(var(--i) * 50ms);
}
.card-enter-from {
  opacity: 0;
  transform: translateY(16px) scale(0.98);
}
.card-leave-active {
  display: none;
}
.card-move {
  transition: transform 0.45s var(--ease-out);
}
</style>
