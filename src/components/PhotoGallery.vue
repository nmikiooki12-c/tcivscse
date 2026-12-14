<script setup>
// 活動照片的全螢幕相簿：左右切換（按鈕、鍵盤方向鍵、手機左右滑），Esc 或「關閉」離開。
// 照片一張一張讀（現在這張和左右兩張），不一次下載整本。照片存在 activities/{id}/photos/{photoId}。
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { loadImage } from '@/utils/imageDocs'

const props = defineProps({
  activityId: { type: String, default: '' },
  ids: { type: Array, default: () => [] },
  title: { type: String, default: '' },
  start: { type: Number, default: 0 },
  open: { type: Boolean, default: false }
})
const emit = defineEmits(['close'])

const dialog = ref(null)
const index = ref(props.start) // 從封面那張開始
const urls = ref({}) // id → data 網址（讀不到是空字串）
const count = computed(() => props.ids.length)
const currentId = computed(() => props.ids[index.value])
const current = computed(() => urls.value[currentId.value])

function want(i) {
  const id = props.ids[i]
  if (!id || id in urls.value) return
  urls.value = { ...urls.value, [id]: undefined }
  loadImage('activities', props.activityId, 'photos', id).then((data) => {
    urls.value = { ...urls.value, [id]: data }
  })
}
watch(
  [index, () => props.open],
  () => {
    if (!props.open) return
    want(index.value)
    want(index.value + 1)
    want(index.value - 1)
  },
  { immediate: true }
)

watch(
  () => props.open,
  async (v) => {
    if (v) {
      index.value = Math.min(props.start, Math.max(0, count.value - 1))
      await nextTick()
      if (!dialog.value?.open) dialog.value?.showModal()
      window.addEventListener('keydown', onKey)
    } else {
      if (dialog.value?.open) dialog.value.close()
      window.removeEventListener('keydown', onKey)
    }
  },
  { immediate: true } // 第一次載入時就已經是打開的
)
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function go(step) {
  if (!count.value) return
  index.value = (index.value + step + count.value) % count.value
}
function onKey(e) {
  if (e.key === 'ArrowRight') go(1)
  else if (e.key === 'ArrowLeft') go(-1)
}

// 手機左右滑
let startX = null
function onDown(e) {
  if (e.pointerType === 'mouse') return
  startX = e.clientX
}
function onUp(e) {
  if (startX == null) return
  const dx = e.clientX - startX
  startX = null
  if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1)
}
</script>

<template>
  <dialog ref="dialog" class="gallery" :aria-label="`${title} 的照片`" @close="emit('close')" @cancel.prevent="emit('close')">
    <div class="gallery-top">
      <p class="gallery-title">{{ title }}</p>
      <span class="gallery-count num">{{ index + 1 }} / {{ count }}</span>
      <button type="button" class="gallery-close" data-cursor="關閉" @click="emit('close')">
        <span>關閉</span><span class="gallery-x" aria-hidden="true">✕</span>
      </button>
    </div>

    <div class="gallery-stage" @pointerdown="onDown" @pointerup="onUp" @pointercancel="startX = null">
      <Transition name="swap" mode="out-in">
        <img v-if="current" :key="currentId" :src="current" :alt="`${title} 第 ${index + 1} 張`" class="gallery-img" draggable="false" />
        <span v-else-if="current === ''" :key="`${currentId}-x`" class="gallery-msg">這張照片讀不到</span>
        <span v-else :key="`${currentId}-l`" class="gallery-msg">讀取中…</span>
      </Transition>
    </div>

    <div v-if="count > 1" class="gallery-nav">
      <button type="button" class="gallery-arrow" aria-label="上一張" data-cursor="上一張" @click="go(-1)">
        <AppIcon name="chevron-left" :size="22" />
      </button>
      <button type="button" class="gallery-arrow" aria-label="下一張" data-cursor="下一張" @click="go(1)">
        <AppIcon name="chevron-right" :size="22" />
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.gallery {
  width: 100vw;
  max-width: none;
  height: 100vh;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: calc(env(safe-area-inset-top) + 12px) var(--gutter) calc(env(safe-area-inset-bottom) + 16px);
  border: 0;
  background: var(--night);
  color: var(--band-fg);
}
.gallery[open] {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: 12px;
  animation: rise var(--dur-2) var(--ease-out);
}
.gallery::backdrop {
  background: var(--night);
}
.gallery-top {
  display: flex;
  align-items: center;
  gap: 14px;
  max-width: var(--content-max);
  width: 100%;
  margin: 0 auto;
}
.gallery-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.gallery-count {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  opacity: 0.7;
}
.gallery-close {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 40px;
  padding: 0 4px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}
.gallery-stage {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 0;
  touch-action: pan-y;
  user-select: none;
}
/* 照片整張放進中間那塊（直的橫的都不會超出畫面） */
.gallery-img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.gallery-msg {
  font-size: 0.875rem;
  opacity: 0.7;
}
.gallery-nav {
  display: flex;
  justify-content: center;
  gap: 16px;
}
.gallery-arrow {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border: 1px solid color-mix(in srgb, var(--band-fg) 35%, transparent);
  border-radius: var(--radius-ctl);
  background: none;
  color: inherit;
  cursor: pointer;
  transition: background var(--dur-1);
}
@media (hover: hover) {
  .gallery-arrow:hover {
    background: color-mix(in srgb, var(--band-fg) 12%, transparent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gallery[open] {
    animation: none;
  }
}
</style>
