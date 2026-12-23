<script setup>
// 黑底／白底切換：太陽 ↔ 月亮（2026-12 從右上角移到「我的帳號 → 設定 → 外觀」）。
// 白底時是太陽、黑底時是月亮；按了新的底色從按鈕的位置圓形擴散開來（src/stores/theme.js）。
// 月亮的缺口用一個跟底色一樣的圓蓋上去，不用 SVG mask（iPhone 的 Safari 上 mask 裡的動畫不會更新，看起來像壞掉）。
import { useTheme } from '@/stores/theme'

defineProps({ size: { type: Number, default: 26 } })
const { theme, toggleTheme } = useTheme()
</script>

<template>
  <button
    class="theme-toggle"
    :class="{ 'is-dark': theme === 'dark' }"
    type="button"
    :aria-label="theme === 'dark' ? '切換成白底' : '切換成黑底'"
    :aria-pressed="theme === 'dark'"
    :data-cursor="theme === 'dark' ? '白底' : '黑底'"
    @click="toggleTheme"
  >
    <svg :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
      <circle class="core" cx="12" cy="12" r="5" />
      <circle class="bite" cx="24" cy="4" r="7" />
      <g class="rays">
        <path d="M12 1.5v2.2M12 20.3v2.2M1.5 12h2.2M20.3 12h2.2M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5" />
      </g>
    </svg>
  </button>
</template>

<style scoped>
.theme-toggle {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--bg);
  box-shadow: inset 0 0 0 1px var(--line-strong);
  color: var(--ink);
  cursor: pointer;
  transition: box-shadow var(--dur-1);
}
.theme-toggle:hover {
  box-shadow: inset 0 0 0 1px var(--ink);
}
.theme-toggle:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}
.theme-toggle:active svg {
  transform: scale(0.85);
}
svg {
  overflow: visible;
  transition: transform var(--dur-2) var(--ease-spring);
}
.core {
  fill: currentColor;
  transform-origin: 12px 12px;
  transition: transform var(--dur-2) var(--ease-spring);
}
.bite {
  fill: var(--bg);
  transition: transform var(--dur-2) var(--ease-out), fill var(--dur-1);
}
.rays {
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  fill: none;
  transform-origin: 12px 12px;
  transition: transform var(--dur-2) var(--ease-spring), opacity var(--dur-1);
}
.is-dark .core {
  transform: scale(1.75);
}
.is-dark .bite {
  transform: translate(-7px, 4px);
}
.is-dark .rays {
  opacity: 0;
  transform: rotate(90deg) scale(0.4);
}
@media (hover: hover) {
  .theme-toggle:hover .rays {
    transform: rotate(45deg);
  }
  .theme-toggle.is-dark:hover svg {
    transform: rotate(-20deg);
  }
}
</style>
