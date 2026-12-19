<script setup>
// 頁首日期列中間的小膠囊：「★ 聖誕節還有 N 天」，12/25 當天「★ 聖誕快樂」
import { xmasLabel } from '@/constants/xmas'
</script>

<template>
  <span class="xmas-pill">★ {{ xmasLabel }}</span>
</template>

<style scoped>
.xmas-pill {
  padding: 4px 10px;
  border-radius: 12px;
  background: var(--xmas-red-soft);
  color: var(--xmas-red-ink);
  font-family: var(--font-sans);
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}
</style>
