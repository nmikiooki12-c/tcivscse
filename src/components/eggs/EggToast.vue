<script setup>
// 解鎖彩蛋時從下面浮上來的提示（黑白反轉的一條，3.5 秒後收起）。一次只顯示一個，連續解鎖就排隊。
import { onBeforeUnmount, onMounted, ref } from 'vue'

const current = ref(null)
const queue = []
let timer = 0

function next() {
  current.value = queue.shift() ?? null
  if (current.value) timer = setTimeout(() => (current.value = null), 3500)
}
function onUnlock(e) {
  queue.push({ ...e.detail, key: Date.now() })
  if (!current.value) next()
}
function onLeave() {
  if (queue.length) next()
}
onMounted(() => window.addEventListener('egg-unlocked', onUnlock))
onBeforeUnmount(() => {
  window.removeEventListener('egg-unlocked', onUnlock)
  clearTimeout(timer)
})
</script>

<template>
  <div class="egg-toast-wrap" aria-live="polite">
    <Transition name="egg-toast" @after-leave="onLeave">
      <div v-if="current" :key="current.key" class="egg-toast" @click="current = null">
        <span class="egg-toast-kicker">EASTER EGG <span class="num">{{ current.count }}/{{ current.total }}</span></span>
        <span class="egg-toast-name">解鎖「{{ current.egg.name }}」</span>
        <span class="egg-toast-hint">終端機打 eggs 看收集進度</span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.egg-toast-wrap {
  position: fixed;
  left: 50%;
  bottom: calc(var(--nav-space) + env(safe-area-inset-bottom) + 20px);
  z-index: 1200;
  transform: translateX(-50%);
  pointer-events: none;
}
.egg-toast {
  display: grid;
  gap: 2px;
  min-width: 240px;
  padding: 12px 18px 13px;
  border-radius: 14px;
  background: var(--band-bg);
  color: var(--band-fg);
  box-shadow: 0 18px 40px -20px rgb(0 0 0 / 0.5);
  pointer-events: auto;
  cursor: pointer;
}
.egg-toast-kicker {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  letter-spacing: 0.08em;
  opacity: 0.6;
}
.egg-toast-name {
  font-size: 1rem;
  font-weight: 800;
}
.egg-toast-hint {
  font-size: 0.75rem;
  opacity: 0.6;
}
.egg-toast-enter-active,
.egg-toast-leave-active {
  transition: transform var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out);
}
.egg-toast-enter-from,
.egg-toast-leave-to {
  opacity: 0;
  transform: translateY(16px);
}
@media (prefers-reduced-motion: reduce) {
  .egg-toast-enter-active,
  .egg-toast-leave-active {
    transition: opacity var(--dur-1);
  }
  .egg-toast-enter-from,
  .egg-toast-leave-to {
    transform: none;
  }
}
</style>
