<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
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
    <PageHero :title="item && !locked ? item.title : '公告'">
      <template #top>
        <button class="hero-btn back" @click="back"><AppIcon name="chevron-left" :size="18" />公告</button>
      </template>
      <p v-if="item && !locked" class="hero-lead num">發布於 {{ formatFullDate(item.createdAt) }}</p>
    </PageHero>

    <div class="sheet">
    <article v-if="item && !locked" v-reveal class="article">
      <p class="meta">
        <span v-if="item.pinned" class="pinned"><AppIcon name="pin" :size="14" />置頂</span>
        <span class="tag" :class="categoryTone(item.category) && `tag--${categoryTone(item.category)}`">{{ item.category }}</span>
        <span v-if="item.audience === 'school'" class="pinned"><AppIcon name="lock" :size="13" />校內</span>
      </p>
      <div class="body">{{ item.body }}</div>
    </article>

    <div v-else-if="locked" class="empty">
      <AppIcon name="lock" :size="32" />
      <p>這是校內公告，請用學校帳號登入後查看。</p>
      <RouterLink to="/more" class="btn btn--ghost login-link">前往登入</RouterLink>
    </div>

    <div v-else class="empty">
      <p>找不到這則公告，可能已經被刪除。</p>
    </div>
    </div>
  </main>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 12px 0 6px;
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
.article {
  max-width: 760px;
}
.body {
  margin-top: 14px;
  white-space: pre-line;
  line-height: 1.85;
  font-size: 1.0625rem;
}
.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
}
.login-link {
  margin-top: 4px;
}
</style>
