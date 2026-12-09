<script setup>
import PageHero from '@/components/PageHero.vue'
</script>

<template>
  <main class="page">
    <PageHero title="找不到這個頁面">
      <p class="hero-lead">網址可能打錯了，或是頁面已經移除。</p>
    </PageHero>
    <div class="sheet">
      <RouterLink to="/" class="btn">回首頁</RouterLink>
    </div>
  </main>
</template>
