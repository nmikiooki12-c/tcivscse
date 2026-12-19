<script setup>
// 聖誕版的燈串：一條灰色電線，上面掛紅、黃、綠、紫四色小燈泡（設計稿頁首下面那一條）。
// 燈泡不閃（網站不放一直在動的小圓點）。
const props = defineProps({ count: { type: Number, default: 22 } })
const COLORS = ['var(--xmas-red)', 'var(--xmas-gold)', 'var(--xmas-green)', 'var(--xmas-bulb-4)']
const bulbs = Array.from({ length: props.count }, (_, i) => {
  const p = (i + 0.5) / props.count
  return {
    left: `calc(${(p * 100).toFixed(2)}% - 4px)`,
    top: `${(4 + Math.abs(Math.sin(p * 4 * Math.PI)) * 14).toFixed(1)}px`,
    background: COLORS[i % 4]
  }
})
</script>

<template>
  <div class="xmas-lights" aria-hidden="true">
    <svg viewBox="0 0 1000 30" preserveAspectRatio="none">
      <path d="M0 4Q125 26 250 6T500 6T750 6T1000 4" vector-effect="non-scaling-stroke" />
    </svg>
    <span v-for="(b, i) in bulbs" :key="i" class="bulb" :style="b"></span>
  </div>
</template>

<style scoped>
.xmas-lights {
  position: relative;
  height: 30px;
  pointer-events: none;
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 30px;
}
path {
  fill: none;
  stroke: var(--xmas-wire);
  stroke-width: 1.2;
}
.bulb {
  position: absolute;
  width: 8px;
  height: 10px;
  border-radius: 50% 50% 45% 45%;
}
</style>
