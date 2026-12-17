<script setup>
// 「我的帳號」裡的彩蛋收集進度：找到第一個之後才出現（沒找到的人不會知道有彩蛋）。
// 一格一個彩蛋，找到的顯示名字，沒找到的是問號；提示一律叫人去首頁的終端機打 eggs hint。
import { computed } from 'vue'
import { EGGS, found } from '@/eggs'

const list = computed(() => EGGS.map((e, i) => ({ ...e, no: i + 1, got: !!found.value[e.id] })))
const count = computed(() => list.value.filter((e) => e.got).length)
</script>

<template>
  <section v-if="count" class="glass gcard eggs" aria-labelledby="eggs-title">
    <div class="gcard-head">
      <h2 id="eggs-title" class="gcard-title">彩蛋</h2>
      <span class="gcard-note">找到 <b class="num">{{ count }}</b>／{{ list.length }}</span>
    </div>
    <div class="bar" role="progressbar" :aria-valuenow="count" aria-valuemin="0" :aria-valuemax="list.length">
      <span :style="{ transform: `scaleX(${count / list.length})` }" />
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
.gcard-note b {
  color: var(--brand);
}
.bar {
  height: 8px;
  border-radius: 999px;
  background: var(--surface-2);
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--brand);
  transform-origin: left;
  transition: transform 600ms var(--ease-out);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 10px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
.grid li {
  display: grid;
  gap: 4px;
  padding: 12px;
  border-radius: 18px;
  border: 1.5px dashed var(--line-strong);
  color: var(--ink-3);
}
.grid li.got {
  border: 1px solid var(--glass-border);
  background: var(--brand-soft);
  color: var(--ink);
}
.no {
  font-size: 0.75rem;
}
.got .no {
  color: var(--brand);
  font-weight: 700;
}
.name {
  font-size: 0.875rem;
  font-weight: 600;
}
.hint {
  margin: 14px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.hint a {
  color: var(--brand);
  font-weight: 600;
}
@media (prefers-reduced-motion: reduce) {
  .bar span {
    transition: none;
  }
}
</style>
