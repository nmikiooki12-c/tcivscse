<script setup>
// 手機（900px 以下的觸控裝置）的底部導覽列：浮在畫面底部、和頁面同底色的一條。
//   - 目前分頁上面有一條紫色短線（和首頁「這週」標今天的方式一樣），換頁時會滑過去
//   - icon 被選到時變成實心，並輕輕彈一下
//   - 往下捲時收起來，往上捲就回來，讓出閱讀空間
// 電腦（有滑鼠）不顯示，用上方導覽列。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

// icon 是自己畫的，每個只有一個形狀（24×24，線寬 1.75，圓角端點）：平常是線框，選到時變實心、輕輕彈一下。
const tabs = [
  { key: 'home', to: '/', label: '首頁' },
  { key: 'calendar', to: '/calendar', label: '行事曆' },
  { key: 'news', to: '/news', label: '公告' },
  { key: 'council', to: '/council', label: '科學會' },
  { key: 'sig', to: '/sig', label: '共學社群' }
]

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
        <svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path v-if="tab.key === 'home'" d="M4.5 10.2 12 4l7.5 6.2V19a1 1 0 0 1-1 1H15v-5.5H9V20H5.5a1 1 0 0 1-1-1z" />
          <template v-else-if="tab.key === 'calendar'">
            <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
            <path class="line" d="M4 10h16" />
            <path class="ring" d="M8.5 3.5v3.5M15.5 3.5v3.5" />
          </template>
          <path v-else-if="tab.key === 'news'" d="M5.5 5h13A1.5 1.5 0 0 1 20 6.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4 3.2V17h-.5A1.5 1.5 0 0 1 4 15.5v-9A1.5 1.5 0 0 1 5.5 5z" />
          <template v-else-if="tab.key === 'council'">
            <circle cx="12" cy="8" r="3.6" />
            <path d="M5 20a7 7 0 0 1 14 0z" />
          </template>
          <!-- 共學社群：一本打開的書，中間的書脊是線 -->
          <template v-else>
            <path d="M12 6.6C9.9 5.1 7.3 4.6 4 4.9v13.4c3.3-.3 5.9.2 8 1.7 2.1-1.5 4.7-2 8-1.7V4.9c-3.3-.3-5.9.2-8 1.7z" />
            <path class="line" d="M12 6.6V20" />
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
  transition: fill var(--dur-2) var(--ease-out), stroke var(--dur-2) var(--ease-out);
}
/* 選到時：整個形狀變實心；行事曆的橫線在實心上挖空成底色，吊環維持線條 */
.tab[aria-current='page'] .ico :is(path, rect, circle) {
  fill: currentColor;
}
.tab[aria-current='page'] .ico .line {
  fill: none;
  stroke: var(--bg);
}
.ico :is(.line, .ring) {
  fill: none !important;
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

@media (prefers-reduced-motion: reduce) {
  .bottom-nav,
  .indicator,
  .ico,
  .ico :is(path, rect, circle) {
    transition: none;
  }
  .tab[aria-current='page'] .ico {
    animation: none;
  }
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
