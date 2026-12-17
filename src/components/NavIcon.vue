<script setup>
// 側邊欄的 icon：跟全站同一套（src/constants/icons.js），只有線條，不填色；目前這頁靠淡紫鏡片標示
import { ICONS } from '@/constants/icons'
defineProps({ name: { type: String, required: true }, size: { type: [Number, String], default: 24 } })
</script>

<template>
  <svg
    class="nav-ico"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="ICONS[name]" />
  </svg>
</template>

<style scoped>
.nav-ico {
  flex: none;
  overflow: visible;
}
</style>
