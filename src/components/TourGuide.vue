<script setup>
// 新手教學：登入後（同意使用條款、老師選好是哪位老師之後）第一次打開網站會跳出來，4 頁。
// 看過就記在這台裝置（localStorage cse-tour，記帳號和 TOUR_VERSION），頭像選單的「新手教學」可以再看一次。
// 示意圖照網站實際版面畫成簡單圖形（src/components/TourArt.vue），每張有一段循環小動畫；
// 「減少動畫」打開時停住。內容在 src/constants/tour.js。
// 預覽網址加 ?tour=1 可以直接打開（正式站沒有這個功能）。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import TourArt from '@/components/TourArt.vue'
import { useAuth } from '@/stores/auth'
import { TOUR, TOUR_VERSION } from '@/constants/tour'
import { isMobileApp, canForce } from '@/utils/mobileApp'
import { reducedMotion } from '@/utils/motion'

const { state, isSignedIn, isStaff } = useAuth()
const KEY = 'cse-tour'

const open = ref(false)
const page = ref(0)
const kind = computed(() => (isMobileApp.value ? 'm' : 'd'))
const pick = (v) => (v && typeof v === 'object' ? v[kind.value] : v)
// 已經從主畫面打開（standalone）的人不用再教加到主畫面
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
const slides = computed(() =>
  TOUR.filter((s) => (!s.only || s.only === kind.value) && !(s.art === 'install' && standalone())).map((s) => ({
    art: s.art,
    title: pick(s.title),
    text: pick(s.text)
  }))
)
const slide = computed(() => slides.value[Math.min(page.value, slides.value.length - 1)])
const last = computed(() => page.value >= slides.value.length - 1)
const calm = ref(false)

function seen() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v.v === TOUR_VERSION && Array.isArray(v.who) && v.who.includes(state.user?.uid)
  } catch (e) {
    return false
  }
}
function markSeen() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    const who = v.v === TOUR_VERSION && Array.isArray(v.who) ? v.who : []
    if (state.user?.uid && !who.includes(state.user.uid)) who.push(state.user.uid)
    localStorage.setItem(KEY, JSON.stringify({ v: TOUR_VERSION, who }))
  } catch (e) {}
}

function show() {
  page.value = 0
  calm.value = reducedMotion()
  open.value = true
}
function close() {
  open.value = false
  markSeen()
}
function next() {
  if (last.value) return close()
  page.value++
}
function prev() {
  if (page.value > 0) page.value--
}

// 第一次：登入好了、沒有在問條款或老師身分，等載入畫面消失再跳
const ready = computed(
  () => state.ready && isSignedIn.value && !state.needsTerms && !(isStaff.value && !state.teacher)
)
let timer
watch(
  ready,
  (ok) => {
    clearTimeout(timer)
    if (ok && !open.value && !seen()) timer = setTimeout(() => ready.value && !seen() && show(), 1600)
  },
  { immediate: true }
)

const onOpen = () => show()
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
  <AppSheet :open="open" :kicker="`${page + 1}／${slides.length}`" title="新手教學" @close="close" @submit="next">
    <Transition name="tour" mode="out-in">
      <div :key="slide.art + kind" class="tour">
        <TourArt :art="slide.art" :kind="kind" :calm="calm" />
        <h3 class="tour-title">{{ slide.title }}</h3>
        <p class="tour-text">{{ slide.text }}</p>
      </div>
    </Transition>
    <ol class="dots" aria-hidden="true">
      <li v-for="(s, i) in slides" :key="s.art" :class="{ on: i === page }"></li>
    </ol>

    <template #actions>
      <button v-if="!last" type="button" class="linkish" @click="close">略過</button>
      <span class="spacer"></span>
      <button v-if="page > 0" type="button" class="linkish" @click="prev">上一步</button>
      <button type="submit" class="btn">{{ last ? '開始使用' : '下一步' }}</button>
    </template>
  </AppSheet>
</template>

<style scoped>
.tour {
  display: grid;
  gap: 6px;
  padding: 10px 10px 16px;
  border-radius: 28px;
  background: var(--surface);
  box-shadow: 0 0 0 1px var(--line);
}
.tour-title,
.tour-text {
  padding: 0 8px;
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
