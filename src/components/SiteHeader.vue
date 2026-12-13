<script setup>
// 網站上方的導覽列。左邊只放 logo；電腦右邊是文字連結，觸控手機只有 logo（分頁在底部導覽列）。
// 右上角有登入（學校帳號）；登入後顯示看得出來的班級（或「我的帳號」），科幹另外多一個「後台」。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { studentClassOf } from '@/utils/studentClass'
import LogoMark from '@/components/LogoMark.vue'
import { useTheme } from '@/stores/theme'

const route = useRoute()
const { state: authState, isAvailable, isSignedIn, isOfficer } = useAuth()
const account = computed(() => (isSignedIn.value ? studentClassOf(authState.user.email)?.name || '我的帳號' : '登入'))
const { theme, toggleTheme } = useTheme()

const links = computed(() => [
  { to: '/', label: '首頁' },
  { to: '/calendar', label: '行事曆' },
  { to: '/news', label: '公告' },
  { to: '/council', label: '科學會' },
  { to: '/more', label: '更多' },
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
  <header class="site-header" :class="{ 'is-scrolled': scrolled }">
    <div class="inner">
      <RouterLink to="/" class="brand" aria-label="台中高工資訊科 首頁" data-cursor="首頁">
        <span class="mark"><LogoMark :size="34" /></span>
      </RouterLink>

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

      <!-- 登入：沒登入是「登入」，登入後是自己的班級；都連到 /login（登入／我的帳號） -->
      <RouterLink
        v-if="isAvailable"
        :to="{ name: 'login' }"
        class="account"
        :class="{ 'is-in': isSignedIn }"
        :aria-current="route.name === 'login' ? 'page' : undefined"
        :data-cursor="isSignedIn ? '我的帳號' : '用學校帳號登入'"
      >
        {{ account }}
      </RouterLink>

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
    </div>
  </header>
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
/* 登入／帳號：小的外框按鈕，跟主題按鈕排在一起 */
.account {
  flex: none;
  padding: 5px 14px;
  border-radius: 999px;
  box-shadow: inset 0 0 0 1px var(--line-strong);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  transition: box-shadow var(--dur-1), color var(--dur-1);
}
.account:hover,
.account[aria-current='page'] {
  box-shadow: inset 0 0 0 1px var(--ink);
}
/* 跟右邊的主題按鈕靠近一點（.inner 的 gap 是給文字連結的） */
.account + .theme-btn {
  margin-left: -16px;
}
.account.is-in {
  font-weight: 500;
  color: var(--ink-2);
}
.theme-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin-right: -8px;
  padding: 0;
  border: 0;
  border-radius: 50%;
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
}
/* 電腦把視窗拉窄時：連結排緊一點，太窄就收掉網站名稱 */
@media (max-width: 899.98px) {
  .inner {
    gap: 20px;
  }
  .links {
    gap: 18px;
  }
}
/* 文字連結：底線從左邊長出來 */
.link {
  position: relative;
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

</style>
