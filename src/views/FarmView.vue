<script setup>
// 資訊科農場 /play/farm：左邊種田，右邊是收成和圖鑑（手機在下面）。不用登入，存檔只在這台裝置（src/play/farmStore.js）。
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import FarmRack from '@/components/play/FarmRack.vue'
import GameNav from '@/components/play/GameNav.vue'
import PixelArt from '@/components/play/PixelArt.vue'
import { BOOK, CROPS, HYBRIDS, MOUSE, ODDS, found } from '@/play/farm'
import { farm } from '@/play/farmStore'

const GROUPS = [
  { name: '作物', list: CROPS },
  { name: '怪作物', list: ODDS },
  { name: '合併出來的', list: [...HYBRIDS, MOUSE] }
]
const route = useRoute()
const have = computed(() => found(farm))
const picked = ref('')
const entry = computed(() => BOOK.find((b) => b.id === picked.value && farm.book[b.id]) ?? null)
</script>

<template>
  <main class="page">
    <PageHero title="資訊科農場">
      <p class="hero-lead">在機房種田。關掉網頁也會繼續長，種出來的東西沒有用。</p>
      <GameNav />
    </PageHero>

    <div class="sheet">
      <!-- 同學分享的「在我電腦上會動的花」：到了別人的電腦就是枯的 -->
      <section v-if="route.query.flower" class="gift" aria-labelledby="farm-gift">
        <span class="gift-art"><PixelArt name="wilted" /></span>
        <div>
          <h2 id="farm-gift">同學分享了一朵會動的花</h2>
          <p>看起來是枯的，但是在對方的電腦上明明會動。</p>
        </div>
      </section>

      <div class="play-grid">
        <FarmRack />

        <div class="gstack">
          <section class="glass gcard" aria-labelledby="farm-mine">
            <h2 id="farm-mine" class="gcard-title">你的收成</h2>
            <p class="best num"><b>{{ farm.total }}</b><span>次</span></p>
            <p class="best-note">可以換的東西：沒有</p>
            <dl class="stats">
              <div><dt>抓到的蟲</dt><dd class="num">{{ farm.bugs }}</dd></div>
              <div><dt>摸了貓</dt><dd class="num">{{ farm.pets }}</dd></div>
              <div><dt>圖鑑</dt><dd class="num">{{ have }}/{{ BOOK.length }}</dd></div>
            </dl>
          </section>

          <section class="glass gcard" aria-labelledby="farm-book">
            <h2 id="farm-book" class="gcard-title">圖鑑</h2>
            <p class="book-note num">{{ have === BOOK.length ? '全部收齊了，沒有獎品' : `還有 ${BOOK.length - have} 種沒收過` }}</p>
            <template v-for="g in GROUPS" :key="g.name">
              <h3 class="book-group">{{ g.name }}</h3>
              <ul class="book">
                <li v-for="b in g.list" :key="b.id">
                  <button type="button" class="leaf" :class="{ 'is-new': !farm.book[b.id] }" :disabled="!farm.book[b.id]" :aria-pressed="picked === b.id" :aria-label="farm.book[b.id] ? b.name : '還沒收過'" @click="picked = b.id">
                    <PixelArt v-if="farm.book[b.id]" :name="b.id" />
                    <span v-else aria-hidden="true">?</span>
                  </button>
                </li>
              </ul>
            </template>
            <div class="book-text" role="status">
              <template v-if="entry">
                <b>{{ entry.name }}</b>
                <span class="num">{{ `收過 ${farm.book[entry.id]} 次` }}</span>
                <p>{{ entry.desc }}</p>
              </template>
              <p v-else>{{ have ? '點一格看說明' : '收成過的會出現在這裡' }}</p>
            </div>
          </section>
        </div>
      </div>
      <p class="foot-note">農場只存在這台裝置，不用登入，也不會上傳。清除瀏覽器資料就會不見。</p>
    </div>
  </main>
</template>

<style scoped>
.play-grid {
  display: grid;
  gap: 16px;
}
.play-grid > * {
  min-width: 0;
}
@media (min-width: 900px) {
  .play-grid {
    grid-template-columns: minmax(0, 1fr) 320px;
    align-items: start;
  }
}
.gift {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}
.gift-art {
  flex: none;
  width: 72px;
  padding: 8px;
  border-radius: 14px;
  background: var(--farm-cabinet);
}
.gift h2 {
  margin: 0;
  font-size: 1.125rem;
}
.gift p {
  margin: 4px 0 0;
  color: var(--ink-2);
}
.best {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin: 10px 0 0;
  line-height: 1;
}
.best b {
  font-size: 4rem;
  letter-spacing: -0.04em;
}
.best span {
  font-weight: 700;
}
.best-note,
.book-note,
.foot-note {
  margin: 8px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.foot-note {
  margin-top: 16px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin: 18px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--line-strong);
}
.stats dt {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.stats dd {
  margin: 2px 0 0;
  font-size: 1.375rem;
  font-weight: 700;
}
.book {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.book-group {
  margin: 14px 0 0;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-2);
}
.leaf {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1;
  padding: 10%;
  border: 0;
  border-radius: 10px;
  background: var(--farm-cabinet);
  color: var(--farm-ink-2);
  font: inherit;
  font-weight: 700;
}
.leaf.is-new {
  background: none;
  color: var(--ink-3);
  box-shadow: inset 0 0 0 1px var(--line-strong);
}
.leaf[aria-pressed='true'] {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}
.book-text {
  display: grid;
  grid-template-columns: 1fr auto;
  align-content: start;
  gap: 2px 10px;
  min-height: 76px;
  margin-top: 14px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.book-text b {
  font-size: 1rem;
  color: var(--ink);
}
.book-text p {
  grid-column: 1 / -1;
  margin: 0;
}
</style>
