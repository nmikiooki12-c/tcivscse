<script setup>
// 一座獎座的圖：玻璃是先算好的圖（冠軍紫色、第 2、3 名透明，白底、黑底各一張），底座上的字是真的字，後台改了成績就跟著變。
import { computed } from 'vue'
import { CROP, FACE, plinthText } from './data'

const props = defineProps({ item: { type: Object, required: true }, small: Boolean })
const lines = computed(() => plinthText(props.item).slice(0, props.small ? 1 : 3)) // 小的只寫名次
const src = (m) => `/images/awards/${props.item.rank === 1 ? 'champion' : 'clear'}-${m}${props.small ? '-s' : ''}.webp`
</script>

<template>
  <span class="trophy-art" aria-hidden="true">
    <img v-for="m in ['light', 'dark']" :key="m" :class="`on-${m}`" :src="src(m)" width="839" height="972" loading="lazy" alt="" draggable="false" />
    <svg :viewBox="`0 0 ${CROP.w} ${CROP.h}`" data-no-i18n>
      <g :transform="`matrix(${FACE})`">
        <text v-for="l in lines" :key="l.y" :x="l.x" :y="l.y" :font-size="l.size" :class="{ bold: l.bold }">{{ l.text }}</text>
      </g>
    </svg>
  </span>
</template>

<style scoped>
.trophy-art {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 296 / 470;
  pointer-events: none;
}
/* 圖比獎座大一圈，留給影子和落在地上的光 */
img {
  position: absolute;
  top: -2%;
  left: -18%;
  width: 148%;
  max-width: none;
  height: 108%;
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.on-dark,
:root[data-theme='dark'] .on-light {
  display: none;
}
:root[data-theme='dark'] .on-dark {
  display: block;
}
text {
  fill: #ffffff;
  font-weight: 500;
}
.bold {
  font-weight: 700;
}
</style>
