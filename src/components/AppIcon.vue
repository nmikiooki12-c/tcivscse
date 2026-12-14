<script setup>
// 科網自己的圖示（24×24），全站只用這一套，不另外裝 icon 套件。
//
// 設計規則（新增圖示也照這個畫）：
//   1. 線寬 1.6、方頭（square cap）、直角轉折：像刊物排版和終端機，不用圓滾滾的預設圖示風格
//   2. 大部分主要圖示有「一顆點」，取自科網 logo 下面那顆圓點：房子的門、行事曆的今天、公告的項目符號、
//      共學社群 < · > 中間那一點……。點平常是黑白，在「目前所在」的地方變紫色（紫色 = 目前所在，跟全站規則一樣）
//   3. 小工具圖示（箭頭、關閉、勾）沒有點，只有線
//   4. 出現時線條會被「畫」出來，滑過連結時再畫一次（見 base.css 的 .app-icon）
// 用法：<AppIcon name="calendar" />、<AppIcon name="calendar" active />（點變紫色）
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 24 },
  /** 目前所在：點變紫色 */
  active: { type: Boolean, default: false }
})

// d：線條；dot：[cx, cy, r]（那一顆點）
const ICONS = {
  // ---- 導覽 ----
  home: { d: 'M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5', dot: [12, 15, 1.9] },
  calendar: { d: 'M4 6h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4', dot: [15.5, 15.5, 1.9] },
  news: { d: 'M5.5 3.5h9l4 4v13h-13zM14.5 3.5v4h4M11 12.5h4.5M8.5 16h7', dot: [8.6, 12.5, 1.5] },
  council: {
    d: 'M9 5.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM3.5 20v-.5A5.5 5.5 0 0 1 9 14a5.5 5.5 0 0 1 5.5 5.5v.5M16.5 14.2a4.6 4.6 0 0 1 4 4.6V20',
    dot: [17, 8.5, 2]
  },
  sig: { d: 'M8 6.5 3 12l5 5.5M16 6.5l5 5.5-5 5.5', dot: [12, 12, 2] },
  user: { d: 'M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM5 20.5a7 7 0 0 1 14 0' },
  oj: { d: 'M3.5 5h17v14h-17zM7 9.5l3 2.5-3 2.5M12.5 14.5h4' },

  // ---- 選單、頁面 ----
  admin: { d: 'M12 3.5 19 6v5.5c0 4.4-2.9 7.5-7 9-4.1-1.5-7-4.6-7-9V6z', dot: [12, 11.5, 1.9] },
  logout: { d: 'M13.5 4.5h-9v15h9M10 12h10M16.5 8.5 20 12l-3.5 3.5' },
  awards: { d: 'M7.5 4h9v5a4.5 4.5 0 0 1-9 0zM7.5 6H4v1.5a3 3 0 0 0 3.5 3M16.5 6H20v1.5a3 3 0 0 1-3.5 3M12 13.5v3.5M8 20.5h8', dot: [12, 8.2, 1.4] },
  fees: { d: 'M3.5 7h17v13h-17zM3.5 7 15 4v3M14.5 13.5h6', dot: [16.6, 13.5, 1.5] },
  school: { d: 'M3.5 20.5h17M5.5 20.5v-10M18.5 20.5v-10M3 10.5l9-6 9 6M9.5 20.5v-5h5v5', dot: [12, 10, 1.5] },
  sprout: { d: 'M12 20.5v-8M12 12.5c0-4-3-6-7-6 0 4 3 6 7 6zM12 10.5c0-3 2.2-5 5.5-5 0 3.2-2.2 5-5.5 5' },
  teachers: { d: 'M3.5 4.5h17v11h-17zM8 20.5l4-5 4 5M12 15.5v-2', dot: [8, 8.5, 1.5] },
  link: { d: 'M10 14l4-4M8.6 11.4l-2 2a3 3 0 0 0 4.2 4.2l2-2M15.4 12.6l2-2a3 3 0 0 0-4.2-4.2l-2 2' },
  photo: { d: 'M3.5 5.5h17v13h-17zM3.5 15.5 8 11l4 4 2.5-2.5 6 6', dot: [15.5, 9.5, 1.6] },
  settings: { d: 'M4 7h8M16 7h4M4 12h3M11 12h9M4 17h11M19 17h1M14 5v4M9 10v4M17 15v4' },
  clock: { d: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5V12l3 2' },
  pin: { d: 'M8.5 3.5h7M10 3.5v6L7 13h10l-3-3.5v-6M12 13v7.5' },
  lock: { d: 'M5.5 10.5h13v10h-13zM8.5 10.5v-3a3.5 3.5 0 0 1 7 0v3', dot: [12, 15.5, 1.6] },
  list: { d: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h1M4.5 12h1M4.5 17.5h1' },
  grid: { d: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z' },
  search: { d: 'M10.5 4.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15 15l5 5' },

  // ---- 小工具（只有線） ----
  'chevron-left': { d: 'M14.5 6 8.5 12l6 6' },
  'chevron-right': { d: 'M9.5 6l6 6-6 6' },
  'chevron-down': { d: 'M6 9.5l6 6 6-6' },
  'arrow-right': { d: 'M4.5 12h14M13 6.5l5.5 5.5-5.5 5.5' },
  'arrow-left': { d: 'M19.5 12h-14M11 6.5 5.5 12l5.5 5.5' },
  'arrow-up': { d: 'M12 19.5v-14M6.5 11 12 5.5l5.5 5.5' },
  external: { d: 'M7 17 17 7M9 7h8v8' },
  close: { d: 'M6.5 6.5l11 11M17.5 6.5l-11 11' },
  plus: { d: 'M12 5v14M5 12h14' },
  check: { d: 'M5 12.5l4.5 4.5L19 7.5' },
  megaphone: { d: 'M3.5 10v4h3l6 4.5v-13l-6 4.5zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11' }
}

const icon = computed(() => ICONS[props.name] ?? ICONS.plus)
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="square"
    stroke-linejoin="miter"
    stroke-miterlimit="2"
    aria-hidden="true"
    focusable="false"
    class="app-icon"
    :class="{ 'is-active': active }"
  >
    <!-- pathLength=1：讓「畫出來」的動畫不用管每條線多長（見 base.css 的 .app-icon） -->
    <path :d="icon.d" pathLength="1" />
    <circle v-if="icon.dot" class="app-icon-dot" :cx="icon.dot[0]" :cy="icon.dot[1]" :r="icon.dot[2]" />
  </svg>
</template>
