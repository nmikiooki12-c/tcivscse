<script setup>
import { launch, homeward } from '@/eggs/portal'
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import SiteHeader from './components/SiteHeader.vue'
import SideNav from './components/SideNav.vue'
import SearchPalette from './components/SearchPalette.vue'
import SiteFooter from './components/SiteFooter.vue'
import BottomNav from './components/BottomNav.vue'
import CursorFollower from './components/CursorFollower.vue'
import SelectionToolbar from './components/SelectionToolbar.vue'
import EggToast from './components/eggs/EggToast.vue'
import InstallBar from './components/InstallBar.vue'
import GuideHint from './components/GuideHint.vue'
import ChartTip from './components/ChartTip.vue'
import TeacherAsk from './components/TeacherAsk.vue'
import TermsAsk from './components/TermsAsk.vue'
import SimSignIn from './components/SimSignIn.vue'
import AuthTransition from './components/AuthTransition.vue'
import TourGuide from './components/TourGuide.vue'
import UpdateCard from './components/UpdateCard.vue'
import { supportsViewTransition } from './router'
import { useControl } from './stores/content'
import ClosedPage from './components/ClosedPage.vue'
import BetaGate from './components/BetaGate.vue'
import WelcomeScreen from './components/WelcomeScreen.vue'
import BetaBar from './components/BetaBar.vue'
import { BETA, betaPhase, nowMs } from './constants/beta'
import { canForce } from './utils/mobileApp'
import { useAuth } from './stores/auth'
import { xmasOn } from './constants/xmas'
import XmasSnow from './components/xmas/XmasSnow.vue'
import { nyOn } from './constants/newyear'
import NewYearMidnight from './components/newyear/NewYearMidnight.vue'

// 內部測試（src/constants/beta.js）：開始前、結束後一般人只看到等待頁；測試期間要登入才能用。
// 管理員不受影響。這只是畫面上的門，公開資料本來就是公開的；真正的權限還是在 firestore.rules。
const { state: authState, isAdmin, isSignedIn } = useAuth()
const now = ref(new Date(nowMs()))
let clock
onMounted(() => (clock = setInterval(() => (now.value = new Date(nowMs())), 15000)))
onBeforeUnmount(() => clearInterval(clock))
const phase = computed(() => betaPhase(now.value))
const { control } = useControl()
// 後台關掉的頁面（第一段路徑）：一般人看到「暫時關閉」，管理員照常
const isClosed = (path) => !isAdmin.value && control.value.closedPages.includes(path.split('/')[1])
const previewMaint = canForce() && new URLSearchParams(location.search).get('maint') === '1'
const gate = computed(() => {
  // 被擋下來的帳號（管理員封鎖，或內測不開放）：不管內測有沒有開，都先看說明頁（BetaGate 的 blocked）
  // 正式開放後，內測被擋的（不是資訊科、太晚登入）不再擋，只剩管理員封鎖的
  if (authState.blocked && !isSignedIn.value && (authState.blocked.reason === 'banned' || BETA.CSE_ONLY)) return 'blocked'
  // 後台「網站開關」的維護模式：管理員以外的人只看到維護中
  if (control.value.maintenance && !isAdmin.value) return 'maintenance'
  if (previewMaint) return 'maintenance' // 預覽站加 ?maint=1 看維護頁
  if (phase.value === 'off' || isAdmin.value) return null
  if (phase.value === 'during') return authState.ready && isSignedIn.value ? null : 'signin'
  return phase.value
})

// 彩蛋：載入畫面時點 logo（index.html 記在 window.__snakeEgg，並送出 snake-egg 事件）→ 貪吃蛇。
// Vue 還沒載入完就點的話，掛載時看旗子；載入完之後點，聽事件。遊戲只有觸發時才下載。
const SnakeGame = defineAsyncComponent(() => import('./components/eggs/SnakeGame.vue'))
// 預覽網址加 ?game=snake／gifts／tower／hockey／roll 直接打開遊戲（正式站沒有）
const previewGame = canForce() ? new URLSearchParams(location.search).get('game') : null
const snake = ref(previewGame === 'snake')
// logo（聖誕版是那棵樹）縮成蛇頭跳出來；從終端機、「我的帳號」打開的，detail.from 是被按的那個東西
const openSnake = (e) => {
  if (snake.value) return
  const from = e?.detail?.from ?? [...document.querySelectorAll('#splash .sp-tree, #splash .sp-mark')].find((el) => el.getBoundingClientRect().width)
  launch(() => (snake.value = true), from, 'snake', undefined, e?.detail?.back ?? from)
}
if (window.__snakeEgg) onMounted(openSnake)
window.addEventListener('snake-egg', openSnake)
onBeforeUnmount(() => window.removeEventListener('snake-egg', openSnake))
// 藏在頁面裡的三個遊戲：疊大樓、桌上曲棍球、玻璃滾球（送出 egg-game 事件，detail 是名字）
const EGG_GAMES = {
  tower: defineAsyncComponent(() => import('./components/eggs/TowerGame.vue')),
  hockey: defineAsyncComponent(() => import('./components/eggs/HockeyGame.vue')),
  roll: defineAsyncComponent(() => import('./components/eggs/RollGame.vue'))
}
const eggGame = ref(previewGame in EGG_GAMES ? previewGame : '')
const openEggGame = (e) => (eggGame.value = e.detail in EGG_GAMES ? e.detail : '')
window.addEventListener('egg-game', openEggGame)
onBeforeUnmount(() => window.removeEventListener('egg-game', openEggGame))
// 十二顆彩蛋都找到的結局（EggToast 放好最後一顆之後，或「我的帳號」的蛋盒按「再看一次」）
const EggFinale = defineAsyncComponent(() => import('./components/eggs/EggFinale.vue'))
const finale = ref(previewGame === 'finale')
const openFinale = () => (finale.value = true)
window.addEventListener('egg-finale', openFinale)
onBeforeUnmount(() => window.removeEventListener('egg-finale', openFinale))
// 聖誕版（12/23–12/25）的 GIFTS.EXE：點 logo 上的聖誕帽打開（src/constants/xmas.js 的 openGifts）
const GiftsGame = defineAsyncComponent(() => import('./components/eggs/GiftsGame.vue'))
const gifts = ref(previewGame === 'gifts')
const openGiftsGame = (e) => xmasOn.value && !gifts.value && launch(() => (gifts.value = true), e.detail?.from, 'gift')
window.addEventListener('gifts-egg', openGiftsGame)
onBeforeUnmount(() => window.removeEventListener('gifts-egg', openGiftsGame))
// 只用鍵盤的人：跳過導覽，焦點直接到這一頁的內容
function skipToMain() {
  const main = document.querySelector('main')
  if (!main) return
  main.tabIndex = -1
  main.focus()
  main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true })
}
function closeSnake() {
  snake.value = false
  window.__snakeEgg = false
}
</script>

<template>
  <BetaGate v-if="gate" :mode="gate" />
  <template v-else>
  <a href="#main" class="skip-link" @click.prevent="skipToMain">跳到主要內容</a>
  <BetaBar v-if="phase !== 'off'" :admin-preview="phase !== 'during'" />
  <SiteHeader />
  <SideNav />
  <RouterView v-slot="{ Component, route }">
    <!-- 支援 View Transitions 時由瀏覽器做換頁動畫，這裡就不用 Vue 的動畫 -->
    <Transition name="page" mode="out-in" :css="!supportsViewTransition">
      <ClosedPage v-if="isClosed(route.path)" :key="'closed' + route.path" />
      <!-- 科幹個人頁換人時沿用同一個頁面（不重新掛載），畫面才不會因為整頁換掉而跳回最上面 -->
      <component :is="Component" v-else :key="route.name === 'officer' ? 'officer' : route.path" />
    </Transition>
  </RouterView>
  <SiteFooter />
  <BottomNav />
  <Transition name="egg" @before-leave="homeward"><SnakeGame v-if="snake" @close="closeSnake" /></Transition>
  <Transition name="egg" @before-leave="homeward"><component :is="EGG_GAMES[eggGame]" v-if="eggGame" @close="eggGame = ''" /></Transition>
  <EggFinale v-if="finale" @close="finale = false" />
  <Transition name="egg" @before-leave="homeward"><GiftsGame v-if="gifts && xmasOn" @close="gifts = false" /></Transition>
  <XmasSnow v-if="xmasOn" />
  <NewYearMidnight v-if="nyOn" />
  <CursorFollower />
  <SelectionToolbar />
  <EggToast />
  <SearchPalette />
  <InstallBar />
  <GuideHint />
  <ChartTip />
  <TermsAsk />
  <SimSignIn />
  <AuthTransition />
  <TeacherAsk />
  <TourGuide />
  <UpdateCard />
  <WelcomeScreen />
  </template>
</template>
