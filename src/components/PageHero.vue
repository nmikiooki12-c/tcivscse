<script setup>
// 每頁上方的報頭：小字（科名／頁名）、大標題、一句結論（預設插槽）
// 標題進場時會「解碼」：先是亂碼，再一個字一個字變成真正的標題（v-scramble）
defineProps({
  title: { type: String, default: '' },
  eyebrow: { type: String, default: '台中高工資訊科' }
})
</script>

<template>
  <header class="hero">
    <div class="hero-inner">
      <div class="hero-top">
        <slot name="top"><p class="hero-eyebrow">{{ eyebrow }}</p></slot>
        <slot name="action" />
      </div>
      <h1 v-if="title" class="hero-title"><span v-scramble>{{ title }}</span></h1>
      <slot />
    </div>
  </header>
</template>
