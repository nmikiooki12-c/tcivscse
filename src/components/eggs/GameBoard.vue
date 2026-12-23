<script setup>
// 遊戲裡的「排行榜」按鈕和面板。沒登入、不是資訊科成員時不出現（不提醒登入）。
import { nextTick, ref } from 'vue'
import LeaderBoard from './LeaderBoard.vue'
import { canSee } from '@/stores/scores'

defineProps({ game: { type: String, required: true }, title: { type: String, required: true } })
const emit = defineEmits(['open'])
const open = ref(false)
const tick = ref(0)
const panel = ref(null)
let back = null

async function show() {
  back = document.activeElement
  emit('open') // 遊戲先暫停
  tick.value++
  open.value = true
  await nextTick()
  panel.value?.focus()
}
function close() {
  open.value = false
  back?.focus?.({ preventScroll: true })
}
// 面板開著時按鍵不要傳到遊戲（空白鍵、方向鍵、Esc）
function onKey(e) {
  e.stopPropagation()
  if (e.key === 'Escape') close()
  if (e.key !== 'Tab') return
  const all = [...panel.value.querySelectorAll('button:not(:disabled)')]
  const first = all[0]
  const last = all[all.length - 1]
  if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.value)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}
</script>

<template>
  <button v-if="canSee" type="button" class="btn btn--plain gb-open" @click.stop="show" @pointerdown.stop>排行榜</button>
  <Teleport to="body">
    <Transition name="gb">
      <div v-if="open" class="gb-layer" @click.self="close" @keydown="onKey">
        <div ref="panel" class="gb glass" role="dialog" aria-modal="true" :aria-label="`${title}排行榜`" tabindex="-1">
          <header>
            <h2>{{ title }}排行榜</h2>
            <button type="button" class="btn btn--sm btn--plain" @click="close">關閉</button>
          </header>
          <div class="gb-body"><LeaderBoard :game="game" :tick="tick" /></div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.gb-layer {
  position: fixed;
  inset: 0;
  z-index: 1150; /* 蓋在遊戲（1100）上面 */
  display: grid;
  place-items: center;
  padding: 20px var(--gutter);
  background: var(--scrim);
}
.gb {
  position: relative;
  width: min(440px, 100%);
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 40px);
  padding: 20px;
  border: 1px solid var(--glass-border);
  border-radius: 32px;
  background: var(--glass-bg-strong);
  box-shadow: var(--glass-shadow);
  color: var(--ink);
  outline: none;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-left: 12px;
}
.gb-body {
  min-height: 0;
  margin: 0 -20px -20px;
  padding: 0 20px 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
}
.gb-enter-active {
  transition: opacity 0.2s ease;
}
.gb-leave-active {
  transition: opacity 0.15s ease;
}
.gb-enter-active .gb {
  transition: transform 280ms var(--ease-glass);
}
.gb-enter-from,
.gb-leave-to {
  opacity: 0;
}
.gb-enter-from .gb {
  transform: scale(0.95);
}
@media (prefers-reduced-motion: reduce) {
  .gb-enter-active .gb {
    transition: none;
  }
}
</style>
