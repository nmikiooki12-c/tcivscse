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
  <RouterLink :to="`/news/${item.id}`" class="ann card">
    <p class="meta">
      <span v-if="item.pinned" class="pinned"><AppIcon name="pin" :size="14" />置頂</span>
      <span class="tag" :class="tone && `tag--${tone}`">{{ item.category }}</span>
      <span v-if="item.audience === 'school'" class="school"><AppIcon name="lock" :size="13" />校內</span>
      <span class="date num">{{ formatDate(item.createdAt) }}</span>
    </p>
    <h3 class="title">{{ item.title }}</h3>
    <p class="excerpt">{{ excerpt(item.body) }}</p>
  </RouterLink>
</template>

<style scoped>
.ann {
  display: block;
  padding: 14px 16px;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.75rem;
  color: var(--ink-3);
}
.pinned,
.school {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 700;
  color: var(--ink-2);
}
.date {
  margin-left: auto;
}
.title {
  margin-top: 6px;
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.4;
}
.excerpt {
  margin-top: 4px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
</style>
