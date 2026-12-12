<script setup>
import { computed, toRef, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { categoryTone } from '@/constants/types'
import { formatFullDate } from '@/utils/date'
import { useAuth } from '@/stores/auth'
import { useAnnouncement } from '@/stores/content'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { isSchoolMember } = useAuth()

const { item, status } = useAnnouncement(toRef(props, 'id'), onBeforeUnmount)
const ready = computed(() => status.value === 'ready' && item.value)
// 訪客讀不到的公告（校內公告，或根本不存在）都會被規則拒絕，兩種情況分不出來
const locked = computed(() => status.value === 'locked')

// 內文裡的網址變成可以點的連結（只認 http/https；用文字節點組出來，不用 v-html）
const URL_RE = /(https?:\/\/[^\s<>「」（）()，。、]+)/g
const bodyParts = computed(() =>
  (item.value?.body ?? '').split(URL_RE).map((text, i) => ({ text, link: i % 2 === 1 }))
)

function back() {
  if (window.history.state?.back) router.back()
  else router.push('/news')
}
</script>

<template>
  <main class="page">
    <PageHero :title="ready ? item.title : '公告'">
      <template #top>
        <button class="hero-btn back" @click="back"><AppIcon name="chevron-left" :size="18" />公告</button>
      </template>
      <p v-if="ready" class="hero-lead num">發布於 {{ formatFullDate(item.createdAt) }}</p>
    </PageHero>

    <div class="sheet">
    <p v-if="status === 'loading'" class="empty">載入中…</p>

    <article v-else-if="ready" v-reveal class="article">
      <p class="meta">
        <span v-if="item.pinned" class="pinned"><AppIcon name="pin" :size="14" />置頂</span>
        <span class="tag" :class="categoryTone(item.category) && `tag--${categoryTone(item.category)}`">{{ item.category }}</span>
        <span v-if="item.audience === 'school'" class="pinned"><AppIcon name="lock" :size="13" />校內</span>
      </p>
      <div class="body"><template v-for="(p, i) in bodyParts" :key="i"><a v-if="p.link" :href="p.text" target="_blank" rel="noopener" class="body-link">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></div>
    </article>

    <div v-else-if="locked" class="empty">
      <AppIcon name="lock" :size="32" />
      <p v-if="isSchoolMember">你沒有權限看這則公告。</p>
      <p v-else>這則公告只給校內同學看（也可能已經被刪除），請用學校帳號登入後再看一次。</p>
      <RouterLink v-if="!isSchoolMember" to="/more" class="btn btn--ghost login-link">前往登入</RouterLink>
    </div>

    <div v-else-if="status === 'error'" class="empty">
      <p>公告讀取失敗，請重新整理再試一次。</p>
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
.body-link {
  text-decoration: underline;
  text-underline-offset: 3px;
  word-break: break-all;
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
