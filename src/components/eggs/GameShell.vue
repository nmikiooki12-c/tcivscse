<script setup>
// 小遊戲共用的外框（2026-12-23）：標題列、分數卡、舞台、浮在舞台上的說明卡、右邊的怎麼玩。樣子照貪吃蛇那套，
// 疊大樓、桌上曲棍球、玻璃滾球都用這個。手機：分數一列在上面，舞台吃掉剩下的高度。
// 插槽：預設（舞台裡的東西）、score（換掉整個分數）、msg（說明／結果）、how（怎麼玩的 <li>）、side（右欄再加的東西）
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useEggStage } from '@/eggs/stage'
import { flying } from '@/eggs/portal'

defineProps({
  name: { type: String, required: true },
  tag: { type: String, required: true }, // 例：STACK
  score: { type: Number, default: 0 },
  best: { type: Number, default: 0 },
  digits: { type: Number, default: 3 },
  state: { type: String, required: true }, // ready | playing | paused | over
  mode: { type: String, required: true } // useGame3D 的 mode
})
const emit = defineEmits(['close', 'pause', 'key'])
useEggStage()
const bump = ref(false)
defineExpose({
  /** 得分時數字跳一下 */
  hop() {
    bump.value = false
    requestAnimationFrame(() => (bump.value = true))
  }
})
const pad = (n, d) => String(n).padStart(d, '0')
const onKey = (e) => (e.key === 'Escape' ? emit('close') : emit('key', e))
const onHide = () => document.hidden && emit('pause') // 切到別的 App：自動暫停
let prevOverflow = ''
onMounted(() => {
  prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onHide)
})
onBeforeUnmount(() => {
  document.documentElement.style.overflow = prevOverflow
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onHide)
})
const reload = () => location.reload()
</script>

<template>
  <div class="egg" role="dialog" aria-modal="true" :aria-label="name">
    <header class="egg-top">
      <span class="egg-tag">TCIVS / CSE <b>—</b> {{ tag }}.EXE</span>
      <button class="egg-close" aria-label="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
    </header>
    <div class="egg-body">
      <div class="egg-score">
        <slot name="score">
          <span class="label">SCORE</span>
          <strong class="big num" :class="{ bump, long: digits > 3 }" data-no-i18n @animationend="bump = false">{{ pad(score, digits) }}</strong>
          <span class="best num"><span class="label">BEST</span> {{ pad(best, digits) }}</span>
        </slot>
      </div>
      <div class="egg-board">
        <slot />
        <Transition name="card">
          <div v-if="mode === 'failed'" class="egg-msg is-over">
            <strong>畫面沒載入</strong>
            <span>可能是網路斷了，或網站剛好更新，重新整理就好。</span>
            <div class="acts"><button type="button" class="btn" @click="reload">重新整理</button></div>
          </div>
          <div v-else-if="state !== 'playing' && mode === 'on' && !flying" :key="state" class="egg-msg" :class="`is-${state}`">
            <slot name="msg" />
          </div>
        </Transition>
      </div>
      <aside class="egg-ctrl">
        <div class="egg-card how">
          <span class="label">怎麼玩</span>
          <ul><slot name="how" /></ul>
        </div>
        <slot name="side" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.egg {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  padding: calc(env(safe-area-inset-top) + 16px) var(--gutter) calc(env(safe-area-inset-bottom) + 16px);
  background: var(--bg);
  color: var(--ink);
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  touch-action: none; /* 滑到舞台外面也不要捲頁 */
  animation: egg-in var(--dur-3) var(--ease-out);
}
@keyframes egg-in {
  from {
    clip-path: circle(0 at var(--egg-x, 50%) var(--egg-y, 50%));
  }
  to {
    clip-path: circle(var(--egg-r, 150%) at var(--egg-x, 50%) var(--egg-y, 50%));
  }
}
.egg-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
}
.egg-tag {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  color: var(--ink-3);
}
.egg-tag b {
  color: var(--ink);
}
.egg-close {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: 999px;
  font-size: 1.25rem;
  line-height: 1;
}
.key {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.egg-body {
  flex: 1;
  display: grid;
  grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
  gap: 12px;
  min-height: 0;
}
.egg-score {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  column-gap: 14px;
}
.egg-score > :deep(.label:first-child) {
  grid-column: 1 / -1;
}
.label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  color: var(--ink-3);
}
.big {
  font-size: 3.5rem;
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: -0.05em;
}
.big.bump {
  animation: bump var(--dur-2) var(--ease-spring);
}
@keyframes bump {
  40% {
    transform: translateY(-6px);
  }
}
.best {
  justify-self: end;
  font-family: var(--font-mono);
  font-size: 0.875rem;
}
.egg-board {
  position: relative;
  min-height: 0;
  margin-inline: calc(var(--gutter) * -1);
}
.egg-board :deep(canvas) {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  touch-action: none;
  outline: none;
  transition: opacity var(--dur-3) var(--ease-out);
}
.egg-board :deep(canvas.is-on) {
  opacity: 1;
}
.egg-ctrl {
  display: none;
  touch-action: pan-y;
}
@media (min-width: 900px) {
  .egg-body {
    grid-template: minmax(0, 1fr) / 250px minmax(0, 760px) 250px;
    align-items: center;
    justify-content: center;
    gap: 32px;
  }
  .egg-score {
    grid-template-columns: 1fr;
  }
  .big {
    font-size: 6.5rem;
  }
  .best {
    justify-self: start;
    margin-top: 8px;
  }
  .egg-board {
    height: 100%;
    margin-inline: 0;
  }
  /* 東西滑出舞台時淡掉，不要被切一刀 */
  .egg-board :deep(canvas) {
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent);
    mask-image: linear-gradient(90deg, transparent, #000 5%, #000 95%, transparent);
  }
  .egg-ctrl {
    display: grid;
    gap: 14px;
  }
}
@media (min-width: 900px) and (max-width: 1180px) {
  .egg-body {
    grid-template-columns: 200px minmax(0, 1fr) 210px;
    gap: 16px;
  }
  .big {
    font-size: 5rem;
  }
}
/* 四位數的分數：小一號，放得進分數卡 */
@media (min-width: 900px) {
  .big.long {
    font-size: 4.75rem;
  }
}
@media (min-width: 900px) and (max-width: 1180px) {
  .big.long {
    font-size: 3.5rem;
  }
}
.how ul {
  margin: 10px 0 0;
  padding-left: 18px;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--ink-2);
}
/* 說明和結果：浮在舞台上的一塊玻璃，後面還看得到 */
.egg-msg {
  position: absolute;
  left: 50%;
  bottom: 5%;
  display: grid;
  justify-items: center;
  gap: 4px;
  width: max-content;
  min-width: min(280px, 72vw);
  max-width: min(360px, 88vw);
  padding: 20px 24px 22px;
  border: 1px solid var(--glass-border);
  border-radius: 28px;
  background: var(--glass-bg-strong);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: blur(14px) saturate(1.5);
  backdrop-filter: blur(14px) saturate(1.5);
  text-align: center;
  transform: translateX(-50%);
}
.egg-msg.is-paused {
  bottom: auto;
  top: 50%;
  transform: translate(-50%, -50%);
}
.egg-msg :deep(strong) {
  font-size: 1.375rem;
  font-weight: 800;
  letter-spacing: -0.01em;
}
.egg-msg :deep(span) {
  text-wrap: balance;
  color: var(--ink-2);
  font-size: 0.9375rem;
}
.egg-msg :deep(.final) {
  font-size: 4rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.05em;
  color: var(--ink);
}
.egg-msg :deep(.final small) {
  margin-left: 6px;
  font-size: 1rem;
  letter-spacing: 0;
}
.egg-msg :deep(.acts) {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 12px;
}
/* 舞台上面中間的一行字：現在怎麼了（完美、進球、剛剛好） */
.egg-board :deep(.call) {
  position: absolute;
  top: 3%;
  left: 0;
  right: 0;
  margin: 0;
  text-align: center;
  font-size: 1rem;
  font-weight: 700;
  color: var(--ink-2);
  pointer-events: none;
}
.egg-board :deep(.call b) {
  display: inline-block;
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--brand);
  animation: call 260ms var(--ease-out);
}
.egg-board :deep(.call b.bad) {
  color: var(--exam);
}
@keyframes call {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.95);
  }
}
.card-enter-active {
  transition: opacity var(--dur-2) var(--ease-out), scale var(--dur-2) var(--ease-out);
}
.card-enter-active.is-over {
  transition-delay: 700ms; /* 先看完最後發生什麼事 */
}
.card-leave-active {
  transition: opacity 0.14s var(--ease-out);
}
.card-enter-from {
  opacity: 0;
  scale: 0.95;
}
.card-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .egg,
  .big.bump,
  .egg-board :deep(.call b) {
    animation: none;
  }
}
</style>
