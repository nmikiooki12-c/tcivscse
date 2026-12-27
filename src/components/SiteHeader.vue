<script setup>
// 網站上方的導覽列。
//   左邊：logo；最右邊：頭像（點了打開選單：我的帳號、後台、資訊科的其他頁面，取代以前的「更多」）
//   中間（電腦）：文字連結；觸控手機的分頁在底部導覽列
//   右邊：解題系統（OJ，外部網站）＋ 通知鈴（黑底／白底切換在「我的帳號 → 設定 → 外觀」）
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import LogoMark from '@/components/LogoMark.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import AccountMenu from '@/components/AccountMenu.vue'
import NotifPanel from '@/components/NotifPanel.vue'
import { useNotifications } from '@/stores/notifications'
import { OJ_URL } from '@/constants/platforms'
import { openSearch } from '@/composables/useSearch'
import { xmasOn } from '@/constants/xmas'
import XmasHat from '@/components/xmas/XmasHat.vue'
import { nyOn } from '@/constants/newyear'
import NewYearSun from '@/components/newyear/NewYearSun.vue'
import XmasHolly from '@/components/xmas/XmasHolly.vue'

const route = useRoute()
const { state: authState, isSignedIn, isOfficer } = useAuth()
const menuOpen = ref(false)
const notifOpen = ref(false)
const { items: notifItems, unreadCount, isUnread } = useNotifications()
// 未讀變多（有新通知進來）時鈴鐺搖一下
const ringing = ref(false)
watch(unreadCount, (n, old) => {
  if (n > (old ?? 0) && old !== undefined) {
    ringing.value = false
    requestAnimationFrame(() => (ringing.value = true))
    setTimeout(() => (ringing.value = false), 1000)
    showToast()
  }
})

// 新通知進來時上方滑下一張小卡（設計稿：新公告・剛剛＋查看），幾秒後自己收起
const toast = ref(null)
let toastTimer = 0
function showToast() {
  const newest = notifItems.value.filter(isUnread).sort((a, b) => b.at - a.at)[0]
  if (!newest || notifOpen.value) return
  toast.value = newest
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = null), 5000)
}
function openToast() {
  toast.value = null
  notifOpen.value = true
}
onBeforeUnmount(() => clearTimeout(toastTimer))

const links = computed(() => [
  { to: '/', label: '首頁' },
  { to: '/calendar', label: '行事曆' },
  { to: '/news', label: '公告' },
  { to: '/council', label: '科學會' },
  { to: '/sig', label: '共學社群' },
  ...(isOfficer.value ? [{ to: '/admin', label: '後台' }] : [])
])

function isActive(to) {
  return to === '/' ? route.path === '/' : route.path.startsWith(to)
}

// 一開始和頁面同底色、沒有線；往下捲之後才在下面加一條細線，讓它和內容分開
const scrolled = ref(false)
const onScroll = () => (scrolled.value = window.scrollY > 24)
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <header class="site-header" :class="{ 'is-scrolled': scrolled, 'is-home': route.path === '/' }">
    <div class="inner">
      <span class="brand-wrap">
        <RouterLink to="/" class="brand" aria-label="台中高工資訊科 首頁">
          <span class="mark"><LogoMark :size="34" /></span>
        </RouterLink>
        <XmasHat v-if="xmasOn" class="hat" />
        <NewYearSun v-if="nyOn" />
      </span>

      <nav class="links desktop-only" aria-label="主要導覽">
        <RouterLink
          v-for="(l, i) in links"
          :key="l.to"
          :to="l.to"
          class="link"
          :style="{ '--i': i }"
          :aria-current="isActive(l.to) ? 'page' : undefined"
        >
          <span class="roll"><span>{{ l.label }}</span></span>
        </RouterLink>
      </nav>

      <!-- 搜尋（電腦版；1100px 以上在側邊欄） -->
      <button type="button" class="bell-btn search-btn desktop-only" aria-label="搜尋" aria-keyshortcuts="/" @click="openSearch()">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 11a7 7 0 1 1-14 0a7 7 0 1 1 14 0M20 20l-4-4" /></svg>
      </button>

      <!-- 解題系統（另一組做的外部網站，跟科網同一個帳號），從哪一頁都能直接去 -->
      <a :href="OJ_URL" target="_blank" rel="noopener" class="oj">
        <span class="oj-full">解題系統</span><span class="oj-short">OJ</span>
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" /></svg>
      </a>

      <!-- 通知：科學會發的通知和新公告（以前這裡是黑底／白底切換，2026-12 移到「我的帳號 → 設定 → 外觀」） -->
      <button
        type="button"
        class="bell-btn"
        :class="{ 'is-ringing': ringing }"
        :aria-label="unreadCount ? `通知，${unreadCount} 則還沒讀` : '通知'"
        :aria-expanded="notifOpen"
        @click="notifOpen = true"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path class="bell-body" d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
          <path class="bell-clapper" d="M10 20.5a2 2 0 0 0 4 0" />
        </svg>
        <XmasHolly v-if="xmasOn" class="holly" :size="13" />
        <Transition name="badge">
          <span v-if="unreadCount" :key="unreadCount > 9 ? '9+' : unreadCount" class="bell-count num">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
        </Transition>
      </button>

      <!-- 右上角頭像：打開選單（我的帳號、後台、資訊科的其他頁面） -->
      <button
        type="button"
        class="avatar-btn"
        :aria-expanded="menuOpen"
        :aria-label="isSignedIn ? `${authState.user.displayName}：打開選單` : '打開選單（登入、資訊科的其他頁面）'"
        @click="menuOpen = true"
      >
        <UserAvatar
          :photo="authState.photo"
          :google-photo="authState.user?.googlePhoto"
          :name="authState.user?.displayName"
          :size="34"
        />
      </button>
    </div>
  </header>
  <AccountMenu :open="menuOpen" @close="menuOpen = false" />
  <NotifPanel :open="notifOpen" @close="notifOpen = false" />
  <Teleport to="body">
    <Transition name="ntoast">
      <div v-if="toast" class="ntoast glass" role="status">
        <span class="ntoast-ico" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" /></svg>
        </span>
        <span class="ntoast-text">
          <span class="ntoast-kicker">新通知・剛剛</span>
          <b class="ntoast-title">{{ toast.title }}</b>
        </span>
        <button type="button" class="ntoast-go" @click="openToast">查看</button>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
/* 1100px 以上的電腦版改用左邊的側邊欄（SideNav.vue） */
@media (min-width: 1100px) {
  :root:not(.m-app) .site-header {
    display: none;
  }
}
.search-btn + .oj {
  margin-left: -20px;
}
.site-header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 20;
  padding-top: env(safe-area-inset-top);
  color: var(--ink);
  background: var(--bg);
  view-transition-name: site-header; /* 換頁時不跟著頁面淡出，穩穩待在上面 */
  transition: box-shadow var(--dur-2) var(--ease-out);
}
.site-header.is-scrolled {
  box-shadow: 0 1px 0 var(--line-strong);
}

.inner {
  display: flex;
  align-items: center;
  gap: 32px;
  height: var(--topnav-h);
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 0 var(--gutter);
  animation: nav-in var(--dur-3) var(--ease-out) backwards;
}
.is-loading .inner,
.is-loading .link {
  animation-play-state: paused;
}
@keyframes nav-in {
  from {
    opacity: 0;
    transform: translateY(-12px);
  }
}

.brand-wrap {
  position: relative;
  display: flex;
  margin-right: auto;
}
.brand {
  display: flex;
  align-items: center;
}
/* 元旦版：logo 後面的太陽／月亮 */
.ny-sun {
  right: 0;
  top: 0;
  width: 21px;
  height: 21px;
}
/* 聖誕版（12/23–12/25）：logo 戴聖誕帽、鈴鐺掛冬青 */
.hat {
  left: 6px;
  top: -2px;
  --hat-t: rotate(-10deg);
  transform: var(--hat-t);
}
.holly {
  right: 6px;
  top: 6px;
}
/* logo：去背，直接放圖形。淺色模式純黑，深色模式反白（不然會看不見） */
.mark {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  color: var(--logo-ink);
  transition: transform var(--dur-2) var(--ease-spring);
}
@media (hover: hover) {
  .brand:hover .mark {
    transform: rotate(-10deg) scale(1.1);
  }
}
.brand:active .mark {
  transform: scale(0.88);
}

/* 太陽 ↔ 月亮：太陽的光芒轉一圈收起來，圓心變大，被另一個圓「咬」掉一口變成月亮 */
/* 頭像按鈕：點了打開選單 */
.avatar-btn {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  margin-right: -3px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  transition: transform var(--dur-2) var(--ease-spring);
}
.avatar-btn:active {
  transform: scale(0.9);
}
.avatar-btn:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 1px;
}
.bell-btn + .avatar-btn {
  margin-left: -14px;
}

/* 解題系統：小的外框按鈕，跟主題按鈕排在一起；窄手機只寫「OJ」 */
.oj {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  padding: 5px 12px 5px 14px;
  border-radius: 999px;
  background: var(--clear);
  box-shadow: var(--clear-edge);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  transition: transform 0.32s var(--ease-glass);
}
.oj:active {
  transform: scale(0.96);
  transition-duration: 0.12s;
}
.oj svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.oj-short {
  display: none;
}
@media (max-width: 374.98px) {
  .oj-full {
    display: none;
  }
  .oj-short {
    display: inline;
  }
}
/* 跟右邊的通知鈴靠近一點（.inner 的 gap 是給文字連結的） */
.oj + .bell-btn {
  margin-left: -16px;
}
.bell-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink);
  transition: background var(--dur-1);
}
.bell-btn:hover {
  background: var(--surface-2);
}
.bell-btn:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 1px;
}
.bell-btn svg {
  overflow: visible;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  transform-origin: 12px 3px;
  transition: transform var(--dur-2) var(--ease-spring);
}
.bell-btn:active svg {
  transform: scale(0.85);
}
@media (hover: hover) {
  .bell-btn:hover svg {
    transform: rotate(-12deg);
  }
}
/* 有新通知：搖兩下 */
.bell-btn.is-ringing svg {
  animation: ring 0.9s var(--ease-out);
}
@keyframes ring {
  0%, 100% { transform: rotate(0); }
  15% { transform: rotate(16deg); }
  30% { transform: rotate(-14deg); }
  45% { transform: rotate(10deg); }
  60% { transform: rotate(-6deg); }
  75% { transform: rotate(3deg); }
}
/* 還沒讀幾則：黑底白字（黑底模式反過來）的小數字，不用紅點 */
.bell-count {
  position: absolute;
  top: 3px;
  right: 1px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  box-shadow: 0 0 0 2px var(--bg);
  background: var(--ink);
  color: var(--bg);
  font-family: var(--font-mono);
  font-size: 0.625rem;
  font-weight: 700;
  line-height: 17px;
  text-align: center;
}
.badge-enter-active {
  transition: transform var(--dur-2) var(--ease-spring), opacity var(--dur-1);
}
.badge-leave-active {
  transition: transform var(--dur-1) var(--ease-out), opacity var(--dur-1);
}
.badge-enter-from,
.badge-leave-to {
  opacity: 0;
  transform: scale(0.4);
}
.badge-leave-active {
  position: absolute;
}

.links {
  display: flex;
  gap: 32px;
  /* 視窗拉窄（但不是觸控手機，沒有底部導覽列）時不要把字擠成一個字一行：放不下就左右滑 */
  flex: 0 1 auto;
  min-width: 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.links::-webkit-scrollbar {
  display: none;
}
/* 電腦視窗不夠寬時：連結排緊一點，才放得下解題系統和主題按鈕 */
@media (max-width: 1099.98px) {
  .links {
    gap: 22px;
  }
}
/* 電腦把視窗拉窄時：連結排緊一點，太窄就收掉網站名稱 */
@media (max-width: 899.98px) {
  .inner {
    gap: 20px;
  }
  .links {
    gap: 18px;
    -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 24px), transparent);
    mask-image: linear-gradient(90deg, #000 calc(100% - 24px), transparent);
    padding-right: 18px;
  }
}
/* 再窄（電腦把視窗拉得很窄）：導覽列收進右上角的選單，不要只露出半個字 */
@media (max-width: 639.98px) {
  html:not(.m-app) .links {
    display: none;
  }
}
@media (max-width: 899.98px) and (hover: hover) {
  .oj-full {
    display: none;
  }
  .oj-short {
    display: inline;
  }
}
/* 文字連結：底線從左邊長出來 */
.link {
  position: relative;
  flex: none;
  white-space: nowrap;
  animation: rise var(--dur-3) var(--ease-out) backwards;
  animation-delay: calc(0.1s + var(--i) * 0.05s);
  padding: 6px 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--ink-2);
  transition: color var(--dur-1);
}
.link::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: right;
  transition: transform var(--dur-2) var(--ease-out);
}
.link:hover,
.link[aria-current='page'] {
  color: var(--ink);
}
.link:hover::after,
.link[aria-current='page']::after {
  transform: scaleX(1);
  transform-origin: left;
}
.link[aria-current='page']::after {
  background: var(--brand);
}


/* ---------- 新通知小卡 ---------- */
.ntoast {
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + 12px);
  left: 50%;
  z-index: 120;
  display: flex;
  align-items: center;
  gap: 12px;
  width: min(420px, calc(100vw - 24px));
  padding: 10px 10px 10px 12px;
  border-radius: 22px;
  background: var(--glass-bg-strong);
  transform: translateX(-50%);
}
.ntoast-ico {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--brand-soft);
  color: var(--brand);
}
.ntoast-ico svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ntoast-text {
  display: grid;
  flex: 1;
  min-width: 0;
}
.ntoast-kicker {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.ntoast-title {
  overflow: hidden;
  font-size: 0.9375rem;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ntoast-go {
  flex: none;
  min-height: 36px;
  padding: 0 16px;
  border: 0;
  border-radius: 18px;
  background: var(--brand-fill);
  color: var(--on-brand);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 160ms var(--ease-out);
}
.ntoast-go:active {
  transform: scale(0.97);
}
.ntoast-enter-active {
  transition: transform 420ms cubic-bezier(0.34, 1.3, 0.5, 1), opacity 220ms ease;
}
.ntoast-leave-active {
  transition: transform 260ms var(--ease-drawer), opacity 180ms ease;
}
.ntoast-enter-from,
.ntoast-leave-to {
  opacity: 0;
  transform: translate(-50%, -24px) scale(0.96);
}
@media (prefers-reduced-motion: reduce) {
  .ntoast-enter-from,
  .ntoast-leave-to {
    transform: translateX(-50%);
  }
}
</style>
