<script setup>
// 「我的帳號」裡的彩蛋收集進度：找到第一個之後才出現（沒找到的人不會知道有彩蛋）。
// 一格一個彩蛋，找到的顯示名字，沒找到的是問號；提示一律叫人去首頁的終端機打 eggs hint。
import { computed } from 'vue'
import { EGGS, found } from '@/eggs'

const list = computed(() => EGGS.map((e, i) => ({ ...e, no: i + 1, got: !!found.value[e.id] })))
const count = computed(() => list.value.filter((e) => e.got).length)
</script>

<template>
  <section v-if="count" class="section eggs" aria-labelledby="eggs-title">
    <div class="section-head">
      <h2 id="eggs-title" class="section-title">彩蛋</h2>
      <span class="muted head-note">找到 {{ count }}／{{ list.length }}</span>
    </div>
    <ol class="grid">
      <li v-for="e in list" :key="e.id" :class="{ got: e.got }">
        <span class="no num">{{ String(e.no).padStart(2, '0') }}</span>
        <span class="name">{{ e.got ? e.name : '？' }}</span>
      </li>
    </ol>
    <p v-if="count < list.length" class="hint">
      還有 {{ list.length - count }} 個沒找到。到首頁的<RouterLink :to="{ path: '/', hash: '#terminal' }">終端機</RouterLink>打 <code>eggs hint</code>，會給你一個提示。
    </p>
    <p v-else class="hint">全部找到了。</p>
  </section>
</template>

<style scoped>
.eggs {
  max-width: 640px;
}
.head-note {
  font-size: 0.8125rem;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
  gap: 0;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}
.grid li {
  display: grid;
  gap: 2px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line);
  color: var(--ink-3);
}
.grid li.got {
  color: var(--ink);
}
.no {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.got .no {
  color: var(--brand);
  font-weight: 700;
}
.name {
  font-size: 0.9375rem;
  font-weight: 600;
}
.hint {
  margin: 12px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.hint a {
  color: var(--brand);
  font-weight: 600;
}
</style>
