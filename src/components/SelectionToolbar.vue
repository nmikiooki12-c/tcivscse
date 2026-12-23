<script setup>
// 選取文字時，在選取範圍上方浮出一條小工具列：字數、複製、分享這段。
// 「分享這段」會複製一個連結（網址後面加 #:~:text=...），別人打開時瀏覽器會直接捲到這段並標起來。
// 只在有滑鼠的電腦上出現；手機有系統自己的選取選單，不要疊在一起。
import { onBeforeUnmount, onMounted, ref } from 'vue'

const visible = ref(false)
const pos = ref({ x: 0, y: 0, below: false })
const text = ref('')
const copied = ref('') // '' | 'text' | 'link'
let timer = 0

function hide() {
  visible.value = false
  copied.value = ''
}

function update() {
  const sel = window.getSelection()
  const str = sel?.toString().trim() ?? ''
  if (!sel || sel.isCollapsed || str.length < 2) return hide()
  // 只在內容區；輸入框、導覽列、工具列自己裡面都不要
  const anchor = sel.anchorNode?.parentElement
  if (!anchor?.closest('main') || anchor.closest('input, textarea, [contenteditable], .sel-bar')) return hide()

  const rect = sel.getRangeAt(0).getBoundingClientRect()
  if (!rect.width && !rect.height) return hide()
  const below = rect.top < 120 // 太靠近上面就改放在選取範圍下面，免得被導覽列擋住
  pos.value = {
    x: Math.min(window.innerWidth - 150, Math.max(150, rect.left + rect.width / 2)),
    y: below ? rect.bottom + 12 : rect.top - 12,
    below
  }
  text.value = str
  copied.value = ''
  visible.value = true
}

// 放開滑鼠（或用鍵盤調整選取）後才出現，拖曳選取的途中不要一直閃
const onUp = () => setTimeout(update, 0)
const onKey = (e) => {
  if (e.shiftKey || e.key === 'Escape') setTimeout(e.key === 'Escape' ? hide : update, 0)
}
const onChange = () => {
  if (window.getSelection()?.isCollapsed) hide()
}

function fragmentUrl(str) {
  // 文字片段網址：太長就只用開頭和結尾各 15 個字
  const enc = (s) => encodeURIComponent(s).replace(/-/g, '%2D').replace(/,/g, '%2C')
  const one = str.replace(/\s+/g, ' ')
  const frag = one.length > 40 ? `${enc(one.slice(0, 15))},${enc(one.slice(-15))}` : enc(one)
  return `${location.origin}${location.pathname}#:~:text=${frag}`
}

async function copy(kind) {
  try {
    await navigator.clipboard.writeText(kind === 'link' ? fragmentUrl(text.value) : text.value)
    copied.value = kind
    clearTimeout(timer)
    timer = setTimeout(hide, 1200)
  } catch {
    copied.value = ''
  }
}

onMounted(() => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  document.addEventListener('mouseup', onUp)
  document.addEventListener('keyup', onKey)
  document.addEventListener('selectionchange', onChange)
  window.addEventListener('scroll', hide, { passive: true })
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  document.removeEventListener('mouseup', onUp)
  document.removeEventListener('keyup', onKey)
  document.removeEventListener('selectionchange', onChange)
  window.removeEventListener('scroll', hide)
})
</script>

<template>
  <Transition name="sel">
    <div
      v-if="visible"
      class="sel-bar"
      :class="{ 'is-below': pos.below }"
      :style="{ left: `${pos.x}px`, top: `${pos.y}px` }"
      role="toolbar"
      aria-label="選取的文字"
      @mousedown.prevent
    >
      <span class="count num">{{ [...text].length }} 字</span>
      <button type="button" @click="copy('text')">{{ copied === 'text' ? '已複製 ✓' : '複製' }}</button>
      <button type="button" @click="copy('link')">{{ copied === 'link' ? '連結已複製 ✓' : '分享這段' }}</button>
    </div>
  </Transition>
</template>

<style scoped>
.sel-bar {
  position: fixed;
  z-index: 95;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 999px;
  background: var(--night);
  color: #fff;
  box-shadow:
    inset 0 0 0 1px var(--night-line),
    0 14px 32px -12px rgb(0 0 0 / 0.6);
  transform: translate(-50%, -100%);
  transform-origin: 50% 100%;
}
.sel-bar.is-below {
  transform: translate(-50%, 0);
  transform-origin: 50% 0;
}
/* 小三角形指向選取的文字 */
.sel-bar::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -5px;
  width: 10px;
  height: 10px;
  background: var(--night);
  transform: translateX(-50%) rotate(45deg);
  border-radius: 2px;
}
.sel-bar.is-below::after {
  bottom: auto;
  top: -5px;
}
.count {
  padding: 0 10px 0 12px;
  font-variant-numeric: tabular-nums;
  font-size: 0.75rem;
  color: var(--on-hero-2);
}
button {
  position: relative;
  z-index: 1;
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 700;
  transition: background var(--dur-1);
}
button:hover {
  background: rgb(255 255 255 / 0.12);
}
.sel-enter-active {
  transition: opacity var(--dur-1) var(--ease-out), scale var(--dur-2) var(--ease-spring), translate var(--dur-2) var(--ease-out);
}
.sel-leave-active {
  transition: opacity 0.15s, scale 0.15s;
}
.sel-enter-from {
  opacity: 0;
  scale: 0.85;
  translate: 0 6px;
}
.sel-leave-to {
  opacity: 0;
  scale: 0.95;
}
</style>
