<script setup>
// 導覽列（側邊欄、手機底部列、通知鈴鐺）的 icon：跟 AppIcon 同一套形狀，但不會自己「畫」出來
import { DOTS, ICONS } from '@/constants/icons'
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
    <circle v-for="(d, i) in DOTS[name]" :key="i" class="ico-dot" :cx="d[0]" :cy="d[1]" :r="d[2]" />
  </svg>
</template>

<style scoped>
.nav-ico {
  flex: none;
  overflow: visible;
}
</style>
