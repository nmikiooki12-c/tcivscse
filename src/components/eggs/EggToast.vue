<script setup>
// 解鎖彩蛋時從下面彈上來的提示（黑白反轉的一條）：彈跳進場、噴出像素碎片、收集進度條，5 秒後收起。
// 一次只顯示一個，連續解鎖就排隊；點一下就收起。
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { burst } from '@/eggs/effects'

const current = ref(null)
const el = ref(null)
const queue = []
let timer = 0

async function next() {
  current.value = queue.shift() ?? null
  if (!current.value) return
  timer = setTimeout(() => (current.value = null), 5000)
  await nextTick()
  const r = el.value?.getBoundingClientRect()
  if (r) burst(r.left + 34, r.top + r.height / 2)
}
function onUnlock(e) {
  queue.push({ ...e.detail, key: Date.now() })
  if (!current.value) next()
}
function onLeave() {
  if (queue.length) next()
}
function close() {
  clearTimeout(timer)
  current.value = null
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
      <div v-if="current" ref="el" :key="current.key" class="egg-toast" @click="close">
        <span class="egg-icon" aria-hidden="true">
          <svg viewBox="0 0 12 14" shape-rendering="crispEdges">
            <path d="M4 0h4v1h1v1h1v2h1v3h1v4h-1v1h-1v1H9v1H3v-1H2v-1H1v-1H0V7h1V4h1V2h1V1h1z" />
          </svg>
        </span>
        <span class="egg-body">
          <span class="egg-toast-kicker">EASTER EGG 解鎖！</span>
          <span class="egg-toast-name">「{{ current.egg.name }}」</span>
          <span v-if="current.guest" class="egg-toast-hint">登入學校帳號後找到才會記錄</span>
          <span v-else class="egg-progress">
            <span class="bar"><span class="fill" :style="{ '--p': current.count / current.total }"></span></span>
            <span class="num">{{ current.count }}/{{ current.total }}</span>
          </span>
          <span v-if="!current.guest" class="egg-toast-hint">終端機打 eggs 看收集進度</span>
        </span>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.egg-toast-wrap {
  position: fixed;
  left: 50%;
  bottom: calc(var(--nav-space) + env(safe-area-inset-bottom) + 24px);
  z-index: 1200;
  transform: translateX(-50%);
  pointer-events: none;
}
.egg-toast {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 300px;
  max-width: calc(100vw - 32px);
  padding: 16px 22px 16px 18px;
  border-radius: 16px;
  overflow: hidden;
  background: var(--band-bg);
  color: var(--band-fg);
  box-shadow: 0 24px 60px -18px rgb(0 0 0 / 0.6);
  pointer-events: auto;
  cursor: pointer;
}
/* 進場時一道光掃過 */
.egg-toast::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 35%, color-mix(in srgb, var(--band-fg) 22%, transparent) 50%, transparent 65%);
  transform: translateX(-100%);
  animation: egg-shine 1.1s var(--ease-out) 0.25s;
  pointer-events: none;
}
.egg-icon svg {
  display: block;
  width: 34px;
  height: 40px;
  fill: currentColor;
  animation: egg-wobble 0.9s var(--ease-out) 0.15s;
  transform-origin: 50% 90%;
}
.egg-body {
  display: grid;
  gap: 3px;
}
.egg-toast-kicker {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  opacity: 0.7;
}
.egg-toast-name {
  font-size: 1.375rem;
  font-weight: 900;
  line-height: 1.2;
}
.egg-progress {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
}
.egg-progress .bar {
  flex: 1;
  height: 4px;
  min-width: 120px;
  background: color-mix(in srgb, var(--band-fg) 22%, transparent);
}
.egg-progress .fill {
  display: block;
  height: 100%;
  background: var(--band-fg);
  transform-origin: left;
  transform: scaleX(var(--p));
  animation: egg-fill 0.9s var(--ease-out) 0.3s backwards;
}
.egg-progress .num {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  font-weight: 700;
}
.egg-toast-hint {
  font-size: 0.75rem;
  opacity: 0.6;
}
@keyframes egg-shine {
  to { transform: translateX(100%); }
}
@keyframes egg-wobble {
  0%, 100% { transform: rotate(0); }
  20% { transform: rotate(-14deg); }
  45% { transform: rotate(11deg); }
  70% { transform: rotate(-5deg); }
}
@keyframes egg-fill {
  from { transform: scaleX(0); }
}
.egg-toast-enter-active {
  animation: egg-pop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.egg-toast-leave-active {
  transition: transform var(--dur-2) var(--ease-out), opacity var(--dur-2) var(--ease-out);
}
.egg-toast-leave-to {
  opacity: 0;
  transform: translateY(16px);
}
@keyframes egg-pop {
  from { opacity: 0; transform: translateY(40px) scale(0.6); }
  60% { opacity: 1; }
  to { transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  .egg-toast-enter-active { animation: none; }
  .egg-toast-leave-active { transition: opacity var(--dur-1); }
  .egg-toast-leave-to { transform: none; }
  .egg-toast::after,
  .egg-icon svg,
  .egg-progress .fill { animation: none; }
}
</style>
