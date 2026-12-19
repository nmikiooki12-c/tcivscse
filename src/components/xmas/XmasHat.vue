<script setup>
// logo 上的聖誕帽。點了打開 GIFTS.EXE（聖誕版的消方塊彩蛋；網頁上不寫出來，終端機 eggs hint 也不提）。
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
.xmas-hat:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
