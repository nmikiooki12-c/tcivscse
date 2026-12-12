<script setup>
import { ref, computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AnnouncementCard from '@/components/AnnouncementCard.vue'
import PageHero from '@/components/PageHero.vue'
import { ANNOUNCEMENT_CATEGORIES } from '@/constants/types'
import { sortAnnouncements } from '@/utils/announcements'
import { useAuth } from '@/stores/auth'
import { useAnnouncements } from '@/stores/content'

const { isSchoolMember } = useAuth()
// 訪客的查詢只會拿到公開公告（規則規定），所以這裡不用再過濾
const { announcements, status } = useAnnouncements()
const filter = ref('全部')
const filters = ['全部', ...ANNOUNCEMENT_CATEGORIES.map((c) => c.value)]

const list = computed(() =>
  sortAnnouncements(
    filter.value === '全部' ? announcements.value : announcements.value.filter((a) => a.category === filter.value)
  )
)
</script>

<template>
  <main class="page">
    <PageHero title="公告">
      <p v-if="status === 'loading'" class="hero-lead">讀取公告中…</p>
      <p v-else class="hero-lead">
        共 <strong class="num">{{ list.length }}</strong> 則{{ filter === '全部' ? '' : `「${filter}」` }}公告，置頂的排在最前面
      </p>
    </PageHero>

    <div class="sheet">
    <div class="chips" role="group" aria-label="依分類篩選">
      <button v-for="f in filters" :key="f" class="chip" :aria-pressed="filter === f" @click="filter = f">{{ f }}</button>
    </div>

    <p v-if="!isSchoolMember" class="notice hint">
      <AppIcon name="lock" :size="18" />
      <span>有些公告只給校內同學看，用學校帳號登入後才看得到。</span>
    </p>

    <TransitionGroup v-if="list.length" tag="ul" name="row" class="entries entries--ruled news-list">
      <li v-for="(a, i) in list" :key="a.id" :style="{ '--i': i }"><AnnouncementCard :item="a" /></li>
    </TransitionGroup>
    <p v-else-if="status === 'loading'" class="empty">載入中…</p>
    <p v-else-if="status === 'error'" class="empty">公告讀取失敗，請重新整理再試一次。</p>
    <p v-else class="empty">{{ filter === '全部' ? '目前沒有公告' : '這個分類目前沒有公告' }}</p>
    </div>
  </main>
</template>

<style scoped>
.hint {
  margin-top: 16px;
}
.news-list {
  margin-top: 28px;
}
/* 切換分類時，新出現的公告一列接一列浮上來；位置改變的會滑到新位置 */
.row-enter-active {
  transition: opacity var(--dur-2) var(--ease-out), transform var(--dur-2) var(--ease-out);
  transition-delay: calc(min(var(--i), 8) * 40ms);
}
.row-enter-from {
  opacity: 0;
  transform: translateY(14px);
}
.row-leave-active {
  display: none;
}
.row-move {
  transition: transform var(--dur-2) var(--ease-out);
}
</style>
