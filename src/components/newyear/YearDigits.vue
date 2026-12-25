<script setup>
// 很大的年份：「0」是太陽（晚上是月亮），一圈一圈的光是它的影子（box-shadow，平的色塊）。
// 大小跟著 font-size；數字剛好 0.7em 高，沒有多的上下空白，可以直接站在卡片底邊上。
// arrived 變成 true 時最後一碼從 6 翻到 7。
defineProps({ arrived: { type: Boolean, default: false }, sun: { type: Boolean, default: false } })
</script>

<template>
  <span class="yd" :class="{ 'is-sun': sun, 'is-new': arrived }" aria-hidden="true" data-no-i18n>
    <b>2</b><i class="zero"></i><b>2</b><span class="last"><span class="reel"><b>6</b><b>7</b></span></span>
  </span>
</template>

<style scoped>
.yd {
  display: flex;
  align-items: flex-start;
  height: 0.7em;
  font-family: 'Space Grotesk', sans-serif;
  font-weight: 700;
  letter-spacing: 0;
  color: var(--ny-ink);
  transition: color 1.2s ease;
}
b {
  position: relative;
  z-index: 2;
  display: block;
  height: 0.7em;
  font-weight: 700;
  line-height: 0.7;
}
.zero {
  position: relative;
  z-index: 0;
  flex: none;
  width: 0.7em;
  height: 0.7em;
  margin: 0 0.05em;
  border-radius: 50%;
  background: var(--ny-disc);
  box-shadow: 0 0 0 0.24em var(--ny-ring-1), 0 0 0 0.6em var(--ny-ring-2), 0 0 0 1.1em var(--ny-ring-3);
  transition: background-color 1.2s ease, box-shadow 1.2s ease;
}
.last {
  position: relative;
  z-index: 2;
  display: block;
  width: 0.6em;
  height: 0.7em;
  overflow: hidden;
}
.reel {
  display: grid;
  gap: 0.12em;
  transition: transform 900ms var(--ease-in-out);
}
.is-new .reel {
  transform: translateY(-0.82em);
}
@media (prefers-reduced-motion: reduce) {
  .reel {
    transition: none;
  }
}
</style>
