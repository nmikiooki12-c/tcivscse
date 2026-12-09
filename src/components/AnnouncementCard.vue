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
  <RouterLink v-spotlight :to="`/news/${item.id}`" class="ann glow">
    <p class="meta">
      <span v-if="item.pinned" class="flag"><AppIcon name="pin" :size="13" />置頂</span>
      <span class="tag" :class="tone && `tag--${tone}`">{{ item.category }}</span>
      <span v-if="item.audience === 'school'" class="flag"><AppIcon name="lock" :size="12" />校內</span>
      <span class="date num">{{ formatDate(item.createdAt) }}</span>
    </p>
    <h3 class="title">{{ item.title }}</h3>
    <p class="excerpt">{{ excerpt(item.body, 60) }}</p>
    <span class="more" aria-hidden="true">閱讀全文 →</span>
  </RouterLink>
</template>

<style scoped>
.ann {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 20px 22px;
}
.ann:active {
  opacity: 0.7;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.75rem;
  color: var(--ink-3);
}
.flag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 600;
  color: var(--ink-2);
}
.date {
  margin-left: auto;
}
.title {
  margin-top: 10px;
  font-size: 1.125rem;
  font-weight: 800;
  line-height: 1.45;
}
.excerpt {
  margin-top: 4px;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.more {
  margin-top: auto;
  padding-top: 14px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--brand);
  opacity: 0;
  transform: translateX(-6px);
  transition: opacity 0.3s, transform 0.3s var(--ease-out);
}
@media (hover: hover) {
  .ann:hover .more {
    opacity: 1;
    transform: none;
  }
}
@media (hover: none) {
  .more {
    display: none;
  }
}
</style>
