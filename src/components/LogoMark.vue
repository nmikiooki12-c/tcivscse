<script setup>
// 科網的標誌（只取原稿中間的白色圖形，不含紫色底）。顏色跟著文字色（currentColor），
// 放在哪裡就自動配合那裡的顏色。原稿：設計檔 11111.svg（1000×1000），這裡裁成圖形本身的正方形範圍。
// 聖誕節期間（src/constants/seasons.js）標誌戴一頂像素聖誕帽，會輕輕晃（減少動態效果開著時停在第一格）。
// 帽子是 public/images/xmas-hat.png：9 格橫排的動畫格，每格 180×160。不想戴帽子的地方傳 :hat="false"。
import { xmasOn } from '@/constants/seasons'

defineProps({
  size: { type: [Number, String], default: 24 },
  hat: { type: Boolean, default: true }
})
</script>

<template>
  <span v-if="hat && xmasOn" class="logo-mark has-hat" :style="{ width: `${size}px`, height: `${size}px` }">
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
      <g transform="matrix(0.871502,0,0,0.871502,91.765511,81.455014)"><path d="M482.803,715.272C482.803,715.272 521.611,568.825 484.099,557.776C473.404,554.626 444.341,555.536 423.409,554.655C312.982,550.008 414.368,364.385 478.326,356.452C206.318,517.568 223.046,262.215 440.649,120.27C416.806,154.134 381.258,245.016 420.712,284.775C440.966,305.185 534.486,284.212 557.809,278.434C695.143,244.415 669.953,249.373 573.07,336.829C485.946,415.476 554.875,454.982 619.482,460.4C646.62,462.676 670.617,499.111 657.234,531.336C623.127,613.461 482.803,715.272 482.803,715.272Z"/></g><g transform="matrix(0.871502,0,0,0.871502,87.93938,78.91511)"><circle cx="504.39" cy="807.194" r="35.964"/></g>
    </svg>
    <span class="hat" aria-hidden="true"><span class="hat-strip"></span></span>
  </span>
  <svg
    v-else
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
    <g transform="matrix(0.871502,0,0,0.871502,91.765511,81.455014)"><path d="M482.803,715.272C482.803,715.272 521.611,568.825 484.099,557.776C473.404,554.626 444.341,555.536 423.409,554.655C312.982,550.008 414.368,364.385 478.326,356.452C206.318,517.568 223.046,262.215 440.649,120.27C416.806,154.134 381.258,245.016 420.712,284.775C440.966,305.185 534.486,284.212 557.809,278.434C695.143,244.415 669.953,249.373 573.07,336.829C485.946,415.476 554.875,454.982 619.482,460.4C646.62,462.676 670.617,499.111 657.234,531.336C623.127,613.461 482.803,715.272 482.803,715.272Z"/></g><g transform="matrix(0.871502,0,0,0.871502,87.93938,78.91511)"><circle cx="504.39" cy="807.194" r="35.964"/></g>
  </svg>
</template>

<style scoped>
.logo-mark.has-hat {
  position: relative;
  display: inline-block;
  line-height: 0;
  vertical-align: middle;
  flex: none;
}
.logo-mark.has-hat > svg {
  display: block;
}
/* 帽子一格是 180×160，畫面上寬是標誌的 75%；帽簷落在標誌上緣，帽尖朝左上 */
.hat {
  position: absolute;
  left: 12%;
  top: -37%;
  width: 75%;
  aspect-ratio: 180 / 160;
  overflow: hidden;
  pointer-events: none;
}
.hat-strip {
  display: block;
  width: 900%;
  height: 100%;
  background: url('/images/xmas-hat.png') 0 0 / 100% 100% no-repeat;
  animation: hat-wiggle 1.62s steps(9) infinite;
}
@keyframes hat-wiggle {
  to {
    transform: translateX(-100%);
  }
}
/* 減少動態效果（系統設定或「我的帳號」裡的開關）：停在第一格 */
@media (prefers-reduced-motion: reduce) {
  .hat-strip {
    animation: none;
  }
}
:root[data-motion='reduce'] .hat-strip {
  animation: none;
}
</style>
