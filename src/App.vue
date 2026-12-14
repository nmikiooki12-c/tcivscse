<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import SiteHeader from './components/SiteHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import BottomNav from './components/BottomNav.vue'
import CursorFollower from './components/CursorFollower.vue'
import SelectionToolbar from './components/SelectionToolbar.vue'
import EggToast from './components/eggs/EggToast.vue'
import InstallPrompt from './components/InstallPrompt.vue'
import TeacherAsk from './components/TeacherAsk.vue'
import TermsAsk from './components/TermsAsk.vue'
import { supportsViewTransition } from './router'
import BetaGate from './components/BetaGate.vue'
import BetaBar from './components/BetaBar.vue'
import { betaPhase } from './constants/beta'
import { useAuth } from './stores/auth'

// 內部測試（src/constants/beta.js）：開始前、結束後一般人只看到等待頁；測試期間要登入才能用。
// 管理員不受影響。這只是畫面上的門，公開資料本來就是公開的；真正的權限還是在 firestore.rules。
const { state: authState, isAdmin, isSignedIn } = useAuth()
const now = ref(new Date())
let clock
onMounted(() => (clock = setInterval(() => (now.value = new Date()), 15000)))
onBeforeUnmount(() => clearInterval(clock))
const phase = computed(() => betaPhase(now.value))
const gate = computed(() => {
  // 被擋下來的帳號（管理員封鎖，或內測不開放）：不管內測有沒有開，都先看說明頁（BetaGate 的 blocked）
  if (authState.blocked && !isSignedIn.value) return 'blocked'
  if (phase.value === 'off' || isAdmin.value) return null
  if (phase.value === 'during') return authState.ready && isSignedIn.value ? null : 'signin'
  return phase.value
})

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

// 彩蛋：點亮聖誕樹（src/eggs/index.js 的 openXmas()）。一樣只有打開時才下載
const XmasMatch = defineAsyncComponent(() => import('./components/eggs/XmasMatch.vue'))
const xmasGame = ref(false)
const openXmasGame = () => (xmasGame.value = true)
window.addEventListener('xmas-egg', openXmasGame)
onBeforeUnmount(() => window.removeEventListener('xmas-egg', openXmasGame))
</script>

<template>
  <BetaGate v-if="gate" :mode="gate" />
  <template v-else>
  <BetaBar v-if="phase !== 'off'" :admin-preview="phase !== 'during'" />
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
  <XmasMatch v-if="xmasGame" @close="xmasGame = false" />
  <CursorFollower />
  <SelectionToolbar />
  <EggToast />
  <InstallPrompt />
  <TermsAsk />
  <TeacherAsk />
  </template>
</template>
