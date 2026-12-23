<script setup>
// 「我的帳號」裡的彩蛋收集進度：找到第一個之後才出現（沒找到的人不會知道有彩蛋）。
// 就是找到彩蛋時的那盒蛋：一格一顆，沒找到的是空的。找到的點一下就拿起來轉著看（EggHold.vue），遊戲也從那裡再玩。
// 提示一律叫人去首頁的終端機打 eggs hint。十二顆都找到：多一顆金蛋，可以再看一次結局、存紀念卡。
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { EGGS, found, setTermMode, termMode } from '@/eggs'
import { launch } from '@/eggs/portal'
import EggArt from './EggArt.vue'
import LeaderBoard from './LeaderBoard.vue'
import { BOARDS, canSee } from '@/stores/scores'

const loadHold = () => import('./EggHold.vue')
const EggHold = defineAsyncComponent(loadHold)
const router = useRouter()
const ending = () => window.dispatchEvent(new Event('egg-finale'))
// 找到過的遊戲可以直接從這裡再玩，不用再走一次隱藏的入口：手上那顆蛋跳起來，變成那個遊戲裡的東西，關掉縮回蛋盒那一格
const PLAY = {
  snake: (egg, back) => window.dispatchEvent(new CustomEvent('snake-egg', { detail: { from: egg, back } })),
  merge: (egg, back) => launch(() => router.push('/council?play=merge'), egg, 'face', undefined, back),
  matrix: (egg, back) => launch('tower', egg, 'slab', undefined, back),
  sudo: (egg, back) => launch('hockey', egg, 'puck', undefined, back),
  teapot: (egg, back) => launch('roll', egg, 'ball', undefined, back),
  breakout: () => router.push('/404'),
  standee: (egg, back) => launch(() => router.push('/more?play=standee'), egg, 'board', undefined, back)
}
const best = (key) => {
  try {
    return Number(localStorage.getItem(key) || 0)
  } catch {
    return 0
  }
}
const readBests = () => ({ snake: best('egg-snake-best'), merge: best('egg-merge-best'), matrix: best('egg-tower-best'), sudo: best('egg-hockey-best'), teapot: best('egg-roll-best') })
const bests = ref(readBests())
const bestText = (id) => (!bests.value[id] ? '' : id === 'matrix' ? `最高 ${bests.value[id]} 層` : id === 'sudo' ? `過了 ${bests.value[id]} 關` : `最高 ${bests.value[id]} 分`)

const list = computed(() => EGGS.map((e, i) => ({ ...e, no: i + 1, got: !!found.value[e.id] })))
// 排行榜：只列自己找到的遊戲（沒找到的不要先講出來）
const boards = computed(() => (canSee.value ? BOARDS.filter((b) => found.value[b.egg ?? b.id]) : []))
const picked = ref('')
const board = computed(() => boards.value.find((b) => b.id === picked.value) ?? boards.value[0])
const count = computed(() => list.value.filter((e) => e.got).length)

// ---------- 拿起來看 ----------
const tray = ref(null)
const held = ref('') // 手上是哪一顆；那一格先空著
const items = computed(() => {
  const got = list.value.filter((e) => e.got)
  const order = got.map((e) => found.value[e.id]).sort()
  const out = got.map((e) => {
    const d = new Date(found.value[e.id])
    return {
      id: e.id,
      name: e.name,
      line: `第 ${order.indexOf(found.value[e.id]) + 1} 顆，${d.getMonth() + 1} 月 ${d.getDate()} 日找到`,
      best: bestText(e.id),
      act: e.id === 'konami' ? (termMode.value ? '關掉綠色終端機' : '打開綠色終端機') : e.id === 'standee' ? '看立牌' : PLAY[e.id] ? '再玩一次' : '',
      game: !!PLAY[e.id]
    }
  })
  if (got.length === list.value.length) out.push({ id: 'gold', name: '金蛋', line: '十二顆合成的', best: '', act: '看結局和紀念卡', game: false })
  return out
})
const cellOf = (id) => tray.value?.querySelector(`[data-egg="${id}"] .egg-art`)
let timer = 0
function pickUp(id) {
  bests.value = readBests()
  held.value = id
}
/** playing：是進遊戲才收起來的，焦點不要拉回蛋盒（不然遊戲裡按空白鍵會按到它） */
function putBack(playing) {
  const cell = cellOf(held.value)?.closest('button')
  held.value = ''
  if (!playing) nextTick(() => cell?.focus({ preventScroll: true }))
}
function act(id, egg, close) {
  if (PLAY[id]) {
    PLAY[id](egg, cellOf(id))
    timer = setTimeout(() => close(true), 900)
    return
  }
  if (id === 'gold') ending()
  close(id === 'gold').then(() => id === 'konami' && setTermMode(!termMode.value))
}
// 先下載好（很小，3D 要拿起來才載），點下去蛋才會馬上飛出來
onMounted(() => (timer = setTimeout(() => loadHold().catch(() => {}), 1200)))
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <section v-if="count" class="glass gcard eggs" aria-labelledby="eggs-title">
    <div class="gcard-head">
      <h2 id="eggs-title" class="gcard-title">彩蛋</h2>
      <span class="gcard-note">找到 <b class="num">{{ count }}</b>／{{ list.length }}</span>
    </div>
    <p class="lead">點一顆，拿起來轉著看</p>
    <div ref="tray">
      <ol class="tray">
        <li v-for="e in list" :key="e.id" :data-egg="e.id">
          <component :is="e.got ? 'button' : 'span'" class="cell" :type="e.got ? 'button' : undefined" :aria-haspopup="e.got ? 'dialog' : undefined" @click="e.got && pickUp(e.id)">
            <span class="art" :class="{ out: held === e.id }"><EggArt :id="e.id" :got="e.got" /></span>
            <span class="name" :class="{ 'sr-only': !e.got }">{{ e.got ? e.name : '還沒找到' }}</span>
            <span v-if="e.got && bestText(e.id)" class="go num">{{ bestText(e.id) }}</span>
          </component>
        </li>
      </ol>
      <div v-if="count === list.length" class="full" data-egg="gold">
        <button type="button" class="gold" aria-label="金蛋" aria-haspopup="dialog" @click="pickUp('gold')"><span class="art" :class="{ out: held === 'gold' }"><EggArt gold /></span></button>
        <p>十二顆都找到了，玻璃滾球的彈珠是金色的。</p>
        <button type="button" class="btn btn--ghost" @click="ending">看結局和紀念卡</button>
      </div>
    </div>
    <p v-if="count < list.length" class="hint">
      還有 {{ list.length - count }} 個沒找到。到首頁的<RouterLink :to="{ path: '/', hash: '#terminal' }">終端機</RouterLink>打 <code>eggs hint</code>，會給你一個提示。
    </p>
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
    <EggHold v-if="held" v-model:id="held" :items="items" :cell-of="cellOf" @act="act" @close="putBack" />
  </section>
</template>

<style scoped>
.gcard-note b {
  color: var(--brand);
}
.lead {
  margin: 0;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.tray {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px 8px;
  align-items: start;
  margin: 20px 0 0;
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
/* 被拿起來了，那一格先空著 */
.art.out {
  visibility: hidden;
}
button.cell:active .art,
.gold:active .art {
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
  width: 56px;
  padding: 0;
  border: 0;
  background: none;
}
.gold .art {
  display: block;
  width: 100%;
  margin: 0;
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
