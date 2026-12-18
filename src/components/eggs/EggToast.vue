<script setup>
// 解鎖彩蛋：像遊戲的成就卡。卡片背面（紫色、問號）先出現在畫面中間，翻過來是這顆彩蛋：
// 編號、名字、這次找到第幾個（一排小格子，剛找到的那格最後亮起來），4.5 秒後收起，點一下也會收起。
// 一次只出現一張，連續解鎖就排隊。沒登入找到的照樣翻卡，但會說登入才會記下來。
// 2026-12-16 從「底部一條黑底提示」改成這樣（使用者說太 AI，要像真的遊戲解鎖）。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { EGGS, found } from '@/eggs'
import { burst } from '@/eggs/effects'
import { reducedMotion } from '@/utils/motion'
import { canForce } from '@/utils/mobileApp'

const current = ref(null)
const flipped = ref(false)
const card = ref(null)
const queue = []
let timers = []

const no = computed(() => (current.value ? EGGS.findIndex((e) => e.id === current.value.egg.id) + 1 : 0))
const pips = computed(() => EGGS.map((e) => ({ id: e.id, got: !!found.value[e.id], now: e.id === current.value?.egg.id })))

function later(fn, ms) {
  timers.push(setTimeout(fn, ms))
}
function next() {
  current.value = queue.shift() ?? null
  flipped.value = false
  if (!current.value) return
  const calm = reducedMotion()
  later(() => {
    flipped.value = true
    const r = card.value?.getBoundingClientRect()
    if (r && !calm) burst(r.left + r.width / 2, r.top + r.height / 2)
  }, calm ? 0 : 650)
  if (!current.value.hold) later(close, 4800)
}
function onUnlock(e) {
  queue.push({ ...e.detail, key: Date.now() })
  if (!current.value) next()
}
function close() {
  timers.forEach(clearTimeout)
  timers = []
  current.value = null
}
function onLeave() {
  if (queue.length) next()
}
onMounted(() => {
  window.addEventListener('egg-unlocked', onUnlock)
  // 預覽網址加 ?egg=merge 可以直接看解鎖卡，點一下才收（不會真的解鎖；正式站沒有）
  const id = canForce() && new URLSearchParams(location.search).get('egg')
  const egg = id && EGGS.find((e) => e.id === id)
  if (egg) setTimeout(() => onUnlock({ detail: { egg, count: 3, total: EGGS.length, hold: true } }), 2500)
})
onBeforeUnmount(() => {
  window.removeEventListener('egg-unlocked', onUnlock)
  timers.forEach(clearTimeout)
})
</script>

<template>
  <Transition name="egg-unlock" @after-leave="onLeave">
    <div v-if="current" :key="current.key" class="egg-unlock" aria-live="polite" data-clickable @click="close">
      <div ref="card" class="card" :class="{ flipped }">
        <!-- 背面 -->
        <div class="face back" aria-hidden="true">
          <svg viewBox="0 0 12 14" shape-rendering="crispEdges">
            <path d="M4 0h4v1h1v1h1v2h1v3h1v4h-1v1h-1v1H9v1H3v-1H2v-1H1v-1H0V7h1V4h1V2h1V1h1z" />
          </svg>
          <b>?</b>
        </div>
        <!-- 正面 -->
        <div class="face front">
          <span class="no num">No.{{ String(no).padStart(2, '0') }}</span>
          <span class="egg" aria-hidden="true">
            <svg viewBox="0 0 12 14" shape-rendering="crispEdges">
              <path d="M4 0h4v1h1v1h1v2h1v3h1v4h-1v1h-1v1H9v1H3v-1H2v-1H1v-1H0V7h1V4h1V2h1V1h1z" />
            </svg>
          </span>
          <span class="label">找到彩蛋</span>
          <strong class="name">{{ current.egg.name }}</strong>
          <template v-if="current.guest">
            <span class="note">登入學校帳號，找到的才會記下來</span>
          </template>
          <template v-else>
            <ol class="pips" aria-hidden="true">
              <li v-for="p in pips" :key="p.id" :class="{ got: p.got && !p.now, now: p.now }"></li>
            </ol>
            <span class="note">第 {{ current.count }} 個，共 {{ current.total }} 個</span>
          </template>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.egg-unlock {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 0.28);
  cursor: pointer;
  perspective: 900px;
}
.card {
  position: relative;
  width: min(220px, 62vw);
  aspect-ratio: 5 / 7;
  transform-style: preserve-3d;
  transition: transform 0.6s cubic-bezier(0.23, 1, 0.32, 1);
  animation: card-in 0.5s cubic-bezier(0.23, 1, 0.32, 1) both;
}
.card.flipped {
  transform: rotateY(180deg);
}
.face {
  position: absolute;
  inset: 0;
  display: grid;
  border-radius: 18px;
  backface-visibility: hidden;
  box-shadow: 0 24px 60px -16px rgb(0 0 0 / 0.55);
}
.back {
  place-items: center;
  align-content: center;
  gap: 10px;
  background: var(--brand);
  color: #fff;
  background-image: repeating-linear-gradient(45deg, rgb(255 255 255 / 0.07) 0 2px, transparent 2px 12px);
}
.back svg {
  width: 54px;
  fill: rgb(255 255 255 / 0.9);
}
.back b {
  font-size: 1.5rem;
}
.front {
  transform: rotateY(180deg);
  grid-template-rows: auto 1fr auto auto auto auto;
  justify-items: center;
  padding: 14px 14px 16px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: 0 0 0 1px var(--line), 0 24px 60px -16px rgb(0 0 0 / 0.55);
  text-align: center;
}
.no {
  justify-self: start;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink-3);
}
.egg {
  display: grid;
  place-items: center;
}
.egg svg {
  width: 46px;
  fill: var(--brand);
}
.flipped .egg svg {
  animation: egg-hop 0.7s cubic-bezier(0.23, 1, 0.32, 1) 0.45s both;
}
.label {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.name {
  margin-top: 2px;
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.25;
}
.pips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.pips li {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: var(--line-strong);
}
.pips li.got {
  background: var(--ink);
}
.pips li.now {
  background: var(--line-strong);
}
.flipped .pips li.now {
  animation: pip-on 0.3s cubic-bezier(0.23, 1, 0.32, 1) 0.9s both;
}
.note {
  margin-top: 8px;
  font-size: 0.75rem;
  color: var(--ink-3);
}
@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.92);
  }
}
@keyframes egg-hop {
  0% { transform: translateY(0); }
  35% { transform: translateY(-10px) rotate(-8deg); }
  65% { transform: translateY(0) rotate(5deg); }
  100% { transform: none; }
}
@keyframes pip-on {
  from { background: var(--line-strong); transform: scale(0.6); }
  to { background: var(--brand); transform: scale(1.25); }
}
.egg-unlock-enter-active {
  transition: background 0.25s ease-out;
}
.egg-unlock-enter-from {
  background: transparent;
}
.egg-unlock-leave-active {
  transition: opacity 0.22s ease-out;
}
.egg-unlock-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .card,
  .flipped .egg svg,
  .flipped .pips li.now {
    animation: none;
    transition: none;
  }
  .flipped .pips li.now {
    background: var(--brand);
  }
}
</style>
