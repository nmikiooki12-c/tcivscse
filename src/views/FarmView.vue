<script setup>
// 資訊科農場 /play/farm：左邊種田，右邊是收成和圖鑑（手機在下面）。不用登入，存檔只在這台裝置（src/play/farmStore.js）。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import FarmRack from '@/components/play/FarmRack.vue'
import GameBook from '@/components/play/GameBook.vue'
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
</script>

<template>
  <main class="page gm-page">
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

          <GameBook :groups="GROUPS" :book="farm.book" empty="收成過的會出現在這裡" :note="have === BOOK.length ? '全部收齊了，沒有獎品' : `還有 ${BOOK.length - have} 種沒收過`" />
        </div>
      </div>
      <p class="foot-note">農場只存在這台裝置，不用登入，也不會上傳。清除瀏覽器資料就會不見。</p>
    </div>
  </main>
</template>

<style scoped>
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
</style>
