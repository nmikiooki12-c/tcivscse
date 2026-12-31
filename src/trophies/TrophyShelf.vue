<script setup>
// 競賽成績最上面：全國賽前三名的獎座排成一排，左右滑；點一座就拿起來轉（TrophyHold.vue，那時才下載 3D）。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { reducedMotion } from '@/utils/motion'
import { canForce } from '@/utils/mobileApp'
import { tapFeel } from '@/utils/haptics'
import TrophyArt from './TrophyArt.vue'
import TrophyHold from './TrophyHold.vue'

const props = defineProps({ items: { type: Array, required: true } })
const row = ref(null)
const at = ref(0)
const last = ref(0) // 電腦一次看得到好幾座，最右邊完整看得到的那座
const ends = ref({ left: true, right: false })
const now = computed(() => props.items[Math.min(at.value, props.items.length - 1)])

let raf = 0
function read() {
  raf = 0
  const el = row.value
  const cells = el?.children
  if (!cells?.length) return
  const step = cells.length > 1 ? cells[1].offsetLeft - cells[0].offsetLeft : el.clientWidth
  ends.value = { left: el.scrollLeft < 4, right: el.scrollLeft > el.scrollWidth - el.clientWidth - 4 }
  const n = cells.length
  const show = Math.max(1, Math.floor((el.clientWidth + step * 0.25) / step))
  at.value = ends.value.right ? Math.max(0, n - show) : Math.min(n - 1, Math.round(el.scrollLeft / step))
  // 手機滑到底：最後一座
  if (show === 1 && ends.value.right) at.value = n - 1
  last.value = Math.min(n - 1, at.value + show - 1)
}
const onScroll = () => (raf ||= requestAnimationFrame(read))
function page(dir) {
  const el = row.value
  el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' })
}

// ---------- 拿起來 ----------
const held = ref(null)
const cellOf = (id) => row.value?.querySelector(`[data-id="${CSS.escape(id)}"] .trophy-art`)
function open(t) {
  tapFeel()
  held.value = t
}
async function put() {
  const id = held.value.id
  held.value = null
  await nextTick()
  row.value?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true })
}

let ro = null
onMounted(() => {
  ro = new ResizeObserver(read)
  ro.observe(row.value)
  // 預覽網址 ?trophy=3：直接拿起第 3 座
  const n = canForce() && Number(new URLSearchParams(location.search).get('trophy'))
  if (n && props.items[n - 1]) setTimeout(() => open(props.items[n - 1]), 900)
})
onBeforeUnmount(() => {
  ro?.disconnect()
  cancelAnimationFrame(raf)
})
watch(() => props.items, () => nextTick(read))
</script>

<template>
  <section class="shelf" aria-label="全國賽前三名的獎座">
    <ul ref="row" class="row" @scroll.passive="onScroll">
      <li v-for="(t, i) in items" :key="t.id">
        <button
          type="button"
          :data-id="t.id"
          :class="{ away: held?.id === t.id }"
          :aria-label="`${t.year} 學年度${t.event}，${t.cat}第 ${t.rank} 名，${t.name}`"
          data-no-i18n
          @click="open(t)"
        >
          <TrophyArt :item="t" :eager="i < 2" />
        </button>
      </li>
    </ul>
    <div class="line">
      <p>{{ now?.event }}</p>
      <span class="count num" data-no-i18n>{{ last > at ? `${at + 1}–${last + 1}` : at + 1 }} / {{ items.length }}</span>
      <span class="turn">
        <button type="button" class="glass-btn" aria-label="往前看獎座" :disabled="ends.left" @click="page(-1)"><AppIcon name="chevron-left" :size="20" /></button>
        <button type="button" class="glass-btn" aria-label="往後看獎座" :disabled="ends.right" @click="page(1)"><AppIcon name="chevron-right" :size="20" /></button>
      </span>
    </div>
    <TrophyHold v-if="held" :item="held" :cell-of="cellOf" @close="put" />
  </section>
</template>

<style scoped>
.shelf {
  --cell: min(60vw, 250px);
  margin: 0 calc(var(--edge, var(--gutter)) * -1) 20px;
}
.row {
  display: flex;
  margin: 0;
  padding: 8px calc(var(--edge, var(--gutter)) - 8px) 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scroll-padding-inline: calc(var(--edge, var(--gutter)) - 8px);
  list-style: none;
  scrollbar-width: none;
}
.row::-webkit-scrollbar {
  display: none;
}
.row li {
  flex: none;
  width: var(--cell);
  scroll-snap-align: start;
}
.row button {
  display: block;
  width: 100%;
  padding: 0 2px;
  border: 0;
  border-radius: 24px;
  background: none;
  transition: transform 160ms var(--ease-out);
  -webkit-tap-highlight-color: transparent;
}
.row button:active {
  transform: scale(0.97);
}
.row button:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: -2px;
}
/* 拿在手上的那座，架上就空著 */
.away > * {
  opacity: 0;
}
.line {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 44px;
  padding: 0 var(--edge, var(--gutter));
}
.line p {
  margin: 0;
  font-weight: 700;
}
.count {
  margin-left: auto;
  font-size: 0.9375rem;
  font-variant-numeric: tabular-nums;
  color: var(--ink-2);
}
.turn {
  display: none;
  gap: 8px;
}
.turn button:disabled {
  color: var(--ink-3);
  opacity: 0.5;
}
:root.m-app .shelf {
  --edge: 16px;
}
@media (min-width: 900px) {
  .shelf {
    --cell: 232px;
    margin-bottom: 32px;
  }
}
@media (hover: hover) and (pointer: fine) {
  .turn {
    display: flex;
  }
  .row button:hover {
    transform: translateY(-6px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .row button,
  .row button:hover {
    transform: none;
  }
}
</style>
