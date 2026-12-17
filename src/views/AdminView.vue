<script setup>
import { computed, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { askLogout } from '@/stores/authFx'
import PageHero from '@/components/PageHero.vue'
import AdminAnnouncements from '@/components/admin/AdminAnnouncements.vue'
import AdminEvents from '@/components/admin/AdminEvents.vue'
import AdminActivities from '@/components/admin/AdminActivities.vue'
import AdminOfficers from '@/components/admin/AdminOfficers.vue'
import AdminRoles from '@/components/admin/AdminRoles.vue'
import AdminTeachers from '@/components/admin/AdminTeachers.vue'
import AdminContent from '@/components/admin/AdminContent.vue'
import AdminBackup from '@/components/admin/AdminBackup.vue'
import AdminControl from '@/components/admin/AdminControl.vue'
import AdminReports from '@/components/admin/AdminReports.vue'
import AdminNotes from '@/components/admin/AdminNotes.vue'
import AdminSecurity from '@/components/admin/AdminSecurity.vue'
import AdminStudents from '@/components/admin/AdminStudents.vue'
import AdminSig from '@/components/admin/AdminSig.vue'
import AdminAwards from '@/components/admin/AdminAwards.vue'
import AdminFees from '@/components/admin/AdminFees.vue'
import AdminNotifs from '@/components/admin/AdminNotifs.vue'
import { lastBackup, daysSinceBackup, REMIND_DAYS } from '@/utils/backupReminder'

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
  { key: 'sig', label: '共學社群', component: AdminSig },
  { key: 'awards', label: '競賽成績', component: AdminAwards },
  { key: 'fees', label: '科費收支', component: AdminFees },
  { key: 'reports', label: '問題回報', component: AdminReports },
  { key: 'notes', label: '共學筆記', component: AdminNotes },
  ...(isAdmin.value
    ? [
        { key: 'notifs', label: '通知', component: AdminNotifs },
        { key: 'security', label: '資安回報', component: AdminSecurity },
        { key: 'students', label: '學生名單', component: AdminStudents },
        { key: 'control', label: '網站開關', component: AdminControl },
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

// 管理員：太久沒備份就提醒（記在這台裝置，見 src/utils/backupReminder.js）
const backupDays = computed(() => (lastBackup.value, daysSinceBackup()))
const remindBackup = computed(() => isAdmin.value && tab.value.key !== 'backup' && (backupDays.value === null || backupDays.value >= REMIND_DAYS))
</script>

<template>
  <main class="page">
    <PageHero title="後台">
      <p class="hero-lead">
        你是<strong>{{ roleLabel }}</strong>，可以編輯公告、行事曆、活動紀錄、科幹、老師、網站內容、共學社群、競賽成績和科費收支<template v-if="isAdmin">，也可以設定其他人的權限</template>。
        存檔後網站會馬上更新。
      </p>
      <p class="admin-who">
        {{ state.user?.email }}
        <button class="hero-btn" @click="askLogout">登出</button>
      </p>
    </PageHero>
    <div class="sheet">
      <p v-if="remindBackup" class="backup-remind">
        <span>{{ backupDays === null ? '這台裝置還沒備份過資料庫' : `已經 ${backupDays} 天沒備份資料庫` }}，下載一份比較安心。</span>
        <button type="button" class="btn btn--sm" @click="select('backup')">去備份</button>
      </p>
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
/* 太久沒備份：一行提醒，粗線開頭（不用卡片框） */
.backup-remind {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 0 0 20px;
  padding: 8px 0 8px 14px;
  border-left: 3px solid var(--brand);
  font-size: 0.9375rem;
}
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
