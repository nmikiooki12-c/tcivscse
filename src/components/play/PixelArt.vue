<script setup>
// 一張像素圖（src/play/farmArt.js）。大小跟著外層，旁邊都有文字，所以報讀器不用念
import { computed } from 'vue'
import { pathsOf } from '@/play/farmArt'

const props = defineProps({ name: { type: String, required: true }, holes: { type: Boolean, default: false } })
const art = computed(() => pathsOf(props.name, props.holes))
</script>

<template>
  <svg class="px" :viewBox="`0 0 ${art.w} ${art.h}`" shape-rendering="crispEdges" aria-hidden="true">
    <path v-for="p in art.paths" :key="p.ink" :d="p.path" :style="{ fill: p.ink }" />
  </svg>
</template>

<style scoped>
.px {
  display: block;
  width: 100%;
  height: auto;
}
</style>
