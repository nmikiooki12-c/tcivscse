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
import AdminSecurity from '@/components/admin/AdminSecurity.vue'
import AdminStudents from '@/components/admin/AdminStudents.vue'
import AdminSig from '@/components/admin/AdminSig.vue'
import AdminAwards from '@/components/admin/AdminAwards.vue'
import AdminFees from '@/components/admin/AdminFees.vue'
import AdminElection from '@/components/admin/AdminElection.vue'
import DemoBar from '@/components/election/DemoBar.vue'
import AdminNotifs from '@/components/admin/AdminNotifs.vue'
import AdminStats from '@/components/admin/AdminStats.vue'
import OnlineNow from '@/components/admin/OnlineNow.vue'
import { canForce } from '@/utils/mobileApp'
import AdminLogs from '@/components/admin/AdminLogs.vue'
import { permsText } from '@/constants/perms'
import { lastBackup, daysSinceBackup, REMIND_DAYS } from '@/utils/backupReminder'

// 路由守衛（router/index.js）先擋一次；真正的限制在 firestore.rules
const route = useRoute()
const router = useRouter()
const { state, isAdmin, isOfficer, canEdit } = useAuth()

// 在後台時登出或被降級，就離開後台
watch(isOfficer, (ok) => {
  if (!ok) router.replace({ name: 'login', query: { next: '/admin' } })
})

// 科幹只看得到管理員開給他的分頁（細分科幹權限，src/constants/perms.js）；管理員全部
const tabs = computed(() => [
  ...[
  { key: 'announcements', label: '公告', component: AdminAnnouncements },
  { key: 'events', label: '行事曆', component: AdminEvents },
  { key: 'activities', label: '活動紀錄', component: AdminActivities },
  { key: 'officers', label: '科幹資料', component: AdminOfficers },
  { key: 'teachers', label: '老師', component: AdminTeachers },
  { key: 'content', label: '網站內容', component: AdminContent },
  { key: 'sig', label: '共學社群', component: AdminSig },
  { key: 'awards', label: '競賽成績', component: AdminAwards },
  { key: 'fees', label: '科費收支', component: AdminFees },
  { key: 'election', label: '選舉', component: AdminElection },
  { key: 'reports', label: '問題回報', component: AdminReports }
  ].filter((t) => (state.perms, canEdit(t.key))),
  ...(isAdmin.value
    ? [
        { key: 'stats', label: '數據', component: AdminStats },
        { key: 'logs', label: '操作紀錄', component: AdminLogs },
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
// 電腦版左邊的分組選單
const GROUP_OF = { stats: '數據', logs: '數據', reports: '回報', security: '回報', notifs: '回報', students: '管理', control: '管理', roles: '管理', backup: '管理' }
const groups = computed(() => {
  const out = []
  for (const t of tabs.value) {
    const name = GROUP_OF[t.key] || '內容'
    let g = out.find((x) => x.name === name)
    if (!g) out.push((g = { name, items: [] }))
    g.items.push(t)
  }
  return out
})
const tab = computed(() => tabs.value.find((t) => t.key === route.query.tab) ?? tabs.value[0] ?? null)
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

// 預覽網址 /admin?demo=1（在線名單）、?demo=election（選舉後台）：不能登入，只示範樣子（假資料）
const demo = canForce() && !state.user && ['1', 'election'].includes(route.query.demo) ? route.query.demo : ''

const roleLabel = computed(() => ({ officer: '科幹', admin: '管理員' })[state.role] ?? '')

// 管理員：太久沒備份就提醒（記在這台裝置，見 src/utils/backupReminder.js）
const backupDays = computed(() => (lastBackup.value, daysSinceBackup()))
const remindBackup = computed(() => isAdmin.value && tab.value?.key !== 'backup' && (backupDays.value === null || backupDays.value >= REMIND_DAYS))
</script>

<template>
  <main v-if="demo" class="page">
    <PageHero title="後台" />
    <div class="sheet">
      <DemoBar v-if="demo === 'election'" />
      <section class="glass gcard admin-body">
        <div class="gcard-head"><h2 class="gcard-title">{{ demo === '1' ? '數據' : '選舉' }}</h2><span class="gcard-note">預覽用的假資料</span></div>
        <OnlineNow v-if="demo === '1'" demo />
        <AdminElection v-else />
      </section>
    </div>
    <Transition name="toast">
      <p v-if="toast" class="toast" role="status">{{ toast }}</p>
    </Transition>
  </main>
  <main v-else class="page">
    <PageHero title="後台">
      <p class="hero-lead">
        你是<strong>{{ roleLabel }}</strong>，<template v-if="isAdmin">可以編輯所有內容、看數據和操作紀錄，也可以管理用戶和權限</template><template v-else>可以編輯：{{ permsText(state.perms) }}</template>。
        存檔後網站會馬上更新。
      </p>
      <p class="admin-who glass">
        <span>{{ state.user?.email?.split('@')[0] }}・{{ roleLabel }}</span>
        <button type="button" class="who-out" @click="askLogout">登出</button>
      </p>
    </PageHero>
    <div class="sheet">
      <p v-if="remindBackup" class="backup-remind glass">
        <span><b>{{ backupDays === null ? '這台裝置還沒備份過資料庫' : `已經 ${backupDays} 天沒備份資料庫` }}</b>下載一份比較安心</span>
        <button type="button" class="backup-go" @click="select('backup')">去備份</button>
      </p>
      <div class="admin-grid">
      <nav class="glass gcard admin-nav" aria-label="後台分頁">
        <template v-for="g in groups" :key="g.name">
          <p class="nav-group">{{ g.name }}</p>
          <button
            v-for="t in g.items"
            :key="t.key"
            type="button"
            class="nav-item"
            :aria-current="tab?.key === t.key ? 'page' : undefined"
            @click="select(t.key)"
          >{{ t.label }}</button>
        </template>
      </nav>
      <div class="admin-main">
      <div class="segmented admin-tabs" role="tablist" aria-label="後台分頁">
        <button
          v-for="t in tabs"
          :key="t.key"
          role="tab"
          :aria-selected="tab?.key === t.key"
          @click="select(t.key)"
        >
          {{ t.label }}
        </button>
      </div>
      <section v-if="!tab" class="glass gcard admin-body">
        <p class="empty">管理員還沒開放任何分頁給你。有需要請找管理員。</p>
      </section>
      <section v-else class="glass gcard admin-body">
        <div class="gcard-head"><h2 class="gcard-title">{{ tab.label }}</h2></div>
        <KeepAlive>
          <Transition name="swap" mode="out-in"><component :is="tab.component" :key="tab.key" /></Transition>
        </KeepAlive>
      </section>
      </div>
      </div>
    </div>

    <Transition name="toast">
      <p v-if="toast" class="toast" role="status">{{ toast }}</p>
    </Transition>
  </main>
</template>

<style scoped>
.backup-remind {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin: 0 0 16px;
  padding: 14px 16px 14px 20px;
  border-radius: 24px;
  background: color-mix(in srgb, var(--exam-soft) 80%, transparent);
  font-size: 0.875rem;
  color: var(--ink-2);
}
.backup-remind b {
  display: block;
  color: var(--ink);
}
.backup-go {
  min-height: 40px;
  padding: 0 18px;
  border: 0;
  border-radius: 999px;
  background: var(--exam);
  color: #fff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: transform 160ms var(--ease-out);
}
.backup-go:active,
.who-out:active,
.nav-item:active {
  transform: scale(0.97);
}
.admin-who {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
  padding: 4px 4px 4px 16px;
  border-radius: 999px;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.who-out {
  min-height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: var(--clear);
  color: var(--ink);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: transform 160ms var(--ease-out);
}
.admin-grid {
  display: grid;
  gap: 16px;
  align-items: start;
}
.admin-main {
  display: grid;
  gap: 14px;
  min-width: 0;
}
.admin-nav {
  display: none;
}
.admin-tabs {
  overflow-x: auto;
  max-width: 100%;
  justify-self: start;
  scrollbar-width: none;
}
@media (min-width: 900px) {
  .admin-grid {
    grid-template-columns: 220px minmax(0, 1fr);
  }
  .admin-nav {
    position: sticky;
    top: 24px;
    display: grid;
    gap: 2px;
    padding: 14px 10px;
  }
  .admin-tabs {
    display: none;
  }
}
.nav-group {
  margin: 12px 12px 4px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink-3);
}
.nav-group:first-child {
  margin-top: 0;
}
.nav-item {
  min-height: 40px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-2);
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease, transform 160ms var(--ease-out);
}
.nav-item[aria-current='page'] {
  background: var(--brand-soft);
  color: var(--brand);
}
@media (hover: hover) and (pointer: fine) {
  .nav-item:not([aria-current='page']):hover {
    background: var(--surface-2);
    color: var(--ink);
  }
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
