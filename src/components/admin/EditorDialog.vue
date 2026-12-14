<script setup>
// 後台共用的編輯對話框（原生 <dialog>：會擋住背景、按 Esc 可以關、鍵盤焦點留在框裡）
import { ref, watch, onMounted } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  busy: { type: Boolean, default: false }
})
const emit = defineEmits(['close', 'submit'])

const el = ref(null)

function sync(open) {
  if (!el.value) return
  if (open && !el.value.open) el.value.showModal()
  if (!open && el.value.open) el.value.close()
}
watch(() => props.open, sync)
onMounted(() => sync(props.open))

// 點對話框外面（背景）也關閉；儲存中不能關
function onClick(e) {
  if (e.target === el.value && !props.busy) emit('close')
}
function onCancel(e) {
  e.preventDefault()
  if (!props.busy) emit('close')
}
</script>

<template>
  <dialog ref="el" class="editor" @click="onClick" @cancel="onCancel">
    <form class="editor-inner" @submit.prevent="emit('submit')">
      <header class="editor-head">
        <h2>{{ title }}</h2>
        <button type="button" class="close" aria-label="關閉" :disabled="busy" @click="emit('close')"><AppIcon name="close" :size="18" /></button>
      </header>
      <div class="editor-body">
        <slot />
      </div>
      <footer class="editor-foot">
        <slot name="actions" />
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.editor {
  width: min(640px, calc(100vw - 24px));
  max-height: calc(100dvh - 48px);
  padding: 0;
  border: 0;
  border-radius: 20px;
  box-shadow: 0 40px 80px -20px rgb(0 0 0 / 0.45);
  background: var(--surface);
  color: var(--ink);
}
.editor[open] {
  animation: pop var(--dur-2) var(--ease-spring);
}
.editor::backdrop {
  background: rgb(0 0 0 / 0.55);
  backdrop-filter: blur(4px);
}
@keyframes pop {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.97);
  }
}
.editor-inner {
  display: flex;
  flex-direction: column;
  max-height: inherit;
}
.editor-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px 12px;
}
.editor-head h2 {
  font-size: 1.25rem;
  font-weight: 800;
}
.close {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-ctl);
  background: var(--surface-2);
  color: var(--ink-2);
}
.close:hover:not(:disabled) {
  color: var(--ink);
}
.editor-body {
  display: grid;
  gap: 16px;
  padding: 8px 24px 20px;
  overflow-y: auto;
}
.editor-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 16px 24px 20px;
  border-top: 1px solid var(--line);
}
</style>
