<script setup>
// 疊大樓的班級排行（/play 右邊第一張卡片，手機在遊戲下面）。資料和上傳在 src/play/board.js。
// 只有各班總和和人數，不顯示任何人；沒登入也看得到，資訊科學生打開「算進班上」才會上傳自己的成績。
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useAuth } from '@/stores/auth'
import { MAX_FLOORS, board, joined, loadBoard, myClass, myRank, resetMine, setJoin, syncBoard } from '@/play/board'

const { state: auth } = useAuth()
const top = computed(() => board.rows[0])
const mineRow = computed(() => board.rows[myRank.value - 1] ?? null)

// 先講結論：自己班差幾層、領先幾層
const headline = computed(() => {
  if (board.status === 'loading') return '讀取中…'
  if (board.status === 'error') return '排行榜讀不到，晚點再看看'
  const [a, b] = board.rows
  if (!a.floors) return '今天還沒有人上榜'
  if (myRank.value > 1) {
    const ahead = board.rows[myRank.value - 2]
    const gap = ahead.floors - mineRow.value.floors
    return gap ? `再 ${gap} 層追上${ahead.name}` : `跟${ahead.name}一樣高`
  }
  return a.floors === b.floors ? `${a.name}和${b.name}一樣高` : `${a.name}領先 ${a.floors - b.floors} 層`
})
const width = (r) => `${top.value.floors ? (r.floors / top.value.floors) * 100 : 0}%`

const status = computed(() => {
  if (board.sending) return '上傳中…'
  if (board.failed) return '沒有傳上去，網路好了再疊一次就會補上'
  if (board.mine >= MAX_FLOORS) return `今天幫班上蓋滿 ${MAX_FLOORS} 層了，明天再來`
  return board.mine ? `今天幫班上蓋了 ${board.mine} 層` : '疊一次「今天的樓」就會算進去'
})

// 打開頁面、換帳號：已經加入的順便補傳（之前沒網路的那一局）
watch(
  () => auth.user?.uid,
  () => {
    resetMine()
    if (joined.value) syncBoard()
  }
)
const onShow = () => !document.hidden && loadBoard()
onMounted(async () => {
  document.addEventListener('visibilitychange', onShow)
  await loadBoard()
  if (joined.value) syncBoard()
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onShow))
</script>

<template>
  <section class="glass gcard" aria-labelledby="play-class">
    <h2 id="play-class" class="gcard-title">班級排行</h2>
    <p class="cb-head num" role="status">{{ headline }}</p>

    <ol v-if="board.status !== 'error'" class="cb-rows">
      <li v-for="r in board.rows" :key="r.code" :class="{ mine: r.code === myClass?.code, zero: !r.floors }">
        <span class="cb-name">{{ r.name }}</span>
        <span class="cb-people num">{{ r.people ? `${r.people} 人` : '' }}</span>
        <b class="num">{{ r.floors }}</b>
        <span class="cb-bar" aria-hidden="true"><i :style="{ width: width(r) }" /></span>
      </li>
    </ol>
    <p v-if="board.winner" class="cb-note num">昨天最高：{{ board.winner.name }} {{ board.winner.floors }} 層</p>
    <p class="cb-note num">每個人今天最高的一局加起來，每人最多算 {{ MAX_FLOORS }} 層。</p>

    <div class="cb-join">
      <template v-if="myClass">
        <label class="cb-toggle">
          <span>
            <b>算進{{ myClass.name }}</b>
            <span class="cb-note num" role="status">{{ joined ? status : '會上傳你今天最高的一局，不會顯示是誰' }}</span>
          </span>
          <input type="checkbox" class="switch" :checked="joined" :disabled="board.sending" @change="setJoin($event.target.checked)" />
        </label>
      </template>
      <template v-else-if="auth.ready && !auth.user">
        <p class="cb-note">資訊科同學登入後，可以把自己的層數算進班上。</p>
        <RouterLink to="/login" class="btn btn--sm btn--plain">登入</RouterLink>
      </template>
      <p v-else-if="auth.ready" class="cb-note">目前只有資訊科六個班能上榜。</p>
    </div>
  </section>
</template>

<style scoped>
.cb-head {
  margin: 10px 0 0;
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1.35;
}
.cb-rows {
  display: grid;
  gap: 12px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
.cb-rows li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 3.5ch;
  align-items: baseline;
  gap: 4px 10px;
}
.cb-rows b {
  text-align: right;
}
.cb-people {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.cb-bar {
  grid-column: 1 / -1;
  height: 6px;
  border-radius: 3px;
  background: var(--line);
  overflow: hidden;
}
.cb-bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--ink-3);
  transition: width var(--dur-3) var(--ease-out);
}
.mine .cb-name {
  font-weight: 700;
}
.mine .cb-bar i {
  background: var(--brand);
}
.zero b,
.zero:not(.mine) .cb-name {
  color: var(--ink-3);
}
.cb-note {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--ink-2);
}
.cb-rows + .cb-note {
  margin-top: 16px;
}
.cb-join {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line-strong);
}
.cb-join .btn {
  margin-top: 10px;
}
.cb-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
}
.cb-toggle b,
.cb-toggle .cb-note {
  display: block;
}
</style>
