<script setup>
// 全站的 icon：形狀在 src/constants/icons.js（一筆線＋一顆點）。
// 第一次出現時線條會「畫」出來、點再落下；滑過連結時再來一次（動畫在 base.css 的 .app-icon）。
import { DOTS, ICONS } from '@/constants/icons'
defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 24 }
})
</script>

<template>
  <svg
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
    class="app-icon"
  >
    <!-- pathLength=1：讓「畫出來」的動畫不用管每條線多長 -->
    <path :d="ICONS[name]" pathLength="1" />
    <circle v-for="(d, i) in DOTS[name]" :key="i" class="ico-dot" :cx="d[0]" :cy="d[1]" :r="d[2]" />
  </svg>
</template>
