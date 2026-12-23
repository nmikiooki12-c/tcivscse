<script setup>
// 找到彩蛋：一顆玻璃蛋從上面掉下來、站穩、晃兩下，底下升起一盒十二顆的蛋盒，蛋跳進自己的那一格，旁邊的蛋跟著震一下。
// 一眼就知道找到哪一顆、還差幾顆。畫面不擋（背後的頁面照樣能點），點蛋盒就收起來。
// - 遊戲開著的時候不出來，關掉遊戲才把蛋帶回來（src/eggs/stage.js 記有沒有遊戲開著）
// - 一次只出現一顆，連續找到就排隊；第十二顆放進去之後接著播結局（EggFinale.vue）
// - 沒登入：蛋盒裡只有這次找到的，會說登入才留得住
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { EGGS, found, isFound } from '@/eggs'
import { playing } from '@/eggs/stage'
import { buzz } from '@/utils/haptics'
import { reducedMotion } from '@/utils/motion'
import { canForce } from '@/utils/mobileApp'
import EggArt from './EggArt.vue'

const OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const current = ref(null)
const landed = ref(false)
const hero = ref(null)
const box = ref(null)
const queue = []
let timers = []
let run = 0

const left = computed(() => (current.value ? current.value.total - current.value.count : 0))
const slots = computed(() => {
  const now = current.value?.egg.id
  return EGGS.map((e) => ({ id: e.id, now: e.id === now, got: e.id === now ? landed.value : current.value?.guest ? isFound(e.id) : current.value?.fake ? current.value.fake.includes(e.id) : !!found.value[e.id] }))
})

const later = (fn, ms) => timers.push(setTimeout(fn, ms))
function onUnlock(e) {
  queue.push({ ...e.detail, key: performance.now() })
  // 遊戲是在同一刻打開的，等它登記好再看要不要排隊
  setTimeout(next, 60)
}
function next() {
  if (current.value || playing.value || !queue.length) return
  current.value = queue.shift()
  landed.value = false
  nextTick(play)
}
watch(playing, (n) => !n && setTimeout(next, 420))

async function play() {
  const id = ++run
  const el = hero.value
  const b = box.value
  if (!el || !b) return
  const slot = b.querySelector('.now')
  if (reducedMotion()) {
    el.style.display = 'none'
    landed.value = true
    return later(done, 4200)
  }
  // 蛋盒還沒開始動，先量好那一格在哪裡
  const s = slot.getBoundingClientRect()
  const h = el.getBoundingClientRect()
  const to = { x: s.left + s.width / 2 - (h.left + h.width / 2), y: s.top + s.height / 2 - (h.top + h.height / 2), k: s.width / h.width }
  b.animate([{ opacity: 0, transform: 'translateY(48px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 620, easing: OUT, fill: 'backwards' })
  // 掉下來：碰到地板壓扁一下、彈一下、站穩
  const drop = -(h.top + h.height + 40)
  el.animate(
    [
      { transform: `translateY(${drop}px) rotate(-24deg)`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: 'translateY(0) rotate(0) scale(1.14, 0.84)', offset: 0.42, easing: OUT },
      { transform: 'translateY(-34px) rotate(5deg) scale(0.96, 1.05)', offset: 0.68, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
      { transform: 'translateY(0) rotate(0) scale(1.06, 0.93)', offset: 0.88, easing: OUT },
      { transform: 'none' }
    ],
    { duration: 860 }
  )
  later(() => buzz('tap'), 360)
  // 晃兩下
  el.animate([0, -10, 8, -6, 4, 0].map((r) => ({ transform: `rotate(${r}deg)`, easing: 'ease-in-out' })), { duration: 640, delay: 940 })
  // 跳進蛋盒：弧線，先蹲一下
  const n = 14
  const path = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const up = -4 * Math.min(120, h.top * 0.5) * t * (1 - t)
    return { transform: `translate(${to.x * t}px, ${to.y * t + up}px) rotate(${360 * t * Math.sign(to.x || 1)}deg) scale(${1 + (to.k - 1) * t})` }
  })
  const jump = el.animate(path, { duration: 560, delay: 1720, easing: 'cubic-bezier(0.45, 0, 0.6, 1)', fill: 'forwards' })
  await jump.finished.catch(() => {})
  if (id !== run || !current.value) return
  el.style.display = 'none'
  landed.value = true
  buzz('good')
  // 旁邊的蛋被震一下：離得越近跳得越高
  const all = [...b.querySelectorAll('.slot')]
  const at = all.indexOf(slot)
  all.forEach((o, i) => {
    const far = Math.abs(i - at)
    if (o === slot) o.animate([{ transform: 'scale(1.22, 0.8)' }, { transform: 'scale(0.94, 1.08)' }, { transform: 'none' }], { duration: 420, easing: OUT })
    else if (far < 5) o.animate([{ transform: 'none' }, { transform: `translateY(${-9 / far}px) rotate(${(i < at ? -8 : 8) / far}deg)` }, { transform: 'none' }], { duration: 340, delay: far * 36, easing: 'ease-out' })
  })
  later(done, left.value ? 3000 : 1500)
}
function done() {
  const full = current.value && !current.value.guest && left.value === 0
  close()
  if (full) setTimeout(() => window.dispatchEvent(new Event('egg-finale')), 260)
}
function close() {
  run++
  timers.forEach(clearTimeout)
  timers = []
  current.value = null
}
onMounted(() => {
  window.addEventListener('egg-unlocked', onUnlock)
  // 預覽網址加 ?egg=teapot 可以直接看（不會真的解鎖；?n=12 看最後一顆；正式站沒有）
  const q = canForce() && new URLSearchParams(location.search)
  const egg = q && EGGS.find((e) => e.id === q.get('egg'))
  if (!egg) return
  const n = Math.max(1, Math.min(EGGS.length, Number(q.get('n')) || 5))
  const fake = EGGS.filter((e) => e !== egg).slice(0, n - 1).map((e) => e.id)
  setTimeout(() => onUnlock({ detail: { egg, count: n, total: EGGS.length, fake } }), 2500)
})
onBeforeUnmount(() => {
  window.removeEventListener('egg-unlocked', onUnlock)
  timers.forEach(clearTimeout)
})
</script>

<template>
  <Transition name="found" @after-leave="next">
    <div v-if="current" :key="current.key" class="found" aria-live="polite">
      <span ref="hero" class="hero" aria-hidden="true"><EggArt :id="current.egg.id" /></span>
      <button ref="box" type="button" class="box" @click="done">
        <span class="text">
          <strong>{{ current.egg.name }}</strong>
          <span v-if="current.guest">登入學校帳號，找到的彩蛋才會留在蛋盒裡</span>
          <span v-else-if="left" class="num">第 {{ current.count }} 顆，還有 {{ left }} 顆</span>
          <span v-else class="num">第 {{ current.total }} 顆，蛋盒滿了</span>
        </span>
        <span class="slots" aria-hidden="true">
          <span v-for="s in slots" :key="s.id" class="slot" :class="{ now: s.now }"><EggArt :id="s.id" :key="String(s.got)" :got="s.got" /></span>
        </span>
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.found {
  position: fixed;
  inset: 0;
  z-index: 1200;
  pointer-events: none;
}
/* 蛋要飛在蛋盒前面，才看得到它跳進去 */
.hero {
  position: absolute;
  z-index: 1;
  left: 50%;
  top: 40%;
  width: 132px;
  margin: -84px 0 0 -66px;
  transform-origin: 50% 88%;
  filter: drop-shadow(0 18px 22px rgb(20 14 44 / 0.28));
  will-change: transform;
}
.box {
  position: absolute;
  left: 50%;
  bottom: calc(max(var(--nav-space), env(safe-area-inset-bottom)) + 16px);
  display: grid;
  gap: 14px;
  width: min(420px, calc(100vw - 32px));
  margin-left: calc(min(420px, 100vw - 32px) / -2);
  padding: 18px 20px 20px;
  border: 1px solid var(--glass-border);
  border-radius: 28px;
  background: var(--glass-bg-strong);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: blur(20px) saturate(1.7);
  backdrop-filter: blur(20px) saturate(1.7);
  color: var(--ink);
  text-align: left;
  pointer-events: auto;
}
.text {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 14px;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.text strong {
  font-size: 1.375rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink);
}
.slots {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px 12px;
}
.slot {
  justify-self: center;
  width: min(100%, 44px);
  transform-origin: 50% 90%;
}
.found-leave-active {
  transition: opacity 0.2s var(--ease-out), transform 0.2s var(--ease-out);
}
.found-leave-to {
  opacity: 0;
  transform: translateY(16px);
}
</style>
