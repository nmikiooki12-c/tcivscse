<script setup>
// 頁首日期列中間的小膠囊（電腦版每一頁；首頁換成聖誕卡片）：雪花＋「聖誕節還有 N 天」，12/25 當天「聖誕快樂」
import { xmasDaysLeft } from '@/constants/xmas'
</script>

<template>
  <span class="xmas-pill">
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" /></svg>
    <template v-if="xmasDaysLeft">聖誕節還有 <b class="num">{{ xmasDaysLeft }}</b> 天</template>
    <template v-else>聖誕快樂</template>
  </span>
</template>

<style scoped>
.xmas-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 4px 8px;
  border-radius: 12px;
  background: var(--xmas-frost);
  color: var(--brand);
  font-family: var(--font-sans);
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}
svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
</style>
