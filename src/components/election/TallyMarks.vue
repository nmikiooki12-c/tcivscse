<script setup>
// 把票數畫成黑板上的「正」字，一票一劃：打數字的時候可以直接跟黑板比。
import { computed } from 'vue'

const props = defineProps({ n: { type: Number, default: 0 }, size: { type: Number, default: 22 } })
const STROKES = ['M4 5H36', 'M20 5V35', 'M20 20H33', 'M9 20V35', 'M2 35H38']
const groups = computed(() => {
  const n = Math.min(60, Math.max(0, Math.floor(props.n || 0)))
  return Array.from({ length: Math.ceil(n / 5) }, (_, i) => Math.min(5, n - i * 5))
})
</script>

<template>
  <span class="tally" role="img" :aria-label="`${n} 票`">
    <svg v-for="(k, i) in groups" :key="i" :width="size" :height="size" viewBox="0 0 40 40" aria-hidden="true">
      <path v-for="s in k" :key="s" :d="STROKES[s - 1]" />
    </svg>
  </span>
</template>

<style scoped>
.tally {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 5px 6px;
}
path {
  fill: none;
  stroke: currentColor;
  stroke-width: 3.4;
  stroke-linecap: round;
  stroke-dasharray: 36;
  animation: chalk 0.22s var(--ease-out) backwards;
}
@keyframes chalk {
  from { stroke-dashoffset: 36; }
}
@media (prefers-reduced-motion: reduce) {
  path { animation: none; }
}
</style>
