<script setup>
// 每頁上方的紫色頁首：小標、頁名、一句結論（預設插槽）
// 背景的網格和光暈會跟著滑鼠移動（v-spotlight）
// 標題有 view-transition-name，換頁時會從上一頁標題的位置接續過來
defineProps({
  title: { type: String, default: '' },
  eyebrow: { type: String, default: '台中高工資訊科' }
})
</script>

<template>
  <header v-spotlight class="hero">
    <span class="hero-orb hero-orb--a" aria-hidden="true"></span>
    <span class="hero-orb hero-orb--b" aria-hidden="true"></span>
    <div class="hero-inner">
      <div class="hero-top">
        <slot name="top"><p class="hero-eyebrow">{{ eyebrow }}</p></slot>
        <slot name="action" />
      </div>
      <h1 v-if="title" class="hero-title page-title"><span>{{ title }}</span></h1>
      <slot />
    </div>
  </header>
</template>
