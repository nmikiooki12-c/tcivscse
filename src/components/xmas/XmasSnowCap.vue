<script setup>
// 卡片頂端的一層雪（設計稿首頁的倒數卡片、手機首頁按鈕）。父元素要 position: relative。
defineProps({ small: { type: Boolean, default: false } })
</script>

<template>
  <svg v-if="small" class="xmas-cap small" viewBox="0 0 60 16" aria-hidden="true">
    <path d="M2 12C6 4 16 1 30 1S54 4 58 12C55 10 51 15 46 12C41 10 37 15 31 13C26 11 21 15 16 12C11 10 7 15 2 12Z" />
  </svg>
  <svg v-else class="xmas-cap" viewBox="0 0 358 28" preserveAspectRatio="none" aria-hidden="true">
    <path
      d="M0 16C0 6 8 2 22 2H336C350 2 358 6 358 16C354 13 350 19 344 17C338 15 334 24 326 21C318 18 312 12 300 14C290 16 286 26 276 22C268 19 262 13 250 15C238 17 232 12 220 13C210 14 206 23 196 21C188 19 182 12 170 14C158 16 152 12 140 13C128 14 124 25 114 22C106 19 100 13 88 15C76 17 70 12 58 14C48 16 44 24 34 21C26 18 20 13 12 15C6 17 2 19 0 16Z"
    />
  </svg>
</template>

<style scoped>
.xmas-cap {
  position: absolute;
  left: -3px;
  top: -10px;
  width: calc(100% + 6px);
  height: 28px;
  z-index: 2;
  pointer-events: none;
}
.xmas-cap.small {
  left: 5px;
  top: -5px;
  width: 52px;
  height: 16px;
}
/* 雪落定：雪蓋從下往上長出來 */
:global(.xmas-settle) .xmas-cap {
  transform-origin: 50% 100%;
  animation: xmas-cap 520ms var(--ease-out) 1.3s both;
}
@keyframes xmas-cap {
  from {
    transform: scaleY(0);
  }
}
@media (prefers-reduced-motion: reduce) {
  :global(.xmas-settle) .xmas-cap {
    animation: none;
  }
}
path {
  fill: var(--xmas-snow);
  stroke: var(--xmas-snow-edge);
  vector-effect: non-scaling-stroke;
}
</style>
