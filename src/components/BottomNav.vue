<script setup>
import { useRoute } from 'vue-router'
import AppIcon from './AppIcon.vue'

const route = useRoute()

const tabs = [
  { to: '/', label: '首頁', icon: 'home' },
  { to: '/calendar', label: '行事曆', icon: 'calendar' },
  { to: '/news', label: '公告', icon: 'megaphone' },
  { to: '/council', label: '科學會', icon: 'users' },
  { to: '/more', label: '更多', icon: 'grid' }
]

// /news/:id 也算在「公告」分頁
function isActive(to) {
  return to === '/' ? route.path === '/' : route.path.startsWith(to)
}
</script>

<template>
  <nav class="bottom-nav" aria-label="主要導覽">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
      class="tab"
      :aria-current="isActive(tab.to) ? 'page' : undefined"
    >
      <AppIcon :name="tab.icon" :size="24" />
      <span>{{ tab.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.bottom-nav {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  max-width: var(--content-max);
  margin: 0 auto;
  height: calc(var(--nav-h) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--line);
}

@media (min-width: 601px) {
  .bottom-nav {
    border-left: 1px solid var(--line);
    border-right: 1px solid var(--line);
  }
}

.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 0.6875rem;
  color: var(--ink-3);
  min-height: 48px;
}

.tab[aria-current='page'] {
  color: var(--brand);
  font-weight: 700;
}
</style>
