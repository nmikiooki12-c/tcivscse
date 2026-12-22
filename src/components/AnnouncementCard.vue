<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { categoryTone } from '@/constants/types'
import { formatDate } from '@/utils/date'
import { excerpt } from '@/utils/announcements'

const props = defineProps({
  item: { type: Object, required: true }
})

const tone = computed(() => categoryTone(props.item.category))
</script>

<template>
  <!-- 公告的一列：分類、日期 → 標題 → 摘要，右邊箭頭（共用 base.css 的 .entry） -->
  <RouterLink :to="`/news/${item.id}`" class="entry ann" data-cursor="閱讀">
    <span class="entry-meta num">
      <span v-if="item.pinned" class="flag"><AppIcon name="pin" :size="13" />置頂</span>
      <span class="tag" :class="tone && `tag--${tone}`">{{ item.category }}</span>
      <span v-if="item.audience === 'school'" class="flag"><AppIcon name="lock" :size="12" />校內</span>
      <span class="entry-date">{{ formatDate(item.createdAt) }}</span>
    </span>
    <span class="entry-title">{{ item.title }}</span>
    <span class="entry-sub">{{ excerpt(item.body, 70) }}</span>
    <span class="entry-aside"><span class="entry-go" aria-hidden="true">→</span></span>
  </RouterLink>
</template>

<style scoped>
.flag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 600;
  color: var(--ink-2);
}
</style>
