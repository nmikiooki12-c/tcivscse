<script setup>
// 新手教學：登入後（同意使用條款、老師選好是哪位老師之後）第一次打開網站會跳出來，4 頁。
// 看過就記在這台裝置（localStorage cse-tour，記帳號和 TOUR_VERSION），頭像選單的「新手教學」可以再看一次。
// 示意圖是實際網站截圖（public/tour/），上面框出要看的地方；框會輕輕放大、淡出，循環播放。
// 「減少動畫」打開時框不動。內容在 src/constants/tour.js。
// 預覽網址加 ?tour=1 可以直接打開（正式站沒有這個功能）。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import { useAuth } from '@/stores/auth'
import { TOUR, TOUR_VERSION } from '@/constants/tour'
import { isMobileApp, canForce } from '@/utils/mobileApp'
import { reducedMotion } from '@/utils/motion'

const { state, isSignedIn, isStaff } = useAuth()
const KEY = 'cse-tour'

const open = ref(false)
const page = ref(0)
const spotIdx = ref(0)
const kind = computed(() => (isMobileApp.value ? 'm' : 'd'))
const pick = (v) => (v && typeof v === 'object' ? v[kind.value] : v)
const slide = computed(() => {
  const s = TOUR[page.value]
  return { title: pick(s.title), text: pick(s.text), img: pick(s.img), spots: pick(s.spots) || [] }
})
const last = computed(() => page.value === TOUR.length - 1)
const spot = computed(() => slide.value.spots[spotIdx.value % Math.max(1, slide.value.spots.length)])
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
  spotIdx.value = 0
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

// 框輪流移動（同一頁有兩個以上的地方要看）
let ticker
watch(page, () => (spotIdx.value = 0))
const onOpen = () => show()
onMounted(() => {
  ticker = setInterval(() => {
    if (open.value && !calm.value && slide.value.spots.length > 1) spotIdx.value++
  }, 1400)
  window.addEventListener('cse-tour-open', onOpen)
  if (canForce() && new URLSearchParams(location.search).get('tour') === '1') show()
})
onBeforeUnmount(() => {
  clearInterval(ticker)
  clearTimeout(timer)
  window.removeEventListener('cse-tour-open', onOpen)
})

// 下一頁的圖先載好，換頁不會閃
watch([open, page], () => {
  const n = TOUR[page.value + 1]
  if (open.value && n) new Image().src = pick(n.img)
})
</script>

<template>
  <AppSheet :open="open" :kicker="`新手教學・${page + 1}／${TOUR.length}`" :title="slide.title" @close="close" @submit="next">
    <Transition name="tour" mode="out-in">
      <div :key="page + kind" class="tour">
        <figure class="shot" :class="{ calm }">
          <img :src="slide.img" alt="" draggable="false" />
          <span
            v-if="spot"
            class="spot"
            :style="{ left: spot.x + '%', top: spot.y + '%', width: spot.w + '%', height: spot.h + '%', borderRadius: spot.r || '14px' }"
            aria-hidden="true"
          ></span>
        </figure>
        <p class="tour-text">{{ slide.text }}</p>
      </div>
    </Transition>
    <ol class="dots" aria-hidden="true">
      <li v-for="(s, i) in TOUR" :key="i" :class="{ on: i === page }"></li>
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
  gap: 16px;
}
.shot {
  position: relative;
  margin: 0;
  border-radius: 18px;
  overflow: hidden;
  background: var(--surface-2);
  box-shadow: 0 0 0 1px var(--line-strong);
}
.shot img {
  display: block;
  width: 100%;
  height: auto;
  user-select: none;
}
/* 框：紫色細框，外面一圈慢慢放大淡出（像在說「看這裡」） */
.spot {
  position: absolute;
  border: 2.5px solid var(--brand);
  box-shadow: 0 0 0 9999px rgb(0 0 0 / 0.18);
  transition:
    left 0.55s cubic-bezier(0.2, 0.8, 0.2, 1),
    top 0.55s cubic-bezier(0.2, 0.8, 0.2, 1),
    width 0.55s cubic-bezier(0.2, 0.8, 0.2, 1),
    height 0.55s cubic-bezier(0.2, 0.8, 0.2, 1);
  pointer-events: none;
}
.spot::after {
  content: '';
  position: absolute;
  inset: -3px;
  border: 2px solid var(--brand);
  border-radius: inherit;
  animation: ping 1.8s cubic-bezier(0.2, 0.7, 0.3, 1) infinite;
}
@keyframes ping {
  0% {
    transform: scale(1);
    opacity: 0.9;
  }
  70%,
  100% {
    transform: scale(1.12);
    opacity: 0;
  }
}
.calm .spot::after {
  animation: none;
  opacity: 0;
}
.calm .spot {
  transition: none;
}
.tour-text {
  margin: 0;
  font-size: 1rem;
  line-height: 1.7;
  color: var(--ink);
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
