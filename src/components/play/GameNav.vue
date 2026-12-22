<script setup>
// 小遊戲之間切換（/play、/play/farm、/play/fish 標題下面）
import { useRoute } from 'vue-router'

const route = useRoute()
const GAMES = [
  { to: '/play', label: '疊大樓' },
  { to: '/play/farm', label: '資訊科農場' },
  { to: '/play/fish', label: '水溝釣魚' }
]
</script>

<template>
  <nav class="games" aria-label="小遊戲">
    <RouterLink v-for="g in GAMES" :key="g.to" :to="g.to" :aria-current="route.path === g.to ? 'page' : undefined">{{ g.label }}</RouterLink>
  </nav>
</template>

<style scoped>
.games {
  display: flex;
  gap: 20px;
  margin-top: 6px;
}
.games a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--ink-2);
  font-weight: 700;
  text-decoration: none;
}
.games a:hover {
  color: var(--ink);
}
.games a[aria-current] {
  color: var(--ink);
  box-shadow: inset 0 -2px 0 var(--ink);
}
</style>
