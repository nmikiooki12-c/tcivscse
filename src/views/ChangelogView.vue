<script setup>
// 版本日誌：每一版改了什麼。內容直接讀 CHANGELOG.md（src/utils/changelog.js），不用另外維護。
// 每一版有自己的錨點（/changelog#v0.59.0），可以直接分享某一版。
import { computed, ref } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { releases, currentVersion } from '@/utils/changelog'

const FIRST = 12
const showAll = ref(false)
const shown = computed(() => (showAll.value ? releases : releases.slice(0, FIRST)))
const updates = releases.filter((r) => r.n > 0 || !r.version.startsWith('v0.')).length
const fmt = (d) => d.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1 年 $2 月 $3 日')
</script>

<template>
  <main class="page">
    <PageHero title="版本日誌">
      <p class="hero-lead">
        目前版本 <strong class="num">{{ currentVersion }}</strong>，到現在一共更新了 <strong class="num">{{ updates }}</strong> 次。每一版改了什麼、哪天發布，都記在這裡。
      </p>
      <p class="scheme">版本號是「主版本.次版本.修正」：大改版加主版本，加新功能或改畫面加次版本，只修小問題加修正。</p>
      <p class="credit">本科網由台中高工資訊科科學會開發、架設、管理與維護，程式開發與協作由 Claude 負責。解題系統（OJ）與本科網的架設者、管理者不同，由另一組製作、架設在不同的機器上。</p>
    </PageHero>
    <div class="sheet">
      <section v-for="(r, i) in shown" :id="r.version" :key="r.version" class="glass gcard rel" :aria-label="r.version">
        <div class="rel-head">
          <p class="rel-meta num">
            <span class="ver">{{ r.version }}</span>
            <span v-if="i === 0" class="now">目前版本</span>
            <span class="rel-date">{{ r.n === 0 ? `${fmt(r.date)}以前` : `${fmt(r.date)}發布` }}</span>
          </p>
          <h2 v-if="r.title" class="rel-title">{{ r.title }}</h2>
        </div>
        <ul class="rel-items">
          <li v-for="(item, j) in r.items" :key="j">
            <span v-if="item.kind" class="kind" :class="`kind--${item.kind}`">{{ item.kind }}</span>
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
.scheme {
  margin: 8px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.credit {
  max-width: 60ch;
  margin: 12px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--line);
  font-size: 0.8125rem;
  line-height: 1.7;
  color: var(--ink-3);
}
.rel {
  scroll-margin-top: 80px;
}
.rel-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.ver {
  font-family: var(--font-mono);
  font-weight: 700;
  color: var(--ink);
}
.now {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--brand);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
}
.rel-title {
  margin: 6px 0 0;
  font-size: 1.125rem;
  font-weight: 700;
  line-height: 1.45;
  text-wrap: balance;
}
.kind {
  display: inline-block;
  margin-right: 8px;
  padding: 0 6px;
  border: 1px solid var(--line);
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.6;
  color: var(--ink-2);
  vertical-align: 1px;
}
.kind--新增 {
  border-color: transparent;
  background: color-mix(in srgb, var(--brand) 14%, transparent);
  color: var(--brand);
}
.kind--修正 {
  border-color: transparent;
  background: color-mix(in srgb, #e5484d 12%, transparent);
  color: #c2272d;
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
