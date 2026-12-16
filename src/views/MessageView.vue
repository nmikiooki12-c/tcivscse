<script setup>
// 想對科學會說的話 /message：給科學會的留言（2026-12-16 從科學會頁的分頁拿出來，自己一頁）。
// 內容在 src/components/council/CouncilMessages.vue；科幹收到通知（src/stores/notifications.js）。
import PageHero from '@/components/PageHero.vue'
import CouncilMessages from '@/components/council/CouncilMessages.vue'
</script>

<template>
  <main class="page">
    <PageHero title="想對科學會說的話">
      <p class="hero-lead">活動建議、想辦的事、哪裡可以更好，都可以寫。科幹會收到通知。</p>
    </PageHero>
    <div class="sheet">
      <section class="section" aria-label="留言">
        <CouncilMessages />
      </section>
    </div>
  </main>
</template>
