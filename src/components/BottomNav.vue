<script setup>
// 手機（900px 以下的觸控裝置）的底部導覽列：浮在畫面底部、和頁面同底色的一條。
//   - 目前分頁上面有一條紫色短線（和首頁「這週」標今天的方式一樣），換頁時會滑過去
//   - icon 被選到時變成實心，並輕輕彈一下
//   - 往下捲時收起來，往上捲就回來，讓出閱讀空間
// 電腦（有滑鼠）不顯示，用上方導覽列。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

// icon 是自己畫的（24×24，線寬 1.75，圓角端點），每一個「選到」時都會換一種樣子，不只是填滿：
//   首頁：屋頂往上抬、房子變實心、門挖空
//   行事曆：格點變成今天的日期
//   公告：對話框變實心，右上角冒出三道光
//   科學會：三個人中間那位站起來、變實心
//   更多：四個方塊裡右上那個轉 45 度變成菱形
const tabs = [
  { key: 'home', to: '/', label: '首頁' },
  { key: 'calendar', to: '/calendar', label: '行事曆' },
  { key: 'news', to: '/news', label: '公告' },
  { key: 'council', to: '/council', label: '科學會' },
  { key: 'more', to: '/more', label: '更多' }
]
const today = new Date().getDate()

// /news/:id 也算在「公告」；後台等其他頁面沒有對應的分頁，膠囊就淡掉
const activeIndex = computed(() =>
  tabs.findIndex((t) => (t.to === '/' ? route.path === '/' : route.path.startsWith(t.to)))
)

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
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <nav class="bottom-nav" :class="{ 'is-hidden': hidden }" aria-label="主要導覽">
    <div class="bar" :style="{ '--i': Math.max(activeIndex, 0), '--n': tabs.length }">
      <span class="indicator" :class="{ 'is-off': activeIndex < 0 }" aria-hidden="true"><span></span></span>
      <RouterLink
        v-for="(tab, i) in tabs"
        :key="tab.to"
        :to="tab.to"
        class="tab"
        :aria-current="i === activeIndex ? 'page' : undefined"
        @click="hidden = false"
      >
        <svg class="ico" :class="`ico--${tab.key}`" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
          <template v-if="tab.key === 'home'">
            <path class="roof" d="M3 11.2 12 3.8l9 7.4" />
            <path class="body" d="M6 10.4 12 5.6l6 4.8V19a1.2 1.2 0 0 1-1.2 1.2H7.2A1.2 1.2 0 0 1 6 19z" />
            <path class="door accent" d="M10.2 20.2v-4.4h3.6v4.4" />
          </template>
          <template v-else-if="tab.key === 'calendar'">
            <rect class="body" x="4" y="5.5" width="16" height="15" rx="3" />
            <path class="rings" d="M8.5 3.5v4M15.5 3.5v4" />
            <path class="grid" d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01" />
            <text class="date accent" x="12" y="17.6" text-anchor="middle">{{ today }}</text>
          </template>
          <template v-else-if="tab.key === 'news'">
            <path class="body" d="M5 5h11a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 16 16h-5.5L6.5 19.5V16H5a2.5 2.5 0 0 1-2.5-2.5v-6A2.5 2.5 0 0 1 5 5z" />
            <path class="lines accent" d="M6.5 9.2h7M6.5 12.2h4.5" />
            <path class="rays" d="M20.3 4.6l1.4-1.4M21 8h1.8M17.6 2.4v1.6" />
          </template>
          <template v-else-if="tab.key === 'council'">
            <g class="side side--l"><circle cx="5.2" cy="10.2" r="2.1" /><path d="M1.8 18.5a3.4 3.4 0 0 1 5.6-2.6" /></g>
            <g class="side side--r"><circle cx="18.8" cy="10.2" r="2.1" /><path d="M22.2 18.5a3.4 3.4 0 0 0-5.6-2.6" /></g>
            <g class="lead"><circle class="body" cx="12" cy="8.6" r="3" /><path class="body" d="M6.8 19.5a5.2 5.2 0 0 1 10.4 0z" /></g>
          </template>
          <template v-else>
            <rect class="body" x="4" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect class="body turn" x="13.5" y="4" width="6.5" height="6.5" rx="1.8" />
            <rect class="body" x="4" y="13.5" width="6.5" height="6.5" rx="1.8" />
            <rect class="body" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" />
          </template>
        </svg>
        <span class="label">{{ tab.label }}</span>
      </RouterLink>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav {
  display: none;
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(env(safe-area-inset-bottom) + 10px);
  z-index: 30;
  view-transition-name: bottom-nav;
  transition: transform var(--dur-2) var(--ease-out), opacity 0.3s;
}
/* 只在「900px 以下的觸控裝置」出現；電腦就算視窗拉窄也不出現 */
@media (max-width: 899.98px) and (hover: none) {
  .bottom-nav {
    display: block;
  }
}
.bottom-nav.is-hidden {
  transform: translateY(calc(100% + 24px));
  opacity: 0;
}

.bar {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  max-width: 480px;
  height: 64px;
  margin: 0 auto;
  padding: 0 6px;
  border-radius: 20px;
  /* 和頁面同底色，一圈細線；不用毛玻璃和發光 */
  background: var(--bg);
  box-shadow:
    inset 0 0 0 1px var(--line-strong),
    0 10px 30px -18px rgb(0 0 0 / 0.35);
}

/* 紫色短線：一格一格滑過去，停下來時只有一點點回彈 */
.indicator {
  position: absolute;
  top: 0;
  left: 6px;
  width: calc((100% - 12px) / var(--n));
  height: 3px;
  display: grid;
  place-items: center;
  transform: translateX(calc(var(--i) * 100%));
  transition: transform var(--dur-2) var(--ease-spring), opacity 0.3s;
  pointer-events: none;
}
.indicator > span {
  width: 28px;
  height: 100%;
  border-radius: 0 0 3px 3px;
  background: var(--brand);
}
.indicator.is-off {
  opacity: 0;
}

.tab {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 5px;
  padding-top: 11px;
  color: var(--ink-3);
  -webkit-tap-highlight-color: transparent;
  transition: color var(--dur-2) var(--ease-out);
}
.tab[aria-current='page'] {
  color: var(--ink);
}

.ico {
  overflow: visible;
  transition: transform var(--dur-1) var(--ease-out);
}
.ico :is(path, rect, circle) {
  fill: transparent;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
  transform-box: fill-box;
  transform-origin: center;
  transition:
    fill var(--dur-2) var(--ease-out),
    stroke var(--dur-2) var(--ease-out),
    transform var(--dur-2) var(--ease-spring),
    opacity var(--dur-2) var(--ease-out);
}
/* 選到時：主體變實心，畫在上面的細節改成紫色（目前所在＝紫色） */
.tab[aria-current='page'] .body {
  fill: currentColor;
}
/* 細節（門、日期、公告的字）在實心的圖形上「挖空」成底色，icon 本身只有黑白 */
.tab[aria-current='page'] .accent {
  stroke: var(--bg);
}

/* 首頁：屋頂往上抬一點 */
.tab[aria-current='page'] .roof {
  transform: translateY(-1.5px);
}

/* 行事曆：沒選到是格點，選到變成今天的日期 */
.date {
  fill: var(--bg);
  stroke: none !important;
  font-family: var(--font-sans);
  font-size: 7.5px;
  font-weight: 700;
  opacity: 0;
  transform: translateY(3px);
}
.grid {
  stroke-width: 2.2 !important;
}
.tab[aria-current='page'] .grid {
  opacity: 0;
  transform: translateY(-3px);
}
.tab[aria-current='page'] .date {
  opacity: 1;
  transform: none;
}

/* 公告：右上角冒出三道光 */
.rays {
  opacity: 0;
  transform: scale(0.3);
}
.tab[aria-current='page'] .rays {
  opacity: 1;
  transform: none;
}

/* 科學會：兩旁的人退後變淡，中間那位站起來 */
.side :is(circle, path) {
  stroke-width: 1.5;
}
.tab[aria-current='page'] .side {
  opacity: 0.45;
}
.side {
  transition: opacity var(--dur-2) var(--ease-out), transform var(--dur-2) var(--ease-spring);
  transform-box: fill-box;
}
.tab[aria-current='page'] .side--l {
  transform: translateX(-1px);
}
.tab[aria-current='page'] .side--r {
  transform: translateX(1px);
}
.lead {
  transition: transform var(--dur-2) var(--ease-spring);
}
.tab[aria-current='page'] .lead {
  transform: translateY(-1.5px);
}

/* 更多：右上的方塊轉成菱形 */
.tab[aria-current='page'] .turn {
  transform: rotate(45deg) scale(0.92);
}

/* 換到這一頁時 icon 彈一下 */
.tab[aria-current='page'] .ico {
  animation: ico-pop var(--dur-2) var(--ease-spring);
}
@keyframes ico-pop {
  from {
    transform: scale(0.7) translateY(3px);
  }
}

/* 手指按下去時縮一點，放開彈回來 */
.tab:active .ico {
  transform: scale(0.84);
}

.label {
  font-size: 0.6875rem;
  line-height: 1;
  letter-spacing: 0.02em;
}
.tab[aria-current='page'] .label {
  font-weight: 700;
}
</style>
