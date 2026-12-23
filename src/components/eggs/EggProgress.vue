<script setup>
// 「我的帳號」裡的彩蛋收集進度：找到第一個之後才出現（沒找到的人不會知道有彩蛋）。
// 就是找到彩蛋時的那盒蛋：一格一顆，沒找到的是空的；遊戲的蛋點了再玩。提示一律叫人去首頁的終端機打 eggs hint。
// 十二顆都找到：可以再看一次結局、存紀念卡。
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { EGGS, found, setTermMode, termMode } from '@/eggs'
import { launch } from '@/eggs/portal'
import EggArt from './EggArt.vue'
import LeaderBoard from './LeaderBoard.vue'
import { BOARDS, canSee } from '@/stores/scores'

const router = useRouter()
// 找到過的遊戲可以直接從這裡再玩，不用再走一次隱藏的入口：蛋跳起來，變成那個遊戲裡的東西
const ending = () => window.dispatchEvent(new Event('egg-finale'))
const PLAY = {
  snake: (egg) => window.dispatchEvent(new CustomEvent('snake-egg', { detail: { from: egg } })),
  merge: (egg) => launch(() => router.push('/council?play=merge'), egg, 'face'),
  matrix: (egg) => launch('tower', egg, 'slab'),
  sudo: (egg) => launch('hockey', egg, 'puck'),
  teapot: (egg) => launch('roll', egg, 'ball'),
  breakout: () => router.push('/404'),
  standee: (egg) => launch(() => router.push('/more?play=standee'), egg, 'board'),
  konami: () => setTermMode(!termMode.value)
}
const best = (key) => {
  try {
    return Number(localStorage.getItem(key) || 0)
  } catch {
    return 0
  }
}
const bests = { snake: best('egg-snake-best'), merge: best('egg-merge-best'), matrix: best('egg-tower-best'), sudo: best('egg-hockey-best'), teapot: best('egg-roll-best') }
const bestText = (id) => (id === 'matrix' ? `最高 ${bests[id]} 層` : id === 'sudo' ? `過了 ${bests[id]} 關` : `最高 ${bests[id]} 分`)

const note = (id) => (bests[id] ? bestText(id) : id === 'konami' ? '切換' : id === 'standee' ? '再看' : '再玩')

const list = computed(() => EGGS.map((e, i) => ({ ...e, no: i + 1, got: !!found.value[e.id] })))
// 排行榜：只列自己找到的遊戲（沒找到的不要先講出來）
const boards = computed(() => (canSee.value ? BOARDS.filter((b) => found.value[b.egg ?? b.id]) : []))
const picked = ref('')
const board = computed(() => boards.value.find((b) => b.id === picked.value) ?? boards.value[0])
const count = computed(() => list.value.filter((e) => e.got).length)
</script>

<template>
  <section v-if="count" class="glass gcard eggs" aria-labelledby="eggs-title">
    <div class="gcard-head">
      <h2 id="eggs-title" class="gcard-title">彩蛋</h2>
      <span class="gcard-note">找到 <b class="num">{{ count }}</b>／{{ list.length }}</span>
    </div>
    <ol class="tray">
      <li v-for="e in list" :key="e.id">
        <component :is="e.got && PLAY[e.id] ? 'button' : 'span'" class="cell" :type="e.got && PLAY[e.id] ? 'button' : undefined" @click="e.got && PLAY[e.id]?.($event.currentTarget.querySelector('.egg-art'))">
          <span class="art"><EggArt :id="e.id" :got="e.got" /></span>
          <span class="name" :class="{ 'sr-only': !e.got }">{{ e.got ? e.name : '還沒找到' }}</span>
          <span v-if="e.got && PLAY[e.id]" class="go num">{{ note(e.id) }}</span>
        </component>
      </li>
    </ol>
    <p v-if="count < list.length" class="hint">
      還有 {{ list.length - count }} 個沒找到。到首頁的<RouterLink :to="{ path: '/', hash: '#terminal' }">終端機</RouterLink>打 <code>eggs hint</code>，會給你一個提示。
    </p>
    <div v-else class="full">
      <span class="gold"><EggArt gold /></span>
      <p>十二顆都找到了，玻璃滾球的彈珠是金色的。</p>
      <button type="button" class="btn btn--ghost" @click="ending">看結局和紀念卡</button>
    </div>
    <div v-if="board" class="boards">
      <div class="boards-head">
        <h3>排行榜</h3>
        <div v-if="boards.length > 1" class="segmented" role="tablist" aria-label="排行榜">
          <button v-for="b in boards" :key="b.id" type="button" role="tab" :aria-selected="board.id === b.id" @click="picked = b.id">{{ b.name }}</button>
        </div>
        <span v-else class="gcard-note">{{ board.name }}</span>
      </div>
      <LeaderBoard :game="board.id" />
    </div>
  </section>
</template>

<style scoped>
.gcard-note b {
  color: var(--brand);
}
.tray {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px 8px;
  align-items: start;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}
.cell {
  display: grid;
  justify-items: center;
  align-content: start;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink);
  text-align: center;
}
.art {
  width: min(56px, 72%);
  margin-bottom: 8px;
  transform-origin: 50% 90%;
  transition: transform 260ms var(--ease-out);
}
button.cell:active .art {
  transform: scale(1.08, 0.88);
}
@media (hover: hover) and (pointer: fine) {
  button.cell:hover .art {
    transform: translateY(-4px) rotate(-5deg);
  }
}
.name {
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.35;
}
.go {
  font-size: 0.8125rem;
  color: var(--brand);
}
.full {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 14px;
  margin-top: 22px;
}
.full p {
  flex: 1 1 180px;
  margin: 0;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.gold {
  width: 34px;
}
.boards {
  max-width: 600px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--line);
}
.boards-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}
.boards-head h3 {
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--ink-2);
}
.hint {
  margin: 20px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.hint a {
  color: var(--brand);
  font-weight: 600;
}
@media (min-width: 640px) {
  .tray {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
</style>
