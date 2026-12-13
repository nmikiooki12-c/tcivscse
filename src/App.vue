<script setup>
import { defineAsyncComponent, onBeforeUnmount, ref } from 'vue'
import SiteHeader from './components/SiteHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import BottomNav from './components/BottomNav.vue'
import CursorFollower from './components/CursorFollower.vue'
import SelectionToolbar from './components/SelectionToolbar.vue'
import EggToast from './components/eggs/EggToast.vue'
import InstallPrompt from './components/InstallPrompt.vue'
import { supportsViewTransition } from './router'

// 彩蛋：載入畫面時點 logo（index.html 記在 window.__snakeEgg，並送出 snake-egg 事件）→ 貪吃蛇。
// Vue 還沒載入完就點的話，掛載時看旗子；載入完之後點，聽事件。遊戲只有觸發時才下載。
const SnakeGame = defineAsyncComponent(() => import('./components/eggs/SnakeGame.vue'))
const snake = ref(!!window.__snakeEgg)
const openSnake = () => (snake.value = true)
window.addEventListener('snake-egg', openSnake)
onBeforeUnmount(() => window.removeEventListener('snake-egg', openSnake))
function closeSnake() {
  snake.value = false
  window.__snakeEgg = false
}
</script>

<template>
  <SiteHeader />
  <RouterView v-slot="{ Component, route }">
    <!-- 支援 View Transitions 時由瀏覽器做換頁動畫，這裡就不用 Vue 的動畫 -->
    <Transition name="page" mode="out-in" :css="!supportsViewTransition">
      <component :is="Component" :key="route.path" />
    </Transition>
  </RouterView>
  <SiteFooter />
  <BottomNav />
  <SnakeGame v-if="snake" @close="closeSnake" />
  <CursorFollower />
  <SelectionToolbar />
  <EggToast />
  <InstallPrompt />
</template>
