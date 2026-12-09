<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { announcements } from '@/data/mock'
import { categoryTone } from '@/constants/types'
import { canSeeAnnouncement } from '@/utils/announcements'
import { formatFullDate } from '@/utils/date'
import { useAuth } from '@/stores/auth'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { isSchoolMember } = useAuth()

const item = computed(() => announcements.find((a) => a.id === props.id))
const locked = computed(() => item.value && !canSeeAnnouncement(item.value, isSchoolMember.value))

function back() {
  if (window.history.state?.back) router.back()
  else router.push('/news')
}
</script>

<template>
  <main class="page">
    <button class="back" @click="back"><AppIcon name="chevron-left" :size="20" />公告</button>

    <article v-if="item && !locked" class="article">
      <p class="meta">
        <span v-if="item.pinned" class="pinned"><AppIcon name="pin" :size="14" />置頂</span>
        <span class="tag" :class="categoryTone(item.category) && `tag--${categoryTone(item.category)}`">{{ item.category }}</span>
        <span v-if="item.audience === 'school'" class="pinned"><AppIcon name="lock" :size="13" />校內</span>
      </p>
      <h1 class="title">{{ item.title }}</h1>
      <p class="date num">發布於 {{ formatFullDate(item.createdAt) }}</p>
      <div class="body card">{{ item.body }}</div>
    </article>

    <div v-else-if="locked" class="card empty">
      <AppIcon name="lock" :size="32" />
      <p>這是校內公告，請用學校帳號登入後查看。</p>
      <RouterLink to="/more" class="btn btn--ghost login-link">前往登入</RouterLink>
    </div>

    <div v-else class="card empty">
      <p>找不到這則公告，可能已經被刪除。</p>
    </div>
  </main>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin: calc(env(safe-area-inset-top) + 4px) 0 8px -6px;
  padding: 6px 8px;
  border: 0;
  background: none;
  color: var(--brand);
  font-weight: 600;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.75rem;
}
.pinned {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 700;
  color: var(--ink-2);
}
.title {
  margin-top: 8px;
  font-size: 1.5rem;
  line-height: 1.35;
  font-weight: 800;
}
.date {
  margin-top: 6px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.body {
  margin-top: 16px;
  padding: 18px;
  white-space: pre-line;
  line-height: 1.8;
}
.empty {
  display: grid;
  justify-items: center;
  gap: 10px;
}
.login-link {
  margin-top: 4px;
}
</style>
