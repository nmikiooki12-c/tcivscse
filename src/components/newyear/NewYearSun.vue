<script setup>
// 元旦版：logo 右上角後面露出來的太陽（晚上是月亮）。只是裝飾，點 logo 照樣回首頁
import { nySun } from '@/constants/newyear'
</script>

<template><span class="ny-sun" :class="nySun ? 'ny-day' : 'ny-night'" aria-hidden="true"></span></template>

<style scoped>
.ny-sun {
  position: absolute;
  z-index: -1;
  border-radius: 50%;
  background: var(--ny-mark);
  pointer-events: none;
  transition: background-color 1.2s ease;
}
</style>
