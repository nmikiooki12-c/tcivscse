<script setup>
// 手機 App 模式（<html class="is-app">）的底部分頁列：貼齊畫面底部，像手機 App 的分頁列。
//   - icon 用全站同一套（AppIcon）：目前這一頁的 icon 那顆點變紫色，後面墊一塊淺灰的小方塊，換頁時滑過去
//   - 一直都在（App 的分頁列不會捲一捲就不見），按下去 icon 縮一下
//   - 已經在這一頁再按一次：捲回最上面（手機 App 的習慣）
// 電腦（有滑鼠）不顯示，用上方導覽列。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'

const route = useRoute()

const tabs = [
  { icon: 'home', to: '/', label: '首頁' },
  { icon: 'calendar', to: '/calendar', label: '行事曆' },
  { icon: 'news', to: '/news', label: '公告' },
  { icon: 'council', to: '/council', label: '科學會' },
  { icon: 'sig', to: '/sig', label: '共學社群' }
]

// /news/:id 也算在「公告」；選單裡的其他頁面沒有對應的分頁，小方塊就淡掉
const activeIndex = computed(() =>
  tabs.findIndex((t) => (t.to === '/' ? route.path === '/' : route.path.startsWith(t.to)))
)

function onTap(i, e) {
  // 已經在這個分頁的最上層：不換頁，捲回最上面
  if (i === activeIndex.value && route.path === tabs[i].to) {
    e.preventDefault()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}
</script>

<template>
  <nav class="bottom-nav" aria-label="主要導覽">
    <div class="bar" :style="{ '--i': Math.max(activeIndex, 0), '--n': tabs.length }">
      <span class="indicator" :class="{ 'is-off': activeIndex < 0 }" aria-hidden="true"><span></span></span>
      <RouterLink
        v-for="(tab, i) in tabs"
        :key="tab.to"
        :to="tab.to"
        class="tab"
        :aria-current="i === activeIndex ? 'page' : undefined"
        @click="onTap(i, $event)"
      >
        <AppIcon :name="tab.icon" :size="24" :active="i === activeIndex" class="ico" />
        <span class="label">{{ tab.label }}</span>
      </RouterLink>
    </div>
  </nav>
</template>

<style scoped>
.bottom-nav {
  display: none;
  position: fixed;
  inset: auto 0 0;
  z-index: 30;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--bg);
  box-shadow: 0 -1px 0 var(--line-strong);
  view-transition-name: bottom-nav;
}
/* 只在手機 App 模式出現；電腦就算視窗拉窄也不出現 */
html.is-app .bottom-nav {
  display: block;
}

.bar {
  position: relative;
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  max-width: 560px;
  height: 58px;
  margin: 0 auto;
  padding: 0 4px;
}

/* 目前這一頁：icon 後面一塊淺灰小方塊，換頁時滑過去，停下來時只有一點點回彈 */
.indicator {
  position: absolute;
  top: 6px;
  left: 4px;
  width: calc((100% - 8px) / var(--n));
  height: 30px;
  display: grid;
  place-items: center;
  transform: translateX(calc(var(--i) * 100%));
  transition: transform var(--dur-2) var(--ease-spring), opacity 0.3s;
  pointer-events: none;
}
.indicator > span {
  width: 52px;
  height: 100%;
  border-radius: var(--radius-ctl);
  background: var(--surface-2);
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
  gap: 4px;
  padding-top: 9px;
  color: var(--ink-3);
  -webkit-tap-highlight-color: transparent;
  transition: color var(--dur-2) var(--ease-out);
}
.tab[aria-current='page'] {
  color: var(--ink);
}

.ico {
  transition: transform var(--dur-1) var(--ease-out);
}
/* 換到這一頁時 icon 輕輕往上彈一下（那顆點自己會變紫、彈一下，見 base.css） */
.tab[aria-current='page'] .ico {
  animation: ico-pop var(--dur-2) var(--ease-spring);
}
@keyframes ico-pop {
  from {
    transform: translateY(3px) scale(0.86);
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

@media (prefers-reduced-motion: reduce) {
  .indicator,
  .ico {
    transition: none;
  }
  .tab[aria-current='page'] .ico {
    animation: none;
  }
}
</style>
