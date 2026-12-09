<script setup>
// 網站上方的導覽列。電腦：Logo＋文字連結＋登入；觸控手機：只有 Logo＋登入（分頁在底部導覽列）
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'

const route = useRoute()
const { state, isSignedIn, isOfficer } = useAuth()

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

const initial = computed(() => (state.user?.displayName || '').slice(0, 1))

// 每頁開頭都是深色區塊，所以導覽列一開始透明；往下捲之後才加上毛玻璃底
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
      <RouterLink to="/" class="brand" aria-label="台中高工資訊科 首頁">
        <span class="mark" aria-hidden="true">&lt;/&gt;</span>
        <span class="brand-text">台中高工資訊科</span>
      </RouterLink>

      <nav class="links desktop-only" aria-label="主要導覽">
        <RouterLink
          v-for="l in links"
          :key="l.to"
          :to="l.to"
          class="link"
          :aria-current="isActive(l.to) ? 'page' : undefined"
        >
          <span class="roll"><span>{{ l.label }}</span></span>
        </RouterLink>
      </nav>

      <RouterLink v-magnetic to="/more" class="account" :aria-label="isSignedIn ? '帳號' : '登入'">
        <span v-if="isSignedIn" class="avatar">{{ initial }}</span>
        <span v-else class="roll"><span>登入</span></span>
      </RouterLink>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: fixed;
  inset: 0 0 auto;
  z-index: 20;
  padding-top: env(safe-area-inset-top);
  color: #fff;
  view-transition-name: site-header; /* 換頁時不跟著頁面淡出，穩穩待在上面 */
  transition: background var(--dur-2) var(--ease-out), box-shadow var(--dur-2) var(--ease-out);
}
.site-header.is-scrolled {
  background: rgb(11 8 32 / 0.78);
  backdrop-filter: saturate(160%) blur(18px);
  -webkit-backdrop-filter: saturate(160%) blur(18px);
  box-shadow: 0 1px 0 var(--night-line);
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
.is-loading .inner {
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
  gap: 10px;
  margin-right: auto;
  font-weight: 800;
  letter-spacing: 0.02em;
}
.mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #fff;
  color: var(--night);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 800;
  transition: transform var(--dur-2) var(--ease-out);
}
.brand:hover .mark {
  transform: rotate(-6deg);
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
@media (max-width: 639.98px) and (hover: hover) {
  .brand-text {
    display: none;
  }
}
/* 文字連結：底線從左邊長出來 */
.link {
  position: relative;
  padding: 6px 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: rgb(255 255 255 / 0.7);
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
  color: #fff;
}
.link:hover::after,
.link[aria-current='page']::after {
  transform: scaleX(1);
  transform-origin: left;
}
.link[aria-current='page']::after {
  background: var(--brand-light);
}

.account {
  display: grid;
  place-items: center;
  min-width: 38px;
  height: 38px;
  padding: 0 18px;
  border-radius: 999px;
  background: #fff;
  color: var(--night);
  font-weight: 700;
  font-size: 0.875rem;
  transition: box-shadow var(--dur-2) var(--ease-out);
}
.account:hover {
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--brand-light) 35%, transparent);
}
.avatar {
  margin: 0 -10px;
}
</style>
