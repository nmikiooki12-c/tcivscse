<script setup>
// 「我的帳號」裡的彩蛋收集進度：找到第一個之後才出現（沒找到的人不會知道有彩蛋）。
// 一格一個彩蛋，找到的顯示名字，沒找到的是問號；提示一律叫人去首頁的終端機打 eggs hint。
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { EGGS, found, setTermMode, termMode } from '@/eggs'
import AppIcon from '@/components/AppIcon.vue'
import LeaderBoard from './LeaderBoard.vue'
import { BOARDS, canSee } from '@/stores/scores'

const router = useRouter()
// 找到過的遊戲可以直接從這裡再玩，不用再走一次隱藏的入口
const openGame = (name) => window.dispatchEvent(new CustomEvent('egg-game', { detail: name }))
const PLAY = {
  snake: () => window.dispatchEvent(new Event('snake-egg')),
  merge: () => router.push('/council?play=merge'),
  matrix: () => openGame('tower'),
  sudo: () => openGame('hockey'),
  teapot: () => openGame('coffee'),
  breakout: () => router.push('/404'),
  standee: () => router.push('/more?play=standee'),
  konami: () => setTermMode(!termMode.value)
}
const best = (key) => {
  try {
    return Number(localStorage.getItem(key) || 0)
  } catch {
    return 0
  }
}
const bests = { snake: best('egg-snake-best'), merge: best('egg-merge-best'), matrix: best('egg-tower-best'), sudo: best('egg-hockey-best'), teapot: best('egg-coffee-best') }
const bestText = (id) => (id === 'matrix' ? `最高 ${bests[id]} 層` : id === 'sudo' ? `過了 ${bests[id]} 關` : `最高 ${bests[id]} 分`)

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
    <div class="bar" role="progressbar" :aria-valuenow="count" aria-valuemin="0" :aria-valuemax="list.length">
      <span :style="{ transform: `scaleX(${count / list.length})` }" />
    </div>
    <ol class="grid">
      <li v-for="e in list" :key="e.id" :class="{ got: e.got }">
        <button v-if="e.got && PLAY[e.id]" type="button" class="cell" @click="PLAY[e.id]()">
          <span class="no num">{{ String(e.no).padStart(2, '0') }}</span>
          <span class="name">{{ e.name }}</span>
          <span class="go"><AppIcon name="chevron-right" :size="14" />{{ bests[e.id] ? bestText(e.id) : e.id === 'konami' ? '切換' : e.id === 'standee' ? '再看' : '再玩' }}</span>
        </button>
        <span v-else class="cell">
          <span class="no num">{{ String(e.no).padStart(2, '0') }}</span>
          <span class="name">{{ e.got ? e.name : '？' }}</span>
        </span>
      </li>
    </ol>
    <p v-if="count < list.length" class="hint">
      還有 {{ list.length - count }} 個沒找到。到首頁的<RouterLink :to="{ path: '/', hash: '#terminal' }">終端機</RouterLink>打 <code>eggs hint</code>，會給你一個提示。
    </p>
    <p v-else class="hint">全部找到了。</p>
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
.cell {
  display: grid;
  align-content: start;
  gap: 4px;
  width: 100%;
  height: 100%;
  padding: 12px;
  border: 0;
  border-radius: inherit;
  background: none;
  color: inherit;
  text-align: left;
}
button.cell {
  transition: transform 160ms var(--ease-out), background-color 160ms ease;
}
button.cell:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  button.cell:hover {
    background: rgb(var(--brand-rgb) / 0.08);
  }
}
.go {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: -3px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--brand);
}
.grid li {
  border-radius: 18px;
  border: 1px solid transparent;
  background: var(--clear);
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
