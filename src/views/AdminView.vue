<script setup>
import { computed, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth, signOut } from '@/stores/auth'
import PageHero from '@/components/PageHero.vue'
import AdminAnnouncements from '@/components/admin/AdminAnnouncements.vue'
import AdminEvents from '@/components/admin/AdminEvents.vue'
import AdminActivities from '@/components/admin/AdminActivities.vue'
import AdminOfficers from '@/components/admin/AdminOfficers.vue'
import AdminRoles from '@/components/admin/AdminRoles.vue'
import AdminTeachers from '@/components/admin/AdminTeachers.vue'
import AdminContent from '@/components/admin/AdminContent.vue'
import AdminBackup from '@/components/admin/AdminBackup.vue'

// 路由守衛（router/index.js）先擋一次；真正的限制在 firestore.rules
const route = useRoute()
const router = useRouter()
const { state, isAdmin, isOfficer } = useAuth()

// 在後台時登出或被降級，就離開後台
watch(isOfficer, (ok) => {
  if (!ok) router.replace({ name: 'login', query: { next: '/admin' } })
})

const tabs = computed(() => [
  { key: 'announcements', label: '公告', component: AdminAnnouncements },
  { key: 'events', label: '行事曆', component: AdminEvents },
  { key: 'activities', label: '活動紀錄', component: AdminActivities },
  { key: 'officers', label: '科幹資料', component: AdminOfficers },
  { key: 'teachers', label: '老師', component: AdminTeachers },
  { key: 'content', label: '網站內容', component: AdminContent },
  ...(isAdmin.value
    ? [
        { key: 'roles', label: '權限', component: AdminRoles },
        { key: 'backup', label: '備份', component: AdminBackup }
      ]
    : [])
])
// 分頁記在網址（?tab=events），重新整理後還在同一頁
const tab = computed(() => tabs.value.find((t) => t.key === route.query.tab) ?? tabs.value[0])
function select(key) {
  router.replace({ query: { ...route.query, tab: key } })
}

// 畫面下方的小提示（「公告已發布」之類），各分頁用 inject('notify') 呼叫
const toast = ref('')
let timer = 0
provide('notify', (msg) => {
  toast.value = msg
  clearTimeout(timer)
  timer = setTimeout(() => (toast.value = ''), 3200)
})

const roleLabel = computed(() => ({ officer: '科幹', admin: '管理員' })[state.role] ?? '')
</script>

<template>
  <main class="page">
    <PageHero title="後台">
      <p class="hero-lead">
        你是<strong>{{ roleLabel }}</strong>，可以編輯公告、行事曆、活動紀錄、科幹、老師和網站內容<template v-if="isAdmin">，也可以設定其他人的權限</template>。
        存檔後網站會馬上更新。
      </p>
      <p class="admin-who">
        {{ state.user?.email }}
        <button class="hero-btn" @click="signOut">登出</button>
      </p>
    </PageHero>
    <div class="sheet">
      <div class="segmented" role="tablist" aria-label="後台分頁">
        <button
          v-for="t in tabs"
          :key="t.key"
          role="tab"
          :aria-selected="tab.key === t.key"
          @click="select(t.key)"
        >
          {{ t.label }}
        </button>
      </div>
      <KeepAlive>
        <Transition name="swap" mode="out-in"><component :is="tab.component" :key="tab.key" /></Transition>
      </KeepAlive>
    </div>

    <Transition name="toast">
      <p v-if="toast" class="toast" role="status">{{ toast }}</p>
    </Transition>
  </main>
</template>

<style scoped>
.admin-who {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.admin-who .hero-btn {
  padding: 0 12px;
  font-family: var(--font-sans);
}
.toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--nav-space) + 16px);
  z-index: 30;
  max-width: calc(100vw - 32px);
  padding: 12px 20px;
  border-radius: 999px;
  background: var(--night);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 16px 40px -12px rgb(0 0 0 / 0.5);
  transform: translateX(-50%);
}
@media (min-width: 900px) {
  .toast {
    bottom: 32px;
  }
}
.toast-enter-active,
.toast-leave-active {
  transition: opacity var(--dur-1), transform var(--dur-2) var(--ease-spring);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 12px);
}
</style>
