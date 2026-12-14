<script setup>
// 每頁上方的報頭：大標題、一句結論（預設插槽）。要小字（例如「返回」）才放 top 插槽
// 刻意做得矮：一進來就看得到內容，不要先捲掉半個畫面
// 標題進場時會「解碼」：先是亂碼，再一個字一個字變成真正的標題（v-scramble）
defineProps({
  title: { type: String, default: '' },
  eyebrow: { type: String, default: '' }
})
</script>

<template>
  <header class="hero">
    <div class="hero-inner">
      <div v-if="eyebrow || $slots.top || $slots.action" class="hero-top">
        <slot name="top"><p v-if="eyebrow" class="hero-eyebrow">{{ eyebrow }}</p></slot>
        <slot name="action" />
      </div>
      <h1 v-if="title" class="hero-title"><span v-scramble>{{ title }}</span></h1>
      <slot />
    </div>
  </header>
</template>
