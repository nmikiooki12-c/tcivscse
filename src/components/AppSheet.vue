<script setup>
import { useSheetDrag } from '@/composables/useSheetDrag'
// 前台共用的面板：手機從底部升起（跟「加到主畫面」提示一樣），電腦從右邊滑出來（跟頭像選單一樣）。
// 頭：等寬小標＋粗標題＋粗線；身體可以捲；腳：按鈕。點外面、按 Esc 會關（處理中不能關）。
// 後台的編輯框還是用 admin/EditorDialog.vue。
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  kicker: { type: String, default: '' },
  busy: { type: Boolean, default: false },
  // 手機上固定高度：內容換了（例如通知清單換成一則全文）面板也不會忽高忽低
  fixed: { type: Boolean, default: false },
  // 一定要看完才能關（新手教學第一次）：沒有關閉鈕，按外面或 Esc 都不會關
  locked: { type: Boolean, default: false },
  // 從電腦版側邊欄打開的（通知）：在側邊欄旁邊滑出來，側邊欄留著看得到
  side: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'submit'])

const panel = ref(null)
const { onPointerDown: dragStart } = useSheetDrag(panel, () => close())
let lastFocus = null

function close() {
  if (!props.busy && !props.locked) emit('close')
}
function onKey(e) {
  if (e.key === 'Escape') close()
}

watch(
  () => props.open,
  async (open) => {
    document.documentElement.classList.toggle('sheet-open', open)
    if (open) {
      lastFocus = document.activeElement
      window.addEventListener('keydown', onKey)
      await nextTick()
      panel.value?.focus({ preventScroll: true })
    } else {
      window.removeEventListener('keydown', onKey)
      lastFocus?.focus?.({ preventScroll: true })
    }
  },
  { immediate: true }
)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.documentElement.classList.remove('sheet-open')
})
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="open" class="sheet-layer" :class="{ 'from-side': side }" @click.self="close">
        <form
          ref="panel"
          class="sheet-panel"
          :class="{ 'is-fixed': fixed }"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
          @submit.prevent="emit('submit')"
        >
          <header class="sheet-head" @pointerdown="!locked && !busy && dragStart($event)">
            <div class="sheet-heading">
              <p v-if="kicker" class="kicker">{{ kicker }}</p>
              <h2 class="sheet-title">{{ title }}</h2>
            </div>
            <button v-if="!locked" type="button" class="sheet-close" aria-label="關閉" :disabled="busy" @click="close">
              <AppIcon name="close" :size="20" />
            </button>
          </header>
          <div class="sheet-body">
            <slot />
          </div>
          <footer v-if="$slots.actions" class="sheet-foot">
            <slot name="actions" />
          </footer>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.sheet-layer {
  position: fixed;
  inset: 0;
  z-index: 80; /* 比頭像選單高、比游標低 */
  background: var(--scrim);
}
.sheet-panel {
  position: absolute;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--ink);
  outline: none;
  overscroll-behavior: contain;
}
/* 手機：從底部升起，最上面一條粗線 */
@media (max-width: 899.98px) {
  .sheet-panel {
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 90svh;
    border-top: 3px solid var(--ink);
    box-shadow: 0 -24px 60px -30px rgb(0 0 0 / 0.45);
  }
  .sheet-panel.is-fixed {
    height: 78svh;
  }
}
/* 電腦：從右邊滑出來，跟頭像選單同一個位置 */
@media (min-width: 900px) {
  .sheet-panel {
    inset: 0 0 0 auto;
    width: min(460px, 92vw);
    box-shadow: -1px 0 0 var(--line-strong), -20px 0 50px -30px rgb(0 0 0 / 0.5);
  }
}

.sheet-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 12px;
  margin: 0 var(--gutter);
  padding: 20px 0 14px;
  border-bottom: 2px solid var(--ink);
}
@media (min-width: 900px) {
  .sheet-head {
    margin: 0 24px;
    padding-top: calc(env(safe-area-inset-top) + 22px);
  }
}
.sheet-heading {
  display: grid;
  gap: 6px;
  min-width: 0;
}
.sheet-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.35;
}
.sheet-close {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin: -4px -8px 0 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-2);
  transition: background var(--dur-1), color var(--dur-1);
}
.sheet-close:hover:not(:disabled) {
  background: var(--surface-2);
  color: var(--ink);
}

.sheet-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: grid;
  align-content: start;
  gap: 18px;
  padding: 16px var(--gutter) 24px;
}
@media (min-width: 900px) {
  .sheet-body {
    padding: 18px 24px 28px;
  }
}
/* 內容跟著面板一個接一個浮上來 */
.sheet-body > :deep(*) {
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
.sheet-body > :deep(:nth-child(2)) { animation-delay: 40ms; }
.sheet-body > :deep(:nth-child(3)) { animation-delay: 80ms; }
.sheet-body > :deep(:nth-child(4)) { animation-delay: 120ms; }
.sheet-body > :deep(:nth-child(n + 5)) { animation-delay: 160ms; }

.sheet-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: 0 var(--gutter);
  padding: 14px 0 calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
}
@media (min-width: 900px) {
  .sheet-foot {
    margin: 0 24px;
    padding-bottom: calc(20px + env(safe-area-inset-bottom));
  }
}

/* 進出場（新版 UI 的動畫示範）：底色淡入；面板打開 460ms、長長的尾巴，關掉快一點 260ms */
.sheet-enter-active {
  transition: background 0.3s ease;
}
.sheet-leave-active {
  transition: background 0.2s ease;
}
.sheet-enter-active .sheet-panel {
  transition: transform 460ms var(--ease-drawer), opacity 220ms ease;
}
.sheet-leave-active .sheet-panel {
  transition: transform 260ms var(--ease-drawer), opacity 160ms ease;
}
.sheet-enter-from,
.sheet-leave-to {
  background: rgb(0 0 0 / 0);
}
@media (max-width: 899.98px) {
  .sheet-enter-from .sheet-panel,
  .sheet-leave-to .sheet-panel {
    transform: translateY(calc(100% + 16px));
  }
}
@media (min-width: 900px) {
  .sheet-enter-from .sheet-panel,
  .sheet-leave-to .sheet-panel {
    transform: translateX(100%);
  }
}
/* 電腦版有側邊欄時（2026-12-17 新版 UI）：面板是一片浮起來的玻璃，貼在側邊欄右邊，
 * 從側邊欄那裡「長」出來（往左偏一點、縮一點 → 到位），側邊欄留著看得到也按得到 */
@media (min-width: 1100px) {
  :root:not(.m-app) .sheet-layer {
    left: var(--side-w);
    top: var(--beta-h, 0px);
  }
  :root:not(.m-app) .sheet-panel {
    inset: 16px auto 16px 0;
    width: min(400px, 92vw);
    overflow: hidden;
    border: 1px solid var(--glass-border);
    border-radius: 30px;
    background: var(--glass-bg-strong);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
    backdrop-filter: blur(24px) saturate(180%);
    box-shadow: var(--glass-shadow);
    transform-origin: 0% 92%;
  }
  :root:not(.m-app) .sheet-head {
    border-bottom: 1px solid var(--line);
  }
  :root:not(.m-app) .sheet-enter-from .sheet-panel,
  :root:not(.m-app) .sheet-leave-to .sheet-panel {
    transform: translateX(-16px) scale(0.96);
    opacity: 0;
  }
  /* 關閉鈕：圓形玻璃 */
  :root:not(.m-app) .sheet-close {
    width: 40px;
    height: 40px;
    margin: 0;
    border: 1px solid var(--glass-border);
    background: var(--glass-bg);
    box-shadow: var(--glass-shadow);
  }
}
@media (prefers-reduced-motion: reduce) {
  .sheet-enter-active,
  .sheet-leave-active,
  .sheet-enter-active .sheet-panel,
  .sheet-leave-active .sheet-panel {
    transition: none;
  }
  .sheet-body > :deep(*) {
    animation: none;
  }
}
/* 手機：按住標題列往下拖可以關閉 */
:root.m-app .sheet-head {
  touch-action: none;
}
</style>
