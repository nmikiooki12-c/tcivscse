<script setup>
// 水溝釣魚 /play/fish：左邊水溝，右邊是紀錄和圖鑑（手機在下面）。不用登入，存檔只在這台裝置（src/play/fishStore.js）。
import { computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import FishPond from '@/components/play/FishPond.vue'
import GameBook from '@/components/play/GameBook.vue'
import GameNav from '@/components/play/GameNav.vue'
import '@/play/fishArt'
import { BOOK, BONE, MISSING, ODDS, SPOTS, THINGS, found } from '@/play/fish'
import { fish } from '@/play/fishStore'

const at = (k) => THINGS.filter((t) => k.some((i) => t.id in SPOTS[i].items))
const near = at([0, 1])
const GROUPS = [
  { name: '丟近一點', list: near },
  { name: '丟遠一點', list: at([2, 3]).filter((t) => !near.includes(t)) },
  { name: '怪東西', list: [...ODDS, BONE, MISSING] }
]
const ALL = BOOK.length + 1 // 右腳的藍白拖也算一格，永遠差它
const have = computed(() => found(fish))
</script>

<template>
  <main class="page gm-page">
    <PageHero title="水溝釣魚">
      <p class="hero-lead">在學校旁邊的水溝釣魚。釣得到東西，通常不是魚。</p>
      <GameNav />
    </PageHero>

    <div class="sheet">
      <div class="play-grid">
        <FishPond />

        <div class="gstack">
          <section class="glass gcard" aria-labelledby="fish-mine">
            <h2 id="fish-mine" class="gcard-title">你的水桶</h2>
            <p class="best num"><b>{{ fish.total }}</b><span>次</span></p>
            <p class="best-note">可以吃的：沒有</p>
            <dl class="stats">
              <div><dt>拉太早</dt><dd class="num">{{ fish.early }}</dd></div>
              <div><dt>餵了貓</dt><dd class="num">{{ fish.fed }}</dd></div>
              <div><dt>圖鑑</dt><dd class="num">{{ have }}/{{ ALL }}</dd></div>
            </dl>
          </section>

          <GameBook :groups="GROUPS" :book="fish.book" verb="釣" empty="釣到的會出現在這裡" :note="have === BOOK.length ? '只差右腳的藍白拖，它不在這條水溝' : `還有 ${ALL - have} 種沒釣過`" />
        </div>
      </div>
      <p class="foot-note">紀錄只存在這台裝置，不用登入，也不會上傳。真的水溝不要靠近，下雨天更不要。</p>
    </div>
  </main>
</template>
