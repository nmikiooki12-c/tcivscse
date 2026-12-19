<script setup>
// logo 上的聖誕帽。點了也能打開 GIFTS.EXE（主要入口是首頁的聖誕卡片）。
// 放在 logo 連結旁邊、用絕對定位疊上去（按鈕不能放在連結裡面）
import { openGifts } from '@/constants/xmas'
</script>

<template>
  <button type="button" class="xmas-hat" aria-label="聖誕帽" @click.stop="openGifts">
    <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">
      <path d="M2 13C4 5 10 1 17 4l1 6z" class="cap" />
      <rect x="1" y="11" width="18" height="4" rx="2" class="fur" />
      <circle cx="18.5" cy="4.5" r="2.4" class="fur" />
    </svg>
  </button>
</template>

<style scoped>
.xmas-hat {
  position: absolute;
  z-index: 2;
  display: block;
  width: 22px;
  height: 16px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  transition: transform 0.22s var(--ease-out);
}
.xmas-hat svg {
  display: block;
  overflow: visible;
}
.cap {
  fill: var(--xmas-red);
}
.fur {
  fill: var(--xmas-snow);
  stroke: var(--xmas-snow-edge);
}
.xmas-hat:active {
  transform: var(--hat-t, none) scale(0.9);
}
/* 雪落定的最後：帽子從上面掉到 logo 上，彈一下 */
:global(.xmas-settle) .xmas-hat {
  animation: xmas-hat 640ms cubic-bezier(0.34, 1.4, 0.5, 1) 3s both;
}
@keyframes xmas-hat {
  0% {
    opacity: 0;
    transform: translate(6px, -26px) rotate(-28deg);
  }
  60% {
    opacity: 1;
    transform: translate(0, 2px) var(--hat-t, rotate(0deg));
  }
}
@media (prefers-reduced-motion: reduce) {
  :global(.xmas-settle) .xmas-hat {
    animation: none;
  }
}
.xmas-hat:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
