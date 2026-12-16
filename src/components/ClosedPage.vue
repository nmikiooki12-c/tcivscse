<script setup>
// 後台「網站開關」關掉的頁面：一般人看到這頁（管理員照常看得到原本的頁面）。
import PageHero from '@/components/PageHero.vue'
</script>

<template>
  <main class="page">
    <PageHero title="這頁暫時關閉">
      <p class="hero-lead">科學會正在整理這一頁，整理好就會打開。其他頁面都能照常用。</p>
    </PageHero>
    <div class="sheet">
      <RouterLink to="/" class="btn">回首頁</RouterLink>
    </div>
  </main>
</template>
