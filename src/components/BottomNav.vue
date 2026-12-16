<script setup>
// 手機（900px 以下的觸控裝置）的底部導覽列，2026-12-15 換成 App 風格的設計稿：
//   - 深色一條貼在最底下，只有 icon（文字給螢幕閱讀器），順序：行事曆、公告、［首頁］、科學會、共學社群
//   - 中間是資訊科 logo 做的首頁鍵（白色方塊、往上凸出來）
//   - 目前分頁的 icon 變白、變實心並輕輕彈一下，下面一個紫色小圓點
//   - 往下捲時收起來，往上捲就回來，讓出閱讀空間
// 電腦（有滑鼠）不顯示，用上方導覽列。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import LogoMark from '@/components/LogoMark.vue'

const route = useRoute()

// icon 是自己畫的，每個只有一個形狀（24×24，線寬 1.75，圓角端點）：平常是線框，選到時變實心、輕輕彈一下。
const tabs = [
  { key: 'calendar', to: '/calendar', label: '行事曆' },
  { key: 'news', to: '/news', label: '公告' },
  { key: 'home', to: '/', label: '首頁' },
  { key: 'council', to: '/council', label: '科學會' },
  { key: 'sig', to: '/sig', label: '共學社群' }
]

// /news/:id 也算在「公告」；後台等其他頁面沒有對應的分頁，就都不亮
const routeIndex = computed(() =>
  tabs.findIndex((t) => (t.to === '/' ? route.path === '/' : route.path.startsWith(t.to)))
)
// 點了就先亮起來，不等新頁面載入完（換頁動畫開始前畫面會停住一下，以前 icon 要等那之後才變，看起來慢半拍）
const pendingIndex = ref(-1)
let pendingTimer = 0
function press(i) {
  hidden.value = false
  pendingIndex.value = i
  clearTimeout(pendingTimer)
  pendingTimer = setTimeout(() => (pendingIndex.value = -1), 3000) // 換頁失敗就回到原本的
}
watch(
  () => route.path,
  () => {
    pendingIndex.value = -1
    clearTimeout(pendingTimer)
  }
)
const activeIndex = computed(() => (pendingIndex.value >= 0 ? pendingIndex.value : routeIndex.value))

// 往下捲收起、往上捲出現
const hidden = ref(false)
let lastY = 0
function onScroll() {
  const y = window.scrollY
  if (y > lastY + 8 && y > 160) hidden.value = true
  else if (y < lastY - 8 || y < 160) hidden.value = false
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
})
</script>

<template>
  <nav class="bottom-nav" :class="{ 'is-hidden': hidden }" aria-label="主要導覽">
    <div class="bar">
      <RouterLink
        v-for="(tab, i) in tabs"
        :key="tab.to"
        :to="tab.to"
        class="tab"
        :class="{ 'tab--home': tab.key === 'home' }"
        :aria-label="tab.label"
        :aria-current="i === activeIndex ? 'page' : undefined"
        @click="press(i)"
      >
        <span v-if="tab.key === 'home'" class="home-key"><LogoMark :size="34" /></span>
        <template v-else>
          <svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <template v-if="tab.key === 'calendar'">
              <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
              <path class="line" d="M3.5 10h17" />
              <path class="ring" d="M8 3v4M16 3v4" />
            </template>
            <template v-else-if="tab.key === 'news'">
              <path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v8a2.5 2.5 0 0 1-2.5 2.5h-7l-4.5 3.5v-3.5H6A2.5 2.5 0 0 1 3.5 15V7A2.5 2.5 0 0 1 6 4.5z" />
              <path class="line" d="M8 9.5h8M8 13h5" />
            </template>
            <template v-else-if="tab.key === 'council'">
              <circle cx="9" cy="8.5" r="3.5" />
              <path d="M2.5 20a6.5 6.5 0 0 1 13 0z" />
              <path class="ring" d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 14.2a6.4 6.4 0 0 1 3.5 5.8" />
            </template>
            <!-- 共學社群：程式碼的 </> -->
            <path v-else class="ring" d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13" />
          </svg>
          <span class="pip" aria-hidden="true"></span>
        </template>
      </RouterLink>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav {
  display: none;
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  view-transition-name: bottom-nav;
  transition: transform var(--dur-2) var(--ease-out), opacity 0.3s;
}
/* 只在「900px 以下的觸控裝置」出現（html.m-app，見 src/utils/mobileApp.js）；電腦就算視窗拉窄也不出現 */
.m-app .bottom-nav {
  display: block;
}
.bottom-nav.is-hidden {
  transform: translateY(calc(100% + 40px));
  opacity: 0;
}

.bar {
  --nav-ink: #18161f;
  display: grid;
  grid-template-columns: 1fr 1fr 76px 1fr 1fr;
  align-items: center;
  max-width: 560px;
  height: calc(72px + env(safe-area-inset-bottom));
  margin: 0 auto;
  padding: 0 18px env(safe-area-inset-bottom);
  border-radius: 30px 30px 0 0;
  background: var(--nav-ink);
  box-shadow: 0 -10px 30px -20px rgb(0 0 0 / 0.5);
}

.tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 56px;
  color: #8f8a9c;
  -webkit-tap-highlight-color: transparent;
  transition: color var(--dur-1) var(--ease-out);
}
.tab[aria-current='page'] {
  color: #ffffff;
}
.tab:focus-visible {
  outline: 2px solid var(--brand-light);
  outline-offset: 2px;
  border-radius: 16px;
}

/* 目前分頁下面的紫色短線：換頁時從中間長出來（2026-12-16：從小圓點改成短線，比較看得出在哪一頁） */
.pip {
  width: 18px;
  height: 3px;
  border-radius: 99px;
  background: var(--brand-light);
  transform: scaleX(0);
  opacity: 0;
  transition: transform 0.24s var(--ease-out), opacity 0.16s ease;
}
.tab[aria-current='page'] .pip {
  transform: scaleX(1);
  opacity: 1;
}

/* 中間的首頁鍵：資訊科 logo，白色方塊往上凸，外面一圈和導覽列同色的邊把它「切」出來 */
.tab--home {
  height: auto;
}
.home-key {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  margin-top: -26px;
  border-radius: 20px;
  background: #ffffff;
  color: var(--nav-ink);
  box-shadow: 0 0 0 3px var(--nav-ink);
  transition: transform var(--dur-1) var(--ease-out), border-radius var(--dur-2) var(--ease-out);
}
.tab--home[aria-current='page'] .home-key {
  animation: ico-pop 0.32s var(--ease-out);
}
.tab--home:active .home-key {
  transform: scale(0.9);
}

.ico {
  overflow: visible;
  transition: transform var(--dur-1) var(--ease-out);
}
.ico :is(path, rect, circle) {
  fill: transparent;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
  /* 線框變實心要跟 icon 放大同時、很快完成；以前 0.45 秒慢慢填滿，看起來像兩段、一頓一頓的 */
  transition: fill var(--dur-1) var(--ease-out), stroke var(--dur-1) var(--ease-out);
}
/* 選到時：形狀變實心；裡面的線挖空成導覽列的顏色，吊環、</> 維持線條 */
.tab[aria-current='page'] .ico :is(path, rect, circle) {
  fill: currentColor;
}
.tab[aria-current='page'] .ico .line {
  fill: none;
  stroke: var(--nav-ink);
}
.ico :is(.line, .ring) {
  fill: none !important;
}

/* 黑底：導覽列比背景亮一階、上面一條細線分開；首頁鍵不用刺眼的白，改成深灰方塊＋白色 logo */
:root[data-theme='dark'] .bar {
  --nav-ink: #222128;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.08), 0 -10px 30px -20px rgb(0 0 0 / 0.8);
}
:root[data-theme='dark'] .home-key {
  background: #33313c;
  color: #ffffff;
  box-shadow: 0 0 0 6px var(--nav-ink), inset 0 0 0 1px rgb(255 255 255 / 0.12);
}

/* 換到這一頁時 icon 輕輕放大到位（一段、不回彈；以前從 0.7 倍彈上來，加上慢慢填色，看起來不順） */
.tab[aria-current='page'] .ico {
  animation: ico-pop 0.32s var(--ease-out);
}
@keyframes ico-pop {
  from {
    transform: scale(0.86);
  }
}

/* 手指按下去時縮一點，放開回來 */
.tab:active .ico {
  transform: scale(0.9);
}

@media (prefers-reduced-motion: reduce) {
  .bottom-nav,
  .pip,
  .ico,
  .home-key,
  .ico :is(path, rect, circle) {
    transition: none;
  }
  .tab[aria-current='page'] :is(.ico, .home-key) {
    animation: none;
  }
}
</style>
