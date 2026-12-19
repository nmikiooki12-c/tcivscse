<script setup>
// 聖誕版的雪花：一層不擋點擊的淡色小圓點，每顆在原地附近慢慢往下飄（設計稿「聖誕版」每一頁的背景）。
// 位置是固定的（同一組亂數），換頁不會跳；喜歡少一點動畫的人（prefers-reduced-motion）不會動。
const rnd = (i, n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
const flakes = Array.from({ length: 26 }, (_, i) => {
  const s = 3 + Math.round(rnd(i, 1) * 4)
  return {
    left: `${(rnd(i, 2) * 100).toFixed(1)}%`,
    top: `${(rnd(i, 3) * 100).toFixed(1)}%`,
    width: `${s}px`,
    height: `${s}px`,
    opacity: (0.55 + rnd(i, 4) * 0.45).toFixed(2),
    animationDuration: `${(7 + rnd(i, 5) * 7).toFixed(1)}s`,
    animationDelay: `-${(rnd(i, 6) * 9).toFixed(1)}s`
  }
})
</script>

<template>
  <div class="xmas-snow" aria-hidden="true">
    <span v-for="(f, i) in flakes" :key="i" class="flake" :style="f"></span>
  </div>
</template>

<style scoped>
.xmas-snow {
  position: fixed;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}
.flake {
  position: absolute;
  border-radius: 50%;
  background: var(--xmas-flake);
  animation: xmas-fall linear infinite;
}
@keyframes xmas-fall {
  from {
    transform: translateY(-80px);
  }
  to {
    transform: translateY(80px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .flake {
    animation: none;
  }
}
</style>
