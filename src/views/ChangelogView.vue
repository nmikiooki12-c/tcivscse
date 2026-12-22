<script setup>
// 版本日誌：每一版改了什麼。內容直接讀 CHANGELOG.md（src/utils/changelog.js），不用另外維護。
// 每一版有自己的錨點（/changelog#v0.59.0），可以直接分享某一版。
// 正式上線（OPEN_AT）以後只列 v1.0.0 起的正式版；內部測試的 v0.x 不列細節，改附「內測更新日誌」PDF
// （public/docs/beta-changelog.pdf，LaTeX 原始檔 docs/beta-changelog/，npm run beta-pdf 重做）。
import { computed, ref } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { publicReleases as releases, currentVersion } from '@/utils/changelog'
import { SOURCE_URL } from '@/constants/source'
import AppIcon from '@/components/AppIcon.vue'
import { isOpen } from '@/constants/beta'

const BETA_PDF = '/docs/beta-changelog.pdf'
const launched = isOpen()
const beta = releases.filter((r) => r.version.startsWith('v0.'))
const betaUpdates = beta.filter((r) => r.n > 0).length
const list = launched ? releases.filter((r) => !r.version.startsWith('v0.')) : releases

const FIRST = 12
const showAll = ref(false)
const shown = computed(() => (showAll.value ? list : list.slice(0, FIRST)))
const updates = list.filter((r) => r.n > 0 || !r.version.startsWith('v0.')).length
const fmt = (d) => d.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1 年 $2 月 $3 日')
</script>

<template>
  <main class="page">
    <PageHero title="版本日誌">
      <p class="hero-lead">
        <template v-if="launched">目前版本 <strong class="num">{{ currentVersion }}</strong>。正式上線後每一版改了什麼、哪天發布，都記在這裡；內部測試期間的更新整理在「內測更新日誌」。</template>
        <template v-else>目前版本 <strong class="num">{{ currentVersion }}</strong>，到現在一共更新了 <strong class="num">{{ updates }}</strong> 次。每一版改了什麼、哪天發布，都記在這裡。</template>
      </p>
      <p class="scheme">版本號是「主版本.次版本.修正」：大改版加主版本，加新功能或改畫面加次版本，只修小問題加修正。</p>
    </PageHero>
    <div class="sheet">
      <section class="glass gcard credits" aria-label="誰做的">
        <p class="credits-text">本科網由台中高工資訊科學會 架設維護管理及開發，Claude 協作及開發，本科網與OJ隸屬不同作者</p>
        <a :href="SOURCE_URL" target="_blank" rel="noopener" class="src-btn">
          <!-- GitHub 官方 Octocat 標誌（實心，跟著按鈕的字色） -->
          <svg class="gh-mark" width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
          <span>看原始碼</span>
          <span class="src-host">GitHub ↗</span>
        </a>
      </section>
      <section v-for="(r, i) in shown" :id="r.version" :key="r.version" class="glass gcard rel" :aria-label="r.version">
        <div class="rel-head">
          <p class="rel-meta num">
            <span class="ver">{{ r.version }}</span>
            <span v-if="i === 0" class="now">{{ r.version === currentVersion ? '目前版本' : '最新' }}</span>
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
      <section v-if="launched" id="beta" class="glass gcard betadoc" aria-label="內測更新日誌">
        <div class="betadoc-text">
          <p class="betadoc-kicker num">v0.x・內部測試</p>
          <h2 class="rel-title">內測更新日誌</h2>
          <p class="betadoc-lead">內部測試期間的 <strong class="num">{{ betaUpdates }}</strong> 次更新，整理成一份正式文件（PDF，黑白可列印）。</p>
        </div>
        <a :href="BETA_PDF" target="_blank" rel="noopener" class="src-btn">
          <AppIcon name="book" :size="18" />
          <span>開啟 PDF</span>
        </a>
      </section>
      <div v-if="!showAll && list.length > FIRST" class="more">
        <button type="button" class="btn btn--ghost" @click="showAll = true">看更早的 {{ list.length - FIRST }} 版</button>
      </div>
    </div>
  </main>
</template>

<style scoped>
/* 內測更新日誌：一句說明＋一顆開 PDF 的按鈕，跟上面原始碼那塊同一套 */
.betadoc {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px 24px;
}
.betadoc-text {
  flex: 1 1 320px;
}
.betadoc-kicker {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.betadoc-lead {
  margin: 6px 0 0;
  line-height: 1.7;
  color: var(--ink-2);
}
/* 誰做的＋原始碼：放在版本列表上面，一句話加一顆按鈕 */
.credits {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px 24px;
}
.credits-text {
  flex: 1 1 320px;
  margin: 0;
  line-height: 1.7;
  color: var(--ink);
}
.gh-mark { flex: none; display: block; }
.src-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 999px;
  background: var(--ink);
  color: var(--bg);
  font-weight: 700;
  text-decoration: none;
  transition: transform 160ms var(--ease-out);
}
.src-btn:active {
  transform: var(--glass-press);
}
.src-host {
  font-weight: 500;
  opacity: 0.7;
}
.scheme {
  margin: 8px 0 0;
  font-size: 0.8125rem;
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
