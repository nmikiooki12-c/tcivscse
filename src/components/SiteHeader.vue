<script setup>
// 網站上方的導覽列。
//   左邊：logo；最右邊：頭像（點了打開選單：我的帳號、後台、資訊科的其他頁面，取代以前的「更多」）
//   中間（電腦）：文字連結；觸控手機的分頁在底部導覽列
//   右邊：解題系統（OJ，外部網站）＋ 黑底／白底切換
// 手機 App 模式（<html class="is-app">）：變成矮一點的 App 列
//   左邊：分頁（首頁、行事曆…）放 logo；其他頁面（公告內文、科學會成員、選單裡的頁面）放「返回」
//   中間：往下捲過大標題之後，頁名縮小放在這裡（像手機 App 的大標題收起來）
//   右邊：解題系統只剩 icon、頭像；黑底／白底切換搬到頭像選單裡
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useAuth } from '@/stores/auth'
import LogoMark from '@/components/LogoMark.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import AccountMenu from '@/components/AccountMenu.vue'
import { useTheme } from '@/stores/theme'
import { OJ_URL } from '@/constants/platforms'

const route = useRoute()
const router = useRouter()
const { state: authState, isSignedIn, isOfficer } = useAuth()
const { theme, toggleTheme } = useTheme()
const menuOpen = ref(false)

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

// App 模式：底部分頁列上的五頁不用「返回」，其他頁面都有
const TAB_PATHS = ['/', '/calendar', '/news', '/council', '/sig']
const PARENT = { 'news-detail': '/news', officer: '/council' }
const isTab = computed(() => TAB_PATHS.includes(route.path))
const backLabel = computed(() => (PARENT[route.name] === '/news' ? '公告' : PARENT[route.name] === '/council' ? '科學會' : '返回'))
function back() {
  // 從網站裡點進來的就回上一頁；直接打開連結進來的就回到所屬的分頁（沒有的話回首頁）
  if (window.history.state?.back) router.back()
  else router.push(PARENT[route.name] || '/')
}
// 頁名：捲過大標題才出現在中間（首頁不放，首頁的報頭就是日期）
const barTitle = computed(() => (route.name === 'home' ? '' : route.meta.title || ''))

// 一開始和頁面同底色、沒有線；往下捲之後才在下面加一條細線，讓它和內容分開
const scrolled = ref(false)
const collapsed = ref(false)
const onScroll = () => {
  scrolled.value = window.scrollY > 24
  collapsed.value = window.scrollY > 72
}
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <header class="site-header" :class="{ 'is-scrolled': scrolled, 'is-collapsed': collapsed, 'is-sub': !isTab }">
    <div class="inner">
      <!-- App 模式、不是分頁的頁面：返回 -->
      <button v-if="!isTab" type="button" class="app-back" :aria-label="`返回${backLabel === '返回' ? '' : backLabel}`" @click="back">
        <AppIcon name="chevron-left" :size="24" />
        <span class="app-back-label">{{ backLabel }}</span>
      </button>
      <RouterLink to="/" class="brand" aria-label="台中高工資訊科 首頁" data-cursor="首頁">
        <span class="mark"><LogoMark :size="34" /></span>
      </RouterLink>
      <p v-if="barTitle" class="app-title" aria-hidden="true">{{ barTitle }}</p>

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

      <!-- 解題系統（另一組做的外部網站，跟科網同一個帳號），從哪一頁都能直接去 -->
      <a :href="OJ_URL" target="_blank" rel="noopener" class="oj" data-cursor="開啟解題系統 ↗">
        <AppIcon name="oj" :size="20" class="oj-ico" />
        <span class="oj-full">解題系統</span><span class="oj-short">OJ</span>
        <AppIcon name="external" :size="13" class="oj-go" />
      </a>

      <!-- 黑底／白底切換：太陽 ↔ 月亮。白底時是太陽（按了變黑底），黑底時是月亮 -->
      <button
        class="theme-btn"
        :class="{ 'is-dark': theme === 'dark' }"
        type="button"
        :aria-label="theme === 'dark' ? '切換成白底' : '切換成黑底'"
        :aria-pressed="theme === 'dark'"
        :data-cursor="theme === 'dark' ? '白底' : '黑底'"
        @click="toggleTheme"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <mask id="theme-moon">
            <rect width="24" height="24" fill="#fff" />
            <circle class="bite" cx="24" cy="4" r="7" fill="#000" />
          </mask>
          <circle class="core" cx="12" cy="12" r="5" mask="url(#theme-moon)" />
          <g class="rays">
            <path d="M12 1.5v2.2M12 20.3v2.2M1.5 12h2.2M20.3 12h2.2M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5" />
          </g>
        </svg>
      </button>

      <!-- 右上角頭像：打開選單（我的帳號、後台、資訊科的其他頁面） -->
      <button
        type="button"
        class="avatar-btn"
        :aria-expanded="menuOpen"
        :aria-label="isSignedIn ? `${authState.user.displayName}：打開選單` : '打開選單（登入、資訊科的其他頁面）'"
        :data-cursor="isSignedIn ? '我的帳號' : '選單'"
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
</template>

<style scoped>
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

.brand {
  display: flex;
  align-items: center;
  margin-right: auto;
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
.theme-btn + .avatar-btn {
  margin-left: -14px;
}

/* 解題系統：小的外框按鈕，跟主題按鈕排在一起；窄手機只寫「OJ」 */
.oj {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  padding: 5px 12px 5px 14px;
  border-radius: var(--radius-ctl);
  box-shadow: inset 0 0 0 1px var(--line-strong);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  transition: box-shadow var(--dur-1);
}
.oj:hover {
  box-shadow: inset 0 0 0 1px var(--ink);
}
.oj-ico {
  display: none;
}
.oj-go {
  stroke-width: 2.2;
  transition: transform var(--dur-1) var(--ease-out);
}
@media (hover: hover) {
  .oj:hover .oj-go {
    transform: translate(2px, -2px);
  }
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
/* 跟右邊的主題按鈕靠近一點（.inner 的 gap 是給文字連結的） */
.oj + .theme-btn {
  margin-left: -16px;
}
.theme-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-ctl);
  background: transparent;
  color: var(--ink);
  transition: background var(--dur-1);
}
.theme-btn:hover {
  background: var(--surface-2);
}
.theme-btn:active svg {
  transform: scale(0.85);
}
.theme-btn svg {
  overflow: visible;
  transition: transform var(--dur-2) var(--ease-spring);
}
.theme-btn .core {
  fill: currentColor;
  transform-origin: center;
  transform-box: fill-box;
  transition: transform var(--dur-2) var(--ease-spring);
}
.theme-btn .bite {
  transition: transform var(--dur-2) var(--ease-out);
}
.theme-btn .rays {
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  fill: none;
  transform-origin: 12px 12px;
  transition: transform var(--dur-2) var(--ease-spring), opacity var(--dur-1);
}
.theme-btn.is-dark .core {
  transform: scale(1.75);
}
.theme-btn.is-dark .bite {
  transform: translate(-7px, 4px);
}
.theme-btn.is-dark .rays {
  opacity: 0;
  transform: rotate(90deg) scale(0.4);
}
@media (hover: hover) {
  .theme-btn:hover .rays {
    transform: rotate(45deg);
  }
  .theme-btn.is-dark:hover svg {
    transform: rotate(-20deg);
  }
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

/* ---------- 手機 App 模式 ---------- */
.app-back,
.app-title {
  display: none;
}
html.is-app .inner {
  gap: 4px;
  animation: none;
}
html.is-app .brand {
  margin-right: 0;
}
/* 不是分頁的頁面：左邊是「返回」，logo 收起來 */
html.is-app .is-sub .brand {
  display: none;
}
html.is-app .app-back {
  display: inline-flex;
  align-items: center;
  gap: 0;
  height: 40px;
  margin-left: -10px;
  padding: 0 10px 0 2px;
  border: 0;
  border-radius: var(--radius-ctl);
  background: transparent;
  color: var(--ink);
  font-size: 0.9375rem;
  font-weight: 600;
  -webkit-tap-highlight-color: transparent;
  animation: back-in var(--dur-2) var(--ease-out) backwards;
}
html.is-app .app-back:active {
  background: var(--surface-2);
}
@keyframes back-in {
  from {
    opacity: 0;
    transform: translateX(12px);
  }
}
/* 頁名：捲過大標題才從下面淡進來，置中 */
html.is-app .app-title {
  display: block;
  flex: 1;
  min-width: 0;
  margin: 0 4px;
  overflow: hidden;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1rem;
  font-weight: 700;
  opacity: 0;
  transform: translateY(6px);
  transition: opacity var(--dur-1), transform var(--dur-2) var(--ease-out);
}
html.is-app .is-collapsed .app-title {
  opacity: 1;
  transform: none;
}
html.is-app .site-header:not(:has(.app-title)) .brand {
  margin-right: auto;
}
/* 解題系統：只剩 icon（跟頭像排在一起），黑底／白底切換搬到頭像選單 */
html.is-app .oj {
  width: 40px;
  height: 40px;
  padding: 0;
  justify-content: center;
  box-shadow: none;
  border-radius: var(--radius-ctl);
}
html.is-app .oj:active {
  background: var(--surface-2);
}
html.is-app .oj-ico {
  display: block;
}
html.is-app .oj-full,
html.is-app .oj-short,
html.is-app .oj-go {
  display: none;
}
html.is-app .theme-btn {
  display: none;
}
html.is-app .avatar-btn {
  margin-left: 2px;
}
@media (prefers-reduced-motion: reduce) {
  html.is-app .app-back {
    animation: none;
  }
}
</style>
