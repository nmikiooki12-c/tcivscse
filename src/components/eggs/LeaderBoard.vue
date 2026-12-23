<script setup>
// 小遊戲排行榜（前 10 名）：遊戲裡的面板（GameBoard.vue）和「我的帳號 → 彩蛋」共用。
// 名次用大字，不用獎牌圖示；自己那一列是浮起來的玻璃，一眼就找得到。
import { computed, ref, watch } from 'vue'
import { BOARDS, boardYear, canJoin, canRemove, className, isDemo, joinBoard, leaveBoard, loadBoard, localBest, myCard, removeFromBoard, TOP } from '@/stores/scores'

const props = defineProps({
  game: { type: String, required: true },
  tick: { type: Number, default: 0 } // 換數字就重新讀（遊戲結束後再打開）
})

const rows = ref([])
const mine = ref(null)
const best = ref(0)
const loading = ref(true)
const busy = ref(false)
const failed = ref('')
const asking = ref('') // 管理員按「移除」：再按一次才刪

async function load() {
  loading.value = !rows.value.length
  failed.value = ''
  asking.value = ''
  const id = props.game
  try {
    const d = await loadBoard(id)
    if (id !== props.game) return
    rows.value = d.rows
    mine.value = d.mine
    best.value = localBest(id)
  } catch {
    if (id === props.game) failed.value = '排行榜讀不到，等一下再試。'
  } finally {
    loading.value = false
  }
}
watch(
  () => props.game,
  () => {
    rows.value = []
    mine.value = null
  }
)
watch(() => [props.game, props.tick], load, { immediate: true })

const isMe = (r) => !!mine.value && r.uid === mine.value.uid
// 放上去之後，這台裝置的分數又比較高（例如當時斷線）：讓他補更新
const newer = computed(() => mine.value && best.value > mine.value.score)
const place = computed(() => rows.value.findIndex(isMe) + 1)
// 同分同名次
const rankOf = (r) => rows.value.findIndex((x) => x.score === r.score) + 1
const gap = computed(() => (mine.value && !place.value && rows.value.length ? rows.value[rows.value.length - 1].score - mine.value.score + 1 : 0))
const card = computed(() => [className(myCard.value.cls), myCard.value.name].filter(Boolean).join(' '))

async function run(fn) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
    await load()
  } catch {
    failed.value = '沒有成功，檢查網路後再試一次。'
  } finally {
    busy.value = false
  }
}
const join = () => run(() => joinBoard(props.game, best.value))
const leave = () => run(() => leaveBoard(props.game))
function remove(r) {
  if (asking.value !== r.uid) return (asking.value = r.uid)
  run(() => removeFromBoard(props.game, r.uid))
}
const def = computed(() => BOARDS.find((b) => b.id === props.game))
const unit = computed(() => def.value?.name)
const u = computed(() => def.value?.unit ?? '分') // 疊大樓算「層」
</script>

<template>
  <div class="lb">
    <p v-if="loading" class="lb-empty" aria-busy="true">讀取中…</p>
    <p v-else-if="!rows.length && !failed" class="lb-empty">這學年還沒有人放上成績，你可以當第一個。</p>
    <TransitionGroup v-else tag="ol" name="lb" class="lb-list" :aria-label="`${unit}排行榜`">
      <li v-for="r in rows" :key="r.uid" :class="{ me: isMe(r), top: rankOf(r) <= 3 }">
        <span class="lb-rank num">{{ rankOf(r) }}</span>
        <span class="lb-name">{{ r.name }}<small v-if="isMe(r)">你</small></span>
        <span class="lb-cls">{{ className(r.cls) }}</span>
        <button v-if="canRemove && !isMe(r)" type="button" class="lb-x" :disabled="busy" @click="remove(r)">{{ asking === r.uid ? '確定移除' : '移除' }}</button>
        <b class="lb-score num">{{ r.score.toLocaleString() }}</b>
      </li>
    </TransitionGroup>
    <p v-if="failed" class="lb-note" role="status">{{ failed }}</p>

    <template v-if="!loading && canJoin">
      <div v-if="!mine && best" class="lb-foot">
        <button type="button" class="btn" :disabled="busy" @click="join">把 {{ best.toLocaleString() }} {{ u }}放上去</button>
        <p class="lb-note">會顯示「{{ card }}」，登入的資訊科成員才看得到。之後破紀錄會自動更新，也可以隨時拿掉。</p>
      </div>
      <p v-else-if="!mine" class="lb-note">玩一局有分數之後，就可以放上來。</p>
      <div v-else class="lb-foot is-in">
        <p class="lb-note">
          <template v-if="place">你現在第 {{ rankOf(mine) }} 名。</template>
          <template v-else>你的成績 {{ mine.score.toLocaleString() }} {{ u }}，再 {{ gap }} {{ u }}就進前 {{ TOP }}。</template>
        </p>
        <button v-if="newer" type="button" class="btn btn--sm" :disabled="busy" @click="join">更新成 {{ best.toLocaleString() }} {{ u }}</button>
        <button type="button" class="btn btn--sm btn--plain" :disabled="busy" @click="leave">拿掉我的成績</button>
      </div>
    </template>
    <p class="lb-year">{{ boardYear() }} 學年度，每學年重新開始<template v-if="isDemo">（預覽用的假名單）</template></p>
  </div>
</template>

<style scoped>
.lb-list {
  position: relative;
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.lb-list li {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) auto auto auto;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 16px 0 12px;
  border-radius: 999px;
}
.lb-rank {
  font-size: 1rem;
  font-weight: 700;
  text-align: center;
  color: var(--ink-3);
}
.top .lb-rank {
  font-size: 1.5rem;
  font-weight: 800;
  line-height: 1;
  color: var(--brand);
}
.lb-name {
  font-weight: 700;
  white-space: nowrap;
}
.lb-name small {
  margin-left: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
  opacity: 0.75;
}
.lb-cls {
  font-size: 0.875rem;
  color: var(--ink-2);
  white-space: nowrap;
}
.lb-score {
  grid-column: 5;
  min-width: 3.2em;
  font-size: 1.0625rem;
  font-weight: 800;
  text-align: right;
}
.lb-x {
  min-height: 36px;
  padding: 0 8px;
  border: 0;
  background: none;
  color: var(--ink-3);
  font: inherit;
  font-size: 0.8125rem;
  text-decoration: underline;
  text-underline-offset: 3px;
}
/* 自己：一顆浮起來的實心玻璃，跟選項列選到的那格同一種 */
.lb-list .me {
  background: var(--pick);
  box-shadow: var(--pick-edge);
  color: var(--pick-ink);
}
.me :is(.lb-rank, .lb-cls) {
  color: inherit;
}
.lb-foot {
  display: grid;
  justify-items: start;
  gap: 10px;
  margin-top: 16px;
}
.lb-foot.is-in {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
.lb-foot.is-in .lb-note {
  flex: 1 1 auto;
}
.lb-note {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--ink-2);
}
.lb > .lb-note {
  margin-top: 14px;
}
.lb-empty {
  margin: 0;
  padding: 20px 0;
  color: var(--ink-2);
}
.lb-year {
  margin: 14px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
/* 名次變動：整列滑到新的位置 */
.lb-move,
.lb-enter-active,
.lb-leave-active {
  transition: transform 280ms var(--ease-glass), opacity 0.2s ease;
}
.lb-enter-from,
.lb-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
.lb-leave-active {
  position: absolute;
  inset-inline: 0;
}
@media (max-width: 420px) {
  .lb-list li {
    gap: 8px;
    padding: 0 14px 0 8px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .lb-move,
  .lb-enter-active,
  .lb-leave-active {
    transition: none;
  }
}
</style>
