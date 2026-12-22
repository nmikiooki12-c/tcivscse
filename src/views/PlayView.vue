<script setup>
// 疊大樓 /play：左邊玩，右邊是班級排行、自己的紀錄和大樓外觀（手機在下面）。不用登入；
// 個人紀錄存在這台裝置（src/play/records.js），班級排行要自己打開才會上傳（src/play/board.js）。
import { computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import TowerGame from '@/components/play/TowerGame.vue'
import ClassBoard from '@/components/play/ClassBoard.vue'
import GameNav from '@/components/play/GameNav.vue'
import { SKINS, records, rollDay, saveRecords } from '@/play/records'
import { dayKey, lastMilestone } from '@/play/tower'
import { nowMs } from '@/constants/beta'

const today = dayKey(nowMs())
rollDay(today)

const dayBest = computed(() => (records.day === today ? records.dayBest : 0))
const reached = computed(() => lastMilestone(records.best))
const nextSkin = computed(() => SKINS.find((s) => s.need > records.total) ?? null)

function pick(s) {
  if (s.need > records.total) return
  records.skin = s.id
  saveRecords()
}
</script>

<template>
  <main class="page">
    <PageHero title="疊大樓">
      <p class="hero-lead">點一下放下樓板，對得越準就蓋得越高。每天換一棟新的，大家疊的都是同一棟。</p>
      <GameNav />
    </PageHero>

    <div class="sheet">
      <div class="play-grid">
        <TowerGame />

        <div class="gstack">
          <ClassBoard />

          <section class="glass gcard" aria-labelledby="play-mine">
            <h2 id="play-mine" class="gcard-title">你的紀錄</h2>
            <p class="best num"><b>{{ records.best }}</b><span>層</span></p>
            <p class="best-note num">{{ reached ? `最高紀錄，已經超過「${reached.name}」` : '最高紀錄' }}</p>
            <dl class="stats">
              <div><dt>今天最高</dt><dd class="num">{{ dayBest }}</dd></div>
              <div><dt>連續天數</dt><dd class="num">{{ records.streak }}</dd></div>
              <div><dt>總共蓋了</dt><dd class="num">{{ records.total }}</dd></div>
            </dl>
          </section>

          <section class="glass gcard" aria-labelledby="play-skins">
            <h2 id="play-skins" class="gcard-title">大樓外觀</h2>
            <p class="skin-note num">{{ nextSkin ? `再蓋 ${nextSkin.need - records.total} 層解鎖「${nextSkin.name}」` : '全部解鎖了' }}</p>
            <ul class="skins">
              <li v-for="s in SKINS" :key="s.id">
                <button type="button" class="skin" :disabled="s.need > records.total" :aria-pressed="records.skin === s.id" @click="pick(s)">
                  <b>{{ s.name }}</b>
                  <span class="num">{{ s.need > records.total ? `蓋滿 ${s.need} 層` : s.desc }}</span>
                </button>
              </li>
            </ul>
          </section>
        </div>
      </div>
      <p class="foot-note">個人紀錄只存在這台裝置。打開「算進班上」才會上傳今天最高的一局，公開的只有班級總和。</p>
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
.skin-note,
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
.skins {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.skins li + li {
  border-top: 1px solid var(--line);
}
.skin {
  display: grid;
  gap: 2px;
  width: 100%;
  min-height: 56px;
  align-content: center;
  padding: 8px 30px 8px 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  position: relative;
}
.skin span {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.skin:disabled b {
  color: var(--ink-3);
}
.skin[aria-pressed='true']::after {
  content: '';
  position: absolute;
  right: 6px;
  top: 50%;
  width: 7px;
  height: 13px;
  border: solid var(--ink);
  border-width: 0 2.5px 2.5px 0;
  transform: translateY(-65%) rotate(45deg);
}
</style>
