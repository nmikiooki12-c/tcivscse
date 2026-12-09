<script setup>
import BottomNav from './components/BottomNav.vue'
</script>

<template>
  <div class="app-shell">
    <RouterView />
  </div>
  <BottomNav />
</template>

<style>
.app-shell {
  min-height: 100dvh;
  max-width: var(--content-max);
  margin: 0 auto;
}

/* 桌機：內容置中，兩側留白 */
@media (min-width: 601px) {
  .app-shell {
    border-left: 1px solid var(--line);
    border-right: 1px solid var(--line);
  }
}
</style>
