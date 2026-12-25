<script setup>
// 投票的圈選章：蓋在當選那一組的號次上
</script>

<template>
  <svg class="stamp" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="43" />
    <path d="M46 22V78M46 44L70 60" />
  </svg>
</template>

<style scoped>
.stamp {
  fill: none;
  stroke: var(--brand);
  stroke-width: 8;
  stroke-linecap: round;
  rotate: -8deg;
  animation: press 0.42s var(--ease-out) 0.25s backwards;
}
@keyframes press {
  from { opacity: 0; scale: 1.5; }
}
@media (prefers-reduced-motion: reduce) {
  .stamp { animation: none; }
}
</style>
