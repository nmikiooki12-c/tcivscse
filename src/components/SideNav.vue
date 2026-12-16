<script setup>
// 電腦版（1100px 以上）的左側導覽列，取代上方導覽列（SiteHeader 在這個寬度會藏起來）。
//   上：logo、搜尋（按 / 或 ⌘K 也能開）
//   中：主要頁面；「資訊科」一組放以前藏在頭像選單裡的頁面，一眼看得到
//   下：解題系統、通知、自己的帳號（點了打開原本的頭像選單）
// 比 1100px 窄就回到上方導覽列，手機版是底部導覽列（BottomNav），都不受影響。
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { useNotifications } from '@/stores/notifications'
import { OJ_URL } from '@/constants/platforms'
import { classOfUser } from '@/utils/studentClass'
import LogoMark from '@/components/LogoMark.vue'
import AppIcon from '@/components/AppIcon.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import AccountMenu from '@/components/AccountMenu.vue'
import NotifPanel from '@/components/NotifPanel.vue'
import { openSearch } from '@/composables/useSearch'

const route = useRoute()
const { state: authState, isSignedIn, isOfficer, isStaff, teacherName } = useAuth()
const { unreadCount } = useNotifications()
const menuOpen = ref(false)
const notifOpen = ref(false)

const main = computed(() => [
  { to: '/', label: '首頁', icon: 'home' },
  { to: '/calendar', label: '行事曆', icon: 'calendar' },
  { to: '/news', label: '公告', icon: 'megaphone' },
  { to: '/council', label: '科學會', icon: 'users' },
  { to: '/sig', label: '共學社群', icon: 'code' },
  ...(isOfficer.value ? [{ to: '/admin', label: '後台', icon: 'settings' }] : [])
])
const dept = [
  { to: '/awards', label: '競賽成績' },
  { to: '/fees', label: '科費收支' },
  { to: '/more', label: '關於資訊科' },
  { to: '/message', label: '想對科學會說的話' }
]
const isActive = (to) => (to === '/' ? route.path === '/' : route.path.startsWith(to))

const sub = computed(() => {
  if (!isSignedIn.value) return '登入看自己的課表'
  if (teacherName.value) return `${teacherName.value}老師`
  const c = isStaff.value ? null : classOfUser(authState.user.email, authState.classCode)
  return c ? c.name : '帳號和設定'
})
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
</script>

<template>
  <aside class="side-nav" aria-label="側邊導覽">
    <RouterLink to="/" class="brand" aria-label="台中高工資訊科 首頁">
      <LogoMark :size="28" />
      <span class="brand-name">台中高工資訊科</span>
    </RouterLink>

    <button type="button" class="search" aria-keyshortcuts="/" @click="openSearch()">
      <AppIcon name="search" :size="16" />
      <span class="search-text">搜尋</span>
      <kbd>{{ isMac ? '⌘K' : '/' }}</kbd>
    </button>

    <nav class="group" aria-label="主要導覽">
      <RouterLink
        v-for="l in main"
        :key="l.to"
        :to="l.to"
        class="item"
        :aria-current="isActive(l.to) ? 'page' : undefined"
      >
        <AppIcon :name="l.icon" :size="18" />{{ l.label }}
      </RouterLink>
    </nav>

    <nav class="group" aria-labelledby="side-dept">
      <p id="side-dept" class="group-title">資訊科</p>
      <RouterLink
        v-for="l in dept"
        :key="l.to"
        :to="l.to"
        class="item item--sub"
        :aria-current="isActive(l.to) ? 'page' : undefined"
      >
        {{ l.label }}
      </RouterLink>
    </nav>

    <div class="foot">
      <a :href="OJ_URL" target="_blank" rel="noopener" class="item">
        <AppIcon name="code" :size="18" />解題系統<AppIcon name="external" :size="14" class="trail" />
      </a>
      <button type="button" class="item" :aria-expanded="notifOpen" @click="notifOpen = true">
        <AppIcon name="bell" :size="18" />通知
        <span v-if="unreadCount" class="count num" :aria-label="`${unreadCount} 則還沒讀`">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
      </button>
      <button type="button" class="me" :aria-expanded="menuOpen" @click="menuOpen = true">
        <UserAvatar
          :photo="authState.photo"
          :google-photo="authState.user?.googlePhoto"
          :name="authState.user?.displayName"
          :size="32"
        />
        <span class="me-text">
          <span class="me-name">{{ isSignedIn ? authState.user.displayName : '登入' }}</span>
          <span class="me-sub">{{ sub }}</span>
        </span>
      </button>
    </div>
  </aside>
  <AccountMenu :open="menuOpen" @close="menuOpen = false" />
  <NotifPanel :open="notifOpen" @close="notifOpen = false" />
</template>

<style scoped>
.side-nav {
  display: none;
}
@media (min-width: 1100px) {
  :root:not(.m-app) .side-nav {
    position: fixed;
    inset: 0 auto 0 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 20px;
    width: var(--side-w);
    box-sizing: border-box;
    padding: 20px 12px 16px;
    overflow-y: auto;
    border-right: 1px solid var(--line);
    background: var(--bg);
    view-transition-name: side-nav;
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px;
  color: var(--logo-ink, var(--ink));
}
.brand-name {
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}

.search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 10px 0 12px;
  border: 0;
  border-radius: 10px;
  background: var(--surface-2);
  color: var(--ink-3);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
  transition: color var(--dur-1);
}
.search-text {
  flex: 1;
  text-align: left;
}
kbd {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--bg);
  color: var(--ink-2);
  font-family: var(--font-sans);
  font-size: 0.75rem;
}

.group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.group-title {
  margin: 0 0 4px;
  padding: 0 12px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ink-3);
}
.item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ink-2);
  font: inherit;
  font-size: 0.9375rem;
  text-align: left;
  cursor: pointer;
  transition: background var(--dur-1), color var(--dur-1);
}
.item--sub {
  min-height: 36px;
  font-size: 0.875rem;
}
.item[aria-current='page'] {
  background: var(--ink);
  color: var(--bg);
  font-weight: 600;
}
.item:active,
.me:active,
.search:active {
  transform: scale(0.98);
}
.item,
.me,
.search {
  transition: background var(--dur-1), color var(--dur-1), transform 0.16s var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .item:not([aria-current='page']):hover,
  .me:hover {
    background: var(--surface-2);
    color: var(--ink);
  }
  .search:hover {
    color: var(--ink-2);
  }
}
.item:focus-visible,
.me:focus-visible,
.search:focus-visible,
.brand:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 1px;
}
/* 側邊欄每天看很多次，icon 不要每次滑過都重畫 */
.side-nav :deep(.app-icon path) {
  animation: none !important;
  stroke-dashoffset: 0 !important;
}
.trail {
  margin-left: auto;
  color: var(--ink-3);
}
.count {
  margin-left: auto;
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--brand);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 20px;
  text-align: center;
}

.foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.me {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  margin-top: 4px;
  padding: 0 8px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.me-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}
.me-name {
  font-size: 0.875rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.me-sub {
  font-size: 0.75rem;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
