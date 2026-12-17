<script setup>
// 使用條款（內容在 src/constants/terms.js，新帳號第一次登入要勾選同意：src/components/TermsAsk.vue）
import PageHero from '@/components/PageHero.vue'
import { TERMS, TERMS_VERSION } from '@/constants/terms'
</script>

<template>
  <main class="page">
    <PageHero title="使用條款">
      <p class="hero-lead">第一次登入科網時要同意這些條款，才會建立帳號。</p>
    </PageHero>
    <div class="sheet">
      <section class="glass gcard" aria-label="條款內容">
        <div class="gcard-head"><h2 class="gcard-title">條款內容</h2></div>
        <ol class="terms">
          <li v-for="(t, i) in TERMS" :key="i">{{ t }}</li>
        </ol>
        <p class="muted version num">版本 {{ TERMS_VERSION }}</p>
      </section>
    </div>
  </main>
</template>

<style scoped>
.terms {
  display: grid;
  gap: 12px;
  max-width: 760px;
  margin: 0;
  padding-left: 1.4em;
  line-height: 1.75;
}
.version {
  margin-top: 16px;
  font-size: 0.8125rem;
}
</style>
