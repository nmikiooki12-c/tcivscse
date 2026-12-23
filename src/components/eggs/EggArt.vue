<script setup>
// 一顆玻璃蛋，裡面封著一個小東西（一種彩蛋一個）。沒找到的（got = false）是空的。
// gold：十二顆都找到之後合成的那顆金蛋。圖和順序在 src/eggs/box.js。
import { computed } from 'vue'
import { cellPosition } from '@/eggs/box'

const props = defineProps({
  id: { type: String, default: '' },
  got: { type: Boolean, default: true },
  gold: Boolean
})
const pos = computed(() => cellPosition(props.gold ? 'gold' : props.got ? props.id : 'none'))
</script>

<template>
  <span class="egg-art" :class="{ blank: !got }" :style="{ backgroundPosition: pos }" aria-hidden="true"></span>
</template>

<style scoped>
.egg-art {
  display: block;
  width: 100%;
  aspect-ratio: 200 / 256;
  background-image: var(--egg-box);
  background-size: 700% 200%;
}
.blank {
  opacity: 0.62;
}
</style>
