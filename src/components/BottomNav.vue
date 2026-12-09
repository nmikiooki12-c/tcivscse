<script setup>
// 手機（900px 以下的觸控裝置）的底部導覽列：浮在畫面底部的深色毛玻璃膠囊。
//   - 目前分頁的 icon 後面有一顆紫色膠囊，換頁時會滑過去
//   - icon 被選到時變成實心，並輕輕彈一下
//   - 往下捲時收起來，往上捲就回來，讓出閱讀空間
// 電腦（有滑鼠）不顯示，用上方導覽列。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

// icon（24×24）分三層：
//   shape：外框，被選到時填滿
//   lines：一直都是線條的部分（例如聲波）
//   inner：畫在實心形狀「上面」的細節，被選到時改成紫色才看得到
const tabs = [
  {
    to: '/',
    label: '首頁',
    shape: 'M4 10.2 12 3.8l8 6.4V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z'
  },
  {
    to: '/calendar',
    label: '行事曆',
    shape: 'M4.5 7a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z',
    lines: 'M8.5 3.5v3M15.5 3.5v3',
    inner: 'M4.5 10h15M8 13.5h2M14 13.5h2M8 16.5h2'
  },
  {
    to: '/news',
    label: '公告',
    shape: 'M4 10.5v3a1 1 0 0 0 1 1h2.5L13 18.5v-13L7.5 9.5H5a1 1 0 0 0-1 1z',
    lines: 'M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11'
  },
  {
    to: '/council',
    label: '科學會',
    shape: 'M9.5 11a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5zM3.5 19.5v-.75A4.25 4.25 0 0 1 7.75 14.5h3.5a4.25 4.25 0 0 1 4.25 4.25v.75z',
    lines: 'M16 4.8a3.25 3.25 0 0 1 0 6.1M18.5 14.7a4.25 4.25 0 0 1 2 3.6v1.2'
  },
  {
    to: '/more',
    label: '更多',
    shape: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z'
  }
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
          <path class="shape" :d="tab.shape" />
          <path v-if="tab.lines" class="lines" :d="tab.lines" />
          <path v-if="tab.inner" class="inner" :d="tab.inner" />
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
  transition: transform 0.5s var(--ease-out), opacity 0.3s;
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
  border-radius: 24px;
  /* 深色毛玻璃：淺色、深色模式都一樣，和上方的深色導覽列是同一套 */
  background: rgb(11 8 32 / 0.82);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  box-shadow:
    inset 0 0 0 1px rgb(255 255 255 / 0.08),
    0 18px 40px -16px rgb(11 8 32 / 0.6);
}

/* 紫色膠囊：一格一格滑過去，停下來時只有一點點回彈 */
.indicator {
  position: absolute;
  top: 7px;
  left: 6px;
  width: calc((100% - 12px) / var(--n));
  height: 32px;
  display: grid;
  place-items: center;
  transform: translateX(calc(var(--i) * 100%));
  transition: transform 0.55s var(--ease-spring), opacity 0.3s;
  pointer-events: none;
}
.indicator > span {
  width: 52px;
  height: 100%;
  border-radius: 999px;
  background: var(--brand);
  box-shadow: 0 6px 16px -6px rgb(118 86 255 / 0.9);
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
  color: rgb(255 255 255 / 0.55);
  -webkit-tap-highlight-color: transparent;
  transition: color var(--dur-2) var(--ease-out);
}
.tab[aria-current='page'] {
  color: #fff;
}

.ico {
  overflow: visible;
  transition: transform var(--dur-1) var(--ease-out);
}
.ico path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
/* 被選到：外框變實心，上面的細節改成紫色，整個 icon 輕輕彈一下 */
.tab[aria-current='page'] .shape {
  fill: currentColor;
}
.tab[aria-current='page'] .inner {
  stroke: var(--brand);
  stroke-width: 2;
}
.tab[aria-current='page'] .ico {
  animation: nav-pop 0.55s var(--ease-out);
}
@keyframes nav-pop {
  0% {
    transform: scale(0.8) translateY(2px);
  }
  55% {
    transform: scale(1.08);
  }
}
/* 手指按下去時縮一點，放開彈回來 */
.tab:active .ico {
  transform: scale(0.86);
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
