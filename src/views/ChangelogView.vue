<script setup>
// 版本日誌：每一版改了什麼。內容直接讀 CHANGELOG.md（src/utils/changelog.js），不用另外維護
import { computed, ref } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { releases, currentVersion } from '@/utils/changelog'

const FIRST = 12
const showAll = ref(false)
const shown = computed(() => (showAll.value ? releases : releases.slice(0, FIRST)))
const updates = releases.filter((r) => r.n > 0 || !r.version.startsWith('v0.')).length
const fmt = (d) => d.replace(/^\d{4}-0?(\d+)-0?(\d+)$/, '$1/$2')
</script>

<template>
  <main class="page">
    <PageHero title="版本日誌">
      <p class="hero-lead">
        現在是 <strong class="num">{{ currentVersion }}</strong>，上線以來更新了 <strong class="num">{{ updates }}</strong> 次。每一版改了什麼都在這裡。
      </p>
    </PageHero>
    <div class="sheet">
      <section v-for="(r, i) in shown" :key="r.version" class="section rel" :aria-label="r.version">
        <div class="section-head">
          <h2 class="section-title">
            <span class="ver num">{{ r.version }}</span>
            <span v-if="r.title" class="rel-title">{{ r.title }}</span>
          </h2>
          <span class="rel-date num">
            <span v-if="i === 0" class="now">目前版本・</span>{{ r.n === 0 ? `${fmt(r.date)} 以前` : fmt(r.date) }}
          </span>
        </div>
        <ul class="rel-items">
          <li v-for="(item, j) in r.items" :key="j">
            <template v-for="(seg, k) in item" :key="k">
              <strong v-if="seg.t === 'b'">{{ seg.v }}</strong>
              <code v-else-if="seg.t === 'code'">{{ seg.v }}</code>
              <template v-else>{{ seg.v }}</template>
            </template>
          </li>
        </ul>
      </section>
      <div v-if="!showAll && releases.length > FIRST" class="more">
        <button type="button" class="btn btn--ghost" @click="showAll = true">看更早的 {{ releases.length - FIRST }} 版</button>
      </div>
    </div>
  </main>
</template>

<style scoped>
.rel .section-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}
.ver {
  font-family: var(--font-mono);
  font-weight: 700;
}
.rel-title {
  font-weight: 700;
}
.rel-date {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.now {
  color: var(--brand);
  font-weight: 700;
}
.rel-items {
  display: grid;
  gap: 8px;
  max-width: 820px;
  margin: 10px 0 0;
  padding-left: 1.2em;
  line-height: 1.7;
  color: var(--ink-2);
}
.rel-items strong {
  color: var(--ink);
}
.rel-items code {
  font-family: var(--font-mono);
  font-size: 0.85em;
  word-break: break-all;
}
.more {
  display: flex;
  justify-content: center;
  margin: 32px 0 8px;
}
</style>
