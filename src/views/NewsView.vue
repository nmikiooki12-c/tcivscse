<script setup>
import { ref, computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AnnouncementCard from '@/components/AnnouncementCard.vue'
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
    <h1 class="page-title">公告</h1>
    <p class="page-lead">
      共 <strong class="num">{{ list.length }}</strong> 則{{ filter === '全部' ? '' : `「${filter}」` }}公告，置頂的排在最前面
    </p>

    <div class="chips" role="group" aria-label="依分類篩選">
      <button v-for="f in filters" :key="f" class="chip" :aria-pressed="filter === f" @click="filter = f">{{ f }}</button>
    </div>

    <p v-if="hiddenCount" class="notice hint">
      <AppIcon name="lock" :size="18" />
      <span>還有 {{ hiddenCount }} 則校內公告，用學校帳號登入後才看得到。</span>
    </p>

    <ul v-if="list.length" class="list cards">
      <li v-for="a in list" :key="a.id"><AnnouncementCard :item="a" /></li>
    </ul>
    <p v-else class="card empty">這個分類目前沒有公告</p>
  </main>
</template>

<style scoped>
.hint {
  margin-top: 12px;
}
.cards {
  display: grid;
  gap: 10px;
  margin-top: 14px;
}
.empty {
  margin-top: 14px;
}
</style>
