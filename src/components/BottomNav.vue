<script setup>
// 手機（900px 以下的觸控裝置）的底部控制列。2026-12-17 照新版 UI 設計稿改成「玻璃控制列」：
//   - 左邊一條浮起來的玻璃膠囊：行事曆、公告、科學會、共學社群，只有 icon（文字給螢幕閱讀器）
//   - 右邊一顆圓形玻璃鍵：資訊科 logo，回首頁
//   - 目前分頁是一片淡紫鏡片，換頁時帶一點回彈滑過去
//   - 往下捲時膠囊縮成一顆圓，只留目前這頁的 icon；往上捲或點它就展開回來
// 電腦（有滑鼠）不顯示，用側邊欄。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LogoMark from '@/components/LogoMark.vue'
import { xmasOn } from '@/constants/xmas'
import XmasSnowCap from '@/components/xmas/XmasSnowCap.vue'
import { tapFeel, tick } from '@/utils/haptics'

const route = useRoute()
const router = useRouter()

// icon 是自己畫的線條（24×24，線寬 1.8，圓角端點），跟電腦版側邊欄同一套形狀
const tabs = [
  { key: 'calendar', to: '/calendar', label: '行事曆' },
  { key: 'news', to: '/news', label: '公告' },
  { key: 'council', to: '/council', label: '科學會' },
  { key: 'sig', to: '/sig', label: '共學社群' }
]

const drag = ref(null) // { x: 鏡片左邊的位置, i: 手指下面的分頁 }
const isHome = computed(() => route.path === '/')
// /news/:id 也算在「公告」；後台等其他頁面沒有對應的分頁，鏡片就收起來
const routeIndex = computed(() => tabs.findIndex((t) => `${route.path}/`.startsWith(`${t.to}/`)))
// 點了就先亮起來，不等新頁面載入完
const pendingIndex = ref(-1)
let pendingTimer = 0
function press(i, e) {
  if (swallow) {
    e.preventDefault()
    return
  }
  // 縮成一顆圓的時候，點它是「展開」，不是換頁
  if (collapsed.value) {
    e.preventDefault()
    collapsed.value = false
    return
  }
  pendingIndex.value = i
  clearTimeout(pendingTimer)
  pendingTimer = setTimeout(() => (pendingIndex.value = -1), 3000) // 換頁失敗就回到原本的
}
watch(
  () => route.path,
  () => {
    pendingIndex.value = -1
    clearTimeout(pendingTimer)
    collapsed.value = false
  }
)
const activeIndex = computed(() => (drag.value ? drag.value.i : pendingIndex.value >= 0 ? pendingIndex.value : routeIndex.value))
// 鏡片換位置時像一滴水：滑動中被拉長、壓扁一點，停下來再彈回圓（液態玻璃的「流動感」）
const moving = ref(false)
let moveTimer = 0
watch(activeIndex, (now, before) => {
  if (now < 0 || before < 0 || now === before) return
  moving.value = false
  requestAnimationFrame(() => (moving.value = true))
  clearTimeout(moveTimer)
  moveTimer = setTimeout(() => (moving.value = false), 520)
})

// 往下捲縮起來、往上捲展開。沒有目前分頁（首頁、後台…）就不縮，不然會縮成一顆空的圓
// 按著玻璃條左右滑：鏡片變大跟著手指，經過的 icon 亮起來，放開就到那一頁（跟網站上的選項列同一個動作）
const bar = ref(null)
let hold = null
let swallow = false
function dragStart(e) {
  swallow = false
  if (!e.isPrimary || e.button > 0 || collapsed.value) return
  hold = { id: e.pointerId, x: e.clientX, y: e.clientY }
}
function dragMove(e) {
  if (!hold || e.pointerId !== hold.id) return
  if (!drag.value) {
    const dx = Math.abs(e.clientX - hold.x)
    if (dx < 8 || dx < Math.abs(e.clientY - hold.y)) return
    try {
      bar.value.setPointerCapture(hold.id)
    } catch {}
  }
  const r = bar.value.getBoundingClientRect()
  const w = r.width / tabs.length
  const x = Math.min(r.width - w / 2 + 6, Math.max(w / 2 - 6, e.clientX - r.left))
  const i = Math.min(tabs.length - 1, Math.max(0, Math.floor(x / w)))
  if (drag.value && drag.value.i !== i) tick()
  drag.value = { x: x - w / 2, i }
}
function dragEnd(e) {
  if (!hold || e.pointerId !== hold.id) return
  hold = null
  const d = drag.value
  drag.value = null
  if (!d) return
  swallow = true // 放開後瀏覽器補的那個「點」不算
  setTimeout(() => (swallow = false), 80)
  if (e.type !== 'pointerup' || d.i === routeIndex.value) return
  tapFeel()
  pendingIndex.value = d.i
  clearTimeout(pendingTimer)
  pendingTimer = setTimeout(() => (pendingIndex.value = -1), 3000)
  router.push(tabs[d.i].to)
}

const collapsed = ref(false)
let lastY = 0
function onScroll() {
  const y = window.scrollY
  if (y > lastY + 8 && y > 120) collapsed.value = activeIndex.value >= 0
  else if (y < lastY - 8 || y < 120) collapsed.value = false
  else return
  lastY = y
}
onMounted(() => {
  lastY = window.scrollY
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  clearTimeout(pendingTimer)
  clearTimeout(moveTimer)
})
</script>

<template>
  <nav class="bottom-nav" :class="{ 'is-collapsed': collapsed }" aria-label="主要導覽">
    <div
      ref="bar"
      class="pill glass"
      :class="{ 'is-dragging': drag }"
      @pointerdown="dragStart"
      @pointermove="dragMove"
      @pointerup="dragEnd"
      @pointercancel="dragEnd"
      @dragstart.prevent
    >
      <span
        class="lens"
        :class="{ 'is-on': activeIndex >= 0, 'is-moving': moving }"
        aria-hidden="true"
        :style="{ '--i': collapsed ? 0 : Math.max(activeIndex, 0), translate: drag ? `${drag.x}px` : null }"
      ></span>
      <RouterLink
        v-for="(tab, i) in tabs"
        :key="tab.to"
        :to="tab.to"
        class="tab"
        :class="{ 'is-away': collapsed && i !== activeIndex }"
        :aria-label="collapsed ? `${tab.label}（點一下展開選單）` : tab.label"
        :aria-current="i === activeIndex ? 'page' : undefined"
        :tabindex="collapsed && i !== activeIndex ? -1 : undefined"
        @click="press(i, $event)"
      >
        <svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="tab.key === 'calendar'" d="M3.5 7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM3.5 10h17M8 3v4M16 3v4" />
          <path v-else-if="tab.key === 'news'" d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 9h8M8 12.5h5" />
          <path v-else-if="tab.key === 'council'" d="M12.5 8a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5a6.5 6.5 0 0 1 3 5.5" />
          <path v-else d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
        </svg>
      </RouterLink>
    </div>
    <RouterLink to="/" class="home glass" :class="{ 'is-here': isHome }" aria-label="首頁" :aria-current="isHome ? 'page' : undefined">
      <LogoMark :size="28" />
      <XmasSnowCap v-if="xmasOn" small />
    </RouterLink>
  </nav>
</template>

<style scoped>
.bottom-nav {
  display: none;
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: calc(24px + env(safe-area-inset-bottom) * 0.6);
  z-index: 30;
  pointer-events: none;
  view-transition-name: bottom-nav;
}
/* 只在「900px 以下的觸控裝置」出現（html.m-app，見 src/utils/mobileApp.js） */
.m-app .bottom-nav {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.pill {
  --tab-w: 72px;
  pointer-events: auto;
  display: flex;
  width: calc(var(--tab-w) * 4);
  max-width: calc(100% - 74px);
  height: 62px;
  border-radius: 31px;
  overflow: hidden;
  transition: width 460ms var(--ease-glass);
}
.is-collapsed .pill {
  width: 62px;
}
@media (max-width: 370px) {
  .pill {
    --tab-w: 62px;
  }
}

.lens {
  position: absolute;
  top: 6px;
  left: 6px;
  width: calc(var(--tab-w) - 12px);
  height: 48px;
  border-radius: 24px;
  background: var(--lens);
  box-shadow: var(--lens-edge);
  opacity: 0;
  /* 位置用 translate，不用 transform：scale 會把 transform 裡的位移一起放大，拉長時往右變快、往左變慢 */
  translate: calc(var(--i) * var(--tab-w));
  transition: translate 460ms var(--ease-glass), width 460ms var(--ease-glass), opacity 0.2s ease;
}
.lens.is-on {
  opacity: 1;
}
/* 按著滑：鏡片變成一片透明的厚玻璃，浮在 icon 上面 */
.pill {
  touch-action: pan-y;
}
.is-dragging .lens {
  z-index: 2;
  scale: 1.1 1.12;
  background: var(--bead-held);
  box-shadow: var(--bead-held-edge);
  animation: none;
  transition: translate 80ms linear, scale 0.3s var(--ease-glass), opacity 0.2s ease;
}
.lens.is-moving {
  animation: lens-flow 480ms var(--ease-out);
}
@keyframes lens-flow {
  35% {
    scale: 1.28 0.88;
  }
  70% {
    scale: 0.96 1.04;
  }
}
.is-collapsed .lens {
  width: 48px;
}

.tab {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: var(--tab-w);
  height: 62px;
  color: var(--ink-2);
  -webkit-tap-highlight-color: transparent;
  transition: color 0.2s ease, opacity 0.2s ease, width 460ms var(--ease-glass);
}
.tab[aria-current='page'] {
  color: var(--lens-ink);
}
/* 縮起來時：其他分頁變窄、淡掉，只剩目前這頁的 icon 在圓的正中間 */
.tab.is-away {
  width: 0;
  opacity: 0;
  pointer-events: none;
}
.is-collapsed .tab:not(.is-away) {
  width: 60px;
}
.tab:focus-visible,
.home:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: -4px;
  border-radius: 24px;
}

.ico {
  overflow: visible;
  transition: transform 0.2s var(--ease-out);
}
.ico path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.tab[aria-current='page'] .ico {
  animation: ico-pop 0.32s var(--ease-out);
}
.tab:active .ico {
  transform: scale(0.9);
}

/* 右邊的首頁鍵：圓形玻璃、資訊科 logo；在首頁時也蓋一片鏡片 */
.home {
  pointer-events: auto;
  display: grid;
  place-items: center;
  flex: none;
  width: 62px;
  height: 62px;
  border-radius: 50%;
  color: var(--logo-ink, var(--ink));
  -webkit-tap-highlight-color: transparent;
  transition: transform 0.22s var(--ease-out), background-color 0.2s ease;
}
.home.is-here {
  background: var(--lens);
  color: var(--lens-ink);
}
.home:active {
  transform: scale(0.94);
}
.home.is-here :deep(svg) {
  animation: ico-pop 0.32s var(--ease-out);
}

@keyframes ico-pop {
  from {
    transform: scale(0.86);
  }
}

@media (prefers-reduced-motion: reduce) {
  .lens.is-moving {
    animation: none;
  }
  .pill,
  .lens,
  .tab,
  .ico,
  .home {
    transition: none;
  }
  .tab[aria-current='page'] .ico,
  .home.is-here :deep(svg) {
    animation: none;
  }
}

/* 底部列下面一直有內容在捲，太透明會跟底下的字混在一起：用比較霧的玻璃 */
.pill.glass,
.home.glass {
  background: color-mix(in srgb, var(--bg) 90%, transparent);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
}
</style>
