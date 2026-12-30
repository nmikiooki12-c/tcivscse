<script setup>
import { LOGO_PATH } from '@/constants/logo'

// 科網的標誌（只取原稿中間的白色圖形，不含紫色底）。顏色跟著文字色（currentColor），
// 放在哪裡就自動配合那裡的顏色。原稿：設計檔 11111.svg（1000×1000），這裡裁成圖形本身的正方形範圍。
defineProps({ size: { type: [Number, String], default: 24 } })
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="176 176 648 648"
    fill="currentColor"
    stroke="currentColor"
    stroke-width="9.56"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <g transform="matrix(0.871502,0,0,0.871502,91.765511,81.455014)"><path :d="LOGO_PATH" /></g><g transform="matrix(0.871502,0,0,0.871502,87.93938,78.91511)"><circle cx="504.39" cy="807.194" r="35.964"/></g>
  </svg>
</template>
