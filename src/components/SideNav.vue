<script setup>
// 電腦版（1100px 以上）的左側導覽列，取代上方導覽列（SiteHeader 在這個寬度會藏起來）。
//   上：logo（只有圖形）＋旁邊的搜尋框（按 / 或 ⌘K 也能開）
//   中：主要頁面（icon 跟手機底部導覽列同一套 NavIcon）；「資訊科」一組放以前藏在頭像選單裡的頁面
//   下：解題系統、通知、收起、自己的帳號
// 側邊欄固定在左邊不跟著頁面捲；可以收起成只剩 icon 的窄條（記在 localStorage）。
// 通知和頭像選單從側邊欄旁邊滑出來（AppSheet／AccountMenu 的 side），不再從畫面另一邊跳出。
// 比 1100px 窄就回到上方導覽列，手機版是底部導覽列（BottomNav），都不受影響。
import { computed, ref, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { useNotifications } from '@/stores/notifications'
import { OJ_URL } from '@/constants/platforms'
import { classOfUser } from '@/utils/studentClass'
import LogoMark from '@/components/LogoMark.vue'
import AppIcon from '@/components/AppIcon.vue'
import NavIcon from '@/components/NavIcon.vue'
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
  { to: '/news', label: '公告', icon: 'news' },
  { to: '/council', label: '科學會', icon: 'council' },
  { to: '/sig', label: '共學社群', icon: 'sig' },
  ...(isOfficer.value ? [{ to: '/admin', label: '後台', icon: 'admin' }] : [])
])
const dept = [
  { to: '/awards', label: '競賽成績', icon: 'trophy' },
  { to: '/fees', label: '科費收支', icon: 'coins' },
  { to: '/more', label: '關於資訊科', icon: 'book' },
  { to: '/message', label: '想對科學會說的話', icon: 'message' }
]
const isActive = (to) => (to === '/' ? route.path === '/' : route.path.startsWith(to))

const sub = computed(() => {
  if (!isSignedIn.value) return '登入看自己的課表'
  if (teacherName.value) return `${teacherName.value}老師`
  const c = isStaff.value ? null : classOfUser(authState.user.email, authState.classCode)
  return c ? c.name : '帳號和設定'
})
// 收起成窄條：html 加 side-mini，base.css 把 --side-w 換成窄的寬度
const KEY = 'cse-side-mini'
const mini = ref(typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1')
watchEffect(() => {
  document.documentElement.classList.toggle('side-mini', mini.value)
  try {
    localStorage.setItem(KEY, mini.value ? '1' : '0')
  } catch {
    /* 無痕模式存不了也沒關係 */
  }
})
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
</script>

<template>
  <aside class="side-nav" :class="{ 'is-mini': mini }" aria-label="側邊導覽">
    <div class="top">
      <RouterLink to="/" class="brand" aria-label="台中高工資訊科 首頁"><LogoMark :size="26" /></RouterLink>
      <button type="button" class="search" aria-keyshortcuts="/" :aria-label="mini ? '搜尋' : undefined" @click="openSearch()">
        <AppIcon name="search" :size="16" />
        <span class="label search-text">搜尋</span>
        <kbd class="label">{{ isMac ? '⌘K' : '/' }}</kbd>
      </button>
    </div>

    <div class="scroll">
      <nav class="group" aria-label="主要導覽">
        <RouterLink
          v-for="l in main"
          :key="l.to"
          :to="l.to"
          class="item"
          :title="mini ? l.label : undefined"
          :aria-current="isActive(l.to) ? 'page' : undefined"
        >
          <NavIcon :name="l.icon" :size="20" /><span class="label">{{ l.label }}</span>
        </RouterLink>
      </nav>

      <nav class="group" aria-labelledby="side-dept">
        <p id="side-dept" class="group-title"><span class="label">資訊科</span></p>
        <RouterLink
          v-for="l in dept"
          :key="l.to"
          :to="l.to"
          class="item item--sub"
          :title="mini ? l.label : undefined"
          :aria-current="isActive(l.to) ? 'page' : undefined"
        >
          <AppIcon :name="l.icon" :size="18" /><span class="label">{{ l.label }}</span>
        </RouterLink>
      </nav>
    </div>

    <div class="foot">
      <a :href="OJ_URL" target="_blank" rel="noopener" class="item" :title="mini ? '解題系統' : undefined">
        <NavIcon name="oj" :size="20" /><span class="label">解題系統</span><AppIcon name="external" :size="14" class="label trail" />
      </a>
      <button type="button" class="item" :class="{ 'is-on': notifOpen }" :title="mini ? '通知' : undefined" :aria-expanded="notifOpen" @click="notifOpen = !notifOpen">
        <NavIcon name="bell" :size="20" /><span class="label">通知</span>
        <span v-if="unreadCount" class="count num" :aria-label="`${unreadCount} 則還沒讀`">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
      </button>
      <button type="button" class="me" :aria-expanded="menuOpen" :title="mini ? '帳號和設定' : undefined" @click="menuOpen = !menuOpen">
        <UserAvatar
          :photo="authState.photo"
          :google-photo="authState.user?.googlePhoto"
          :name="authState.user?.displayName"
          :size="30"
        />
        <span class="label me-text">
          <span class="me-name">{{ isSignedIn ? authState.user.displayName : '登入' }}</span>
          <span class="me-sub">{{ sub }}</span>
        </span>
      </button>
      <button type="button" class="fold" :aria-label="mini ? '展開側邊欄' : '收起側邊欄'" :title="mini ? '展開側邊欄' : '收起側邊欄'" @click="mini = !mini">
        <AppIcon :name="mini ? 'chevron-right' : 'chevron-left'" :size="16" />
      </button>
    </div>
  </aside>
  <AccountMenu :open="menuOpen" side @close="menuOpen = false" />
  <NotifPanel :open="notifOpen" side @close="notifOpen = false" />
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
    width: var(--side-w);
    box-sizing: border-box;
    padding: 14px 10px 12px;
    overflow: hidden;
    border-right: 1px solid var(--line);
    background: var(--bg);
    view-transition-name: side-nav;
  }
  /* 管理員模式那條在最上面時，側邊欄從那條下面開始（以前被蓋住 logo） */
  :root.has-beta-bar:not(.m-app) .side-nav {
    top: var(--beta-h);
  }
}

/* 上：logo＋搜尋框同一排；收起時排成一直排 */
.top {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 14px;
}
.is-mini .top {
  flex-direction: column;
  gap: 10px;
}
.brand {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  color: var(--logo-ink, var(--ink));
}
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 8px 0 11px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--bg);
  color: var(--ink-3);
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
}
.is-mini .search {
  flex: none;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
}
.search-text {
  flex: 1;
  text-align: left;
}
kbd {
  padding: 0 5px;
  border-radius: 5px;
  background: var(--surface-2);
  color: var(--ink-3);
  font-family: var(--font-sans);
  font-size: 0.6875rem;
  line-height: 18px;
}

/* 中間：頁面不多，正常高度一定放得下；很矮的視窗才在這一段自己捲，上下兩段不動 */
.scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.group {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.group-title {
  margin: 0 0 4px;
  padding: 0 12px;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}
.is-mini .group-title {
  height: 1px;
  margin: 0 12px 8px;
  padding: 0;
  background: var(--line);
}

.item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 38px;
  padding: 0 11px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--ink-2);
  font: inherit;
  font-size: 0.875rem;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.item--sub {
  min-height: 34px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.item--sub :deep(.app-icon) {
  margin: 0 1px;
}
/* 目前這頁：淡底＋icon 變實心＋左邊一條紫色短線（跟手機底部導覽列的紫線同一個意思） */
.item[aria-current='page'] {
  background: var(--surface-2);
  color: var(--ink);
  font-weight: 600;
}
.item[aria-current='page']::before {
  content: '';
  position: absolute;
  left: -10px;
  top: 50%;
  width: 3px;
  height: 18px;
  margin-top: -9px;
  border-radius: 0 3px 3px 0;
  background: var(--brand);
}
.item,
.me,
.search,
.brand,
.fold {
  transition: background var(--dur-1), color var(--dur-1), transform 0.16s var(--ease-out);
}
.item:active,
.me:active,
.search:active,
.brand:active,
.fold:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  .item:not([aria-current='page']):hover,
  .me:hover,
  .brand:hover,
  .fold:hover {
    background: var(--surface-2);
    color: var(--ink);
  }
  .search:hover {
    color: var(--ink-2);
    border-color: var(--line-strong);
  }
}
.item:focus-visible,
.me:focus-visible,
.search:focus-visible,
.brand:focus-visible,
.fold:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 1px;
}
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
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--brand);
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
}
.is-mini .count {
  position: absolute;
  top: 4px;
  right: 6px;
  min-width: 16px;
  padding: 0 4px;
  font-size: 0.625rem;
  line-height: 16px;
}

.foot {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
.me {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  margin-top: 4px;
  padding: 0 6px;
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
  font-size: 0.8125rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.me-sub {
  font-size: 0.6875rem;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fold {
  display: grid;
  place-items: center;
  align-self: flex-end;
  width: 32px;
  height: 28px;
  margin-top: 4px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-3);
  cursor: pointer;
}

/* 收起：只剩 icon，置中；文字藏起來（螢幕閱讀器靠 title／aria-label） */
.is-mini .label {
  display: none;
}
.is-mini :is(.item, .me) {
  justify-content: center;
  padding: 0;
}
.is-mini .fold {
  align-self: center;
}
</style>
