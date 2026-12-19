<script setup>
// 每頁上方的報頭：大標題、一句結論（預設插槽）。要小字（例如「返回」）才放 top 插槽
// 刻意做得矮：一進來就看得到內容，不要先捲掉半個畫面
// 標題直接顯示（2026-12-15 拿掉「亂碼解碼」的特效）
import { formatFullDate } from '@/utils/date'
import { xmasOn } from '@/constants/xmas'
import XmasPill from '@/components/xmas/XmasPill.vue'
import XmasLights from '@/components/xmas/XmasLights.vue'

// 2026-12-17 新版 UI：每頁最上面一條等寬小字，左邊今天、右邊學年度（跟首頁同一條；手機版不顯示）
const now = new Date()
const y = now.getFullYear() - 1911
const m = now.getMonth() + 1
const term = m >= 8 ? `${y} 學年度上學期` : m === 1 ? `${y - 1} 學年度上學期` : `${y - 1} 學年度下學期`

defineProps({
  title: { type: String, default: '' },
  eyebrow: { type: String, default: '' }
})
</script>

<template>
  <header class="hero">
    <div class="hero-inner">
      <p class="page-meta num" aria-hidden="true"><span>{{ formatFullDate(now) }}</span><XmasPill v-if="xmasOn" /><span>{{ term }}</span></p>
      <!-- 聖誕版（12/23–12/25）：日期列下面一條燈串 -->
      <XmasLights v-if="xmasOn" class="hero-lights" />
      <div v-if="eyebrow || $slots.top || $slots.action" class="hero-top">
        <slot name="top"><p v-if="eyebrow" class="hero-eyebrow">{{ eyebrow }}</p></slot>
        <slot name="action" />
      </div>
      <h1 v-if="title" class="hero-title">{{ title }}</h1>
      <slot />
    </div>
  </header>
</template>
