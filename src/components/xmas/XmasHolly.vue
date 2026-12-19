<script setup>
// 通知鈴鐺右上角的冬青：兩片葉子、兩顆紅果
defineProps({ size: { type: Number, default: 13 } })
</script>

<template>
  <svg class="xmas-holly" :width="size" :height="Math.round((size * 12) / 16)" viewBox="0 0 16 12" aria-hidden="true">
    <path d="M8 7C5 2 1 3 0 6c3 0 5 2 8 1z" class="leaf" />
    <path d="M8 7c3-5 7-4 8-1-3 0-5 2-8 1z" class="leaf-2" />
    <circle cx="6.5" cy="8.5" r="2.2" class="berry" />
    <circle cx="9.8" cy="8.8" r="2" class="berry-2" />
  </svg>
</template>

<style scoped>
.xmas-holly {
  position: absolute;
  pointer-events: none;
}
.leaf {
  fill: var(--xmas-green);
}
.leaf-2 {
  fill: var(--xmas-green-2);
}
.berry {
  fill: var(--xmas-red);
}
.berry-2 {
  fill: var(--xmas-red-2);
}
</style>
