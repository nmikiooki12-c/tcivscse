<script setup>
// 卡片頂端的一層雪（首頁聖誕卡片、手機首頁按鈕）。父元素要 position: relative。
// 雪和父元素一樣大、圓角跟著父元素（border-radius: inherit），只用遮罩留下最上面那一條，
// 所以不管卡片多寬、圓角多大，雪都剛好貼齊邊緣，不會被拉歪。
defineProps({ small: { type: Boolean, default: false } })
</script>

<template>
  <span class="xmas-cap" :class="{ small }" aria-hidden="true" />
</template>

<style scoped>
.xmas-cap {
  position: absolute;
  inset: 0;
  z-index: 2;
  border-radius: inherit;
  pointer-events: none;
  background: var(--xmas-snow);
  /* 一格 120×30：上面整片白，下緣是不規則的雪堆，橫向重複 */
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 30'%3E%3Cpath d='M0 0H120V15C114 13 110 21 102 19C95 17 92 12 84 13C76 14 73 24 64 22C57 20 54 13 46 14C38 15 35 20 27 19C19 18 16 12 9 13C5 14 2 16 0 15Z'/%3E%3C/svg%3E") 0 0 / 120px 30px repeat-x;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 30'%3E%3Cpath d='M0 0H120V15C114 13 110 21 102 19C95 17 92 12 84 13C76 14 73 24 64 22C57 20 54 13 46 14C38 15 35 20 27 19C19 18 16 12 9 13C5 14 2 16 0 15Z'/%3E%3C/svg%3E") 0 0 / 120px 30px repeat-x;
  filter: drop-shadow(0 1px 0 var(--xmas-snow-edge));
}
/* 手機首頁圓鈕：圓的上面三分之一蓋雪；按鈕有 1px 邊框，往外蓋住 */
.xmas-cap.small {
  inset: -1px;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'%3E%3Cpath d='M0 0H60V17C57 15 54 21 49 19C45 17 42 22 37 21C33 20 30 16 26 18C22 20 19 23 14 21C10 19 7 16 4 18C2 19 1 18 0 17Z'/%3E%3C/svg%3E") 0 0 / 100% 100% no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'%3E%3Cpath d='M0 0H60V17C57 15 54 21 49 19C45 17 42 22 37 21C33 20 30 16 26 18C22 20 19 23 14 21C10 19 7 16 4 18C2 19 1 18 0 17Z'/%3E%3C/svg%3E") 0 0 / 100% 100% no-repeat;
}
/* 雪落定：雪從上面輕輕落到卡片上 */
:global(.xmas-settle) .xmas-cap {
  animation: xmas-cap 600ms var(--ease-out) 1.3s both;
}
@keyframes xmas-cap {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
}
@media (prefers-reduced-motion: reduce) {
  :global(.xmas-settle) .xmas-cap {
    animation: none;
  }
}
</style>
