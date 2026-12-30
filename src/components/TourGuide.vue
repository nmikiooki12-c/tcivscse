<script setup>
// 新手教學：第一頁選語言和外觀。登入後（同意使用條款、老師選好是哪位老師之後）會跳出來；
// 正式開放後沒登入的人也會在歡迎畫面之後看到一次（可以略過），新帳號舊帳號都一樣，
// 第一次一定要看完（沒有略過、不能關，按到最後「開始使用」才算）。
// 看完記在帳號（users/{uid}.tourDone = TOUR_VERSION，換裝置不用再看），這台裝置也記一份（localStorage cse-tour）。
// 頭像選單的「新手教學」可以再看一次，那時可以略過。手機版最後一頁教加到主畫面（Android 可直接安裝）。
// 示意圖照網站實際版面畫成簡單圖形（src/components/TourArt.vue），每張有一段循環小動畫；
// 「減少動畫」打開時停住。內容在 src/constants/tour.js。
// 預覽網址加 ?tour=1 可以直接打開（正式站沒有這個功能）。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import TourArt from '@/components/TourArt.vue'
import { useAuth, markTourDone } from '@/stores/auth'
import { canInstall, installed, promptInstall } from '@/utils/install'
import { TOUR, TOUR_VERSION } from '@/constants/tour'
import { isOpen } from '@/constants/beta'
import { playing } from '@/eggs/stage'
import { welcomeOpen, tourOpen } from '@/composables/useWelcome'
import { isMobileApp, canForce } from '@/utils/mobileApp'
import { reducedMotion } from '@/utils/motion'
import { lang, setLang } from '@/i18n'
import { theme, themeMode, setThemeMode } from '@/stores/theme'

const { state, isSignedIn, isStaff } = useAuth()
const KEY = 'cse-tour'

const open = ref(false)
watch(open, (v) => (tourOpen.value = v))
const page = ref(0)
const kind = computed(() => (isMobileApp.value ? 'm' : 'd'))
const pick = (v) => (v && typeof v === 'object' ? v[kind.value] : v)
// 已經從主畫面打開（standalone）的人不用再教加到主畫面
const slides = computed(() =>
  TOUR.filter((s) => (!s.only || s.only === kind.value) && !(s.art === 'install' && installed.value)).map((s) => ({
    art: s.art,
    title: pick(s.title),
    text: pick(s.text)
  }))
)
const slide = computed(() => slides.value[Math.min(page.value, slides.value.length - 1)])
const last = computed(() => page.value >= slides.value.length - 1)
const calm = ref(false)
const THEMES = [
  { id: 'system', label: '跟著系統' },
  { id: 'light', label: '白底' },
  { id: 'dark', label: '黑底' }
]
const isTheme = (id) => (id === 'system' ? themeMode.value === 'system' : themeMode.value !== 'system' && theme.value === id)
const must = ref(false) // 第一次：一定要看完

function seen() {
  if (state.tourDone >= TOUR_VERSION) return true
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    // 'guest'：沒登入時在這台裝置看過（正式開放後歡迎畫面接著跳），登入後不用再看一次
    return v.v === TOUR_VERSION && Array.isArray(v.who) && (v.who.includes(state.user?.uid) || v.who.includes('guest'))
  } catch (e) {
    return false
  }
}
function markSeen() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    const who = v.v === TOUR_VERSION && Array.isArray(v.who) ? v.who : []
    const me = state.user?.uid || 'guest'
    if (!who.includes(me)) who.push(me)
    localStorage.setItem(KEY, JSON.stringify({ v: TOUR_VERSION, who }))
  } catch (e) {}
}

function show(at = 0, required = false) {
  page.value = Math.max(0, at)
  must.value = required
  calm.value = reducedMotion()
  open.value = true
}
function close() {
  if (must.value && !last.value) return
  open.value = false
  must.value = false
  markSeen()
  if (isSignedIn.value) markTourDone(TOUR_VERSION)
}
async function install() {
  if (await promptInstall()) next()
}
function next() {
  if (last.value) return close()
  page.value++
}
function prev() {
  if (page.value > 0) page.value--
}

// 第一次：登入好了、沒有在問條款或老師身分、沒有開著遊戲或學期回顧，等載入畫面消失再跳
const ready = computed(
  () => !welcomeOpen.value && !playing.value && state.ready && isSignedIn.value && !state.needsTerms && !state.termsUpdate && !(isStaff.value && !state.teacher)
)
// 沒登入的人：正式開放後，歡迎畫面按「開始使用」接著跳（可以略過），一樣先選語言和外觀
const guestReady = computed(() => !welcomeOpen.value && !playing.value && state.ready && !isSignedIn.value && isOpen())
let timer
watch(
  ready,
  (ok) => {
    clearTimeout(timer)
    if (ok && !open.value && !seen()) timer = setTimeout(() => ready.value && !seen() && show(0, true), 1600)
  },
  { immediate: true }
)
watch(
  guestReady,
  (ok) => {
    if (ok && !open.value && !seen()) timer = setTimeout(() => guestReady.value && !seen() && show(0, false), 900)
  },
  { immediate: true }
)

const onOpen = (e) => show(e?.detail === 'install' ? slides.value.findIndex((s) => s.art === 'install') : 0)
onMounted(() => {
  window.addEventListener('cse-tour-open', onOpen)
  if (canForce() && new URLSearchParams(location.search).get('tour') === '1') show()
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('cse-tour-open', onOpen)
})
</script>

<template>
  <AppSheet :open="open" :locked="must" :kicker="`${page + 1}／${slides.length}`" title="新手教學" @close="close" @submit="next">
    <Transition name="tour" mode="out-in">
      <div :key="slide.art + kind" class="tour">
        <!-- 第一頁：第一次設定語言和外觀（不用登入，存在這台裝置；登入後在「我的帳號」也能改） -->
        <div v-if="slide.art === 'setup'" class="setup">
          <div class="setup-group" role="group" aria-label="語言">
            <p class="setup-label">語言</p>
            <div class="setup-opts setup-opts--2" data-no-i18n>
              <button type="button" class="opt" :aria-pressed="lang === 'zh'" @click="setLang('zh')"><span class="opt-big">中</span>中文</button>
              <button type="button" class="opt" :aria-pressed="lang === 'en'" @click="setLang('en')"><span class="opt-big">A</span>English</button>
            </div>
          </div>
          <div class="setup-group" role="group" aria-label="外觀">
            <p class="setup-label">外觀</p>
            <div class="setup-opts">
              <button v-for="m in THEMES" :key="m.id" type="button" class="opt" :aria-pressed="isTheme(m.id)" @click="setThemeMode(m.id)">
                <span class="swatch" :class="`swatch--${m.id}`" aria-hidden="true"></span>{{ m.label }}
              </button>
            </div>
          </div>
        </div>
        <TourArt v-else :art="slide.art" :kind="kind" :calm="calm" />
        <h3 class="tour-title">{{ slide.title }}</h3>
        <p class="tour-text">{{ slide.text }}</p>
        <button v-if="slide.art === 'install' && canInstall" type="button" class="btn btn--plain install-now" @click="install">直接安裝</button>
      </div>
    </Transition>
    <ol class="dots" aria-hidden="true">
      <li v-for="(s, i) in slides" :key="s.art" :class="{ on: i === page }"></li>
    </ol>

    <template #actions>
      <button v-if="!last && !must" type="button" class="linkish" @click="close">略過</button>
      <span class="spacer"></span>
      <button v-if="page > 0" type="button" class="linkish" @click="prev">上一步</button>
      <button type="submit" class="btn">{{ last ? '開始使用' : '下一步' }}</button>
    </template>
  </AppSheet>
</template>

<style scoped>
/* 不再多包一層白卡：面板本身就是卡片，圖和文字直接放在上面（少一層框） */
.tour {
  display: grid;
  gap: 6px;
}
.tour-title,
.tour-text {
  padding: 0 4px;
}
.tour-title {
  margin: 10px 0 0;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.35;
}
.tour-text {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.7;
  color: var(--ink-2);
}
/* 第一次設定：語言兩格、外觀三格，每格是可以按的小卡，選到的那格紫框 */
.setup {
  display: grid;
  gap: 18px;
  padding: 18px 16px 8px;
  border-radius: 20px;
  background: var(--surface-2, var(--bg));
}
.setup-label {
  margin: 0 0 8px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink-2);
}
.setup-opts {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.setup-opts--2 {
  grid-template-columns: repeat(2, 1fr);
}
.opt {
  display: grid;
  justify-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 12px 8px;
  border: 0;
  border-radius: 24px;
  background: var(--clear);
  box-shadow: var(--clear-edge);
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--ink);
  cursor: pointer;
  transition: box-shadow 0.16s ease, transform 0.16s var(--ease-out);
}
.opt:active {
  transform: scale(0.97);
}
.opt[aria-pressed='true'] {
  background: var(--pick);
  box-shadow: var(--pick-edge);
  color: var(--pick-ink);
}
.opt-big {
  font-size: 1.5rem;
  line-height: 1;
  font-weight: 800;
}
.swatch {
  width: 40px;
  height: 28px;
  border-radius: 999px;
  box-shadow: 0 0 0 1px var(--line-strong);
}
.swatch--light {
  background: #f6f6f8;
}
.swatch--dark {
  background: #1b1b1f;
}
.swatch--system {
  background: linear-gradient(135deg, #f6f6f8 50%, #1b1b1f 50%);
}
.install-now {
  justify-self: start;
  margin: 8px 8px 0;
}
.dots {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}
.dots li {
  width: 6px;
  height: 6px;
  border-radius: 99px;
  background: var(--line-strong);
  transition: width var(--dur-2), background var(--dur-1);
}
.dots li.on {
  width: 18px;
  background: var(--brand);
}
.tour-enter-active,
.tour-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}
.tour-enter-from {
  opacity: 0;
  transform: translateX(14px);
}
.tour-leave-to {
  opacity: 0;
  transform: translateX(-14px);
}
@media (prefers-reduced-motion: reduce) {
  .tour-enter-active,
  .tour-leave-active {
    transition: none;
  }
}
</style>
