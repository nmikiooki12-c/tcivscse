<script setup>
// 找到彩蛋：一顆玻璃蛋從上面掉下來，裡面的小東西跟著轉，底下升起一盒十二顆的蛋盒，蛋跳進自己的那一格，旁邊的蛋跟著震一下。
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
const canvas = ref(null)
const live = ref(false) // 3D 的小東西畫出來了
const queue = []
let timers = []
let run = 0
let born = 0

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

// 掉下來 → 彈兩下 → 晃到停 → 蹲一下跳進蛋盒：整段先照重力算好，一格一格交給瀏覽器播，中間不會有接縫
const LAND = 0.4
const LEAP = 1.95
const FLY = 0.56
function motion(fall, to, arc) {
  const frames = []
  const spring = (t, at, a) => (t < at ? 0 : a * Math.exp(-(t - at) * 9) * Math.cos((t - at) * 24))
  // 三段落下：第一段從畫面上面，後兩段是彈起來的高度
  const hops = [[0, LAND, fall], [LAND, 0.36, 40], [LAND + 0.36, 0.2, 11]]
  const end = LEAP + FLY
  for (let t = 0; t < end; t += 1 / 60) {
    let y = 0
    if (t < LAND) y = -fall * (1 - (t / LAND) ** 2)
    else for (const [at, long, high] of hops.slice(1)) if (t >= at && t < at + long) y = -4 * high * ((t - at) / long) * (1 - (t - at) / long)
    let sq = spring(t, LAND, 0.17) + spring(t, LAND + 0.36, 0.07) + spring(t, LAND + 0.56, 0.03)
    const r = t < LAND ? -22 * (1 - t / LAND) : 11 * Math.exp(-(t - LAND) * 1.7) * Math.sin((t - LAND) * 11)
    let x = t < LAND ? 0 : r * 0.5 // 底是圓的，晃的時候會跟著滾
    let turn = r
    let k = 1
    const crouch = (t - (LEAP - 0.2)) / 0.2
    if (crouch > 0 && crouch < 1) sq += Math.sin(crouch * Math.PI * 0.5) * 0.13
    if (t >= LEAP) {
      const q = (t - LEAP) / FLY
      const e = q * q * (3 - 2 * q) * 0.35 + q * 0.65
      x = to.x * e
      y = to.y * e - 4 * arc * e * (1 - e)
      turn = 360 * e * Math.sign(to.x || 1)
      k = 1 + (to.k - 1) * e
      sq = 0.13 * Math.cos(Math.min(1, q * 5) * Math.PI) * Math.max(0, 1 - q * 2.4)
    }
    frames.push({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg) scale(${(k * (1 + sq * 0.8)).toFixed(4)}, ${(k * (1 - sq)).toFixed(4)})` })
  }
  frames.push({ transform: `translate(${to.x}px, ${to.y}px) rotate(${360 * Math.sign(to.x || 1)}deg) scale(${to.k})` })
  return [frames, { duration: end * 1000, easing: 'linear', fill: 'forwards' }]
}

// 蛋裡面的小東西換成真的 3D：落地時轉起來、晃一晃，跳之前剛好轉回正面。沒下載到、沒有 WebGL 就用圖
let charm = null
async function load3d(id) {
  try {
    const { createEgg3D } = await import('@/eggs/three/egg3d')
    if (id !== run || !canvas.value) return
    const c = createEgg3D(canvas.value, current.value.egg.id)
    if (performance.now() - born > 1500) return c.dispose()
    charm = c
    c.render(0)
    live.value = true
    c.spin(performance.now() - born < 700 ? 17 : 11)
    let last = performance.now()
    const loop = () => {
      if (charm !== c) return
      const now = performance.now()
      c.render((now - last) / 1000)
      last = now
      requestAnimationFrame(loop)
    }
    loop()
  } catch (e) {
    console.warn('蛋裡面用圖就好', e)
  }
}
function drop3d() {
  charm?.dispose()
  charm = null
  live.value = false
}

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
  born = performance.now()
  // 蛋盒還沒開始動，先量好那一格在哪裡
  const s = slot.getBoundingClientRect()
  const h = el.getBoundingClientRect()
  const k = s.width / h.width
  // 轉的中心在蛋的下面一點，縮小之後要對準格子的底
  const to = { x: s.left + s.width / 2 - (h.left + h.width / 2), y: s.top + s.height * 0.88 - (h.top + h.height * 0.88), k }
  b.animate([{ opacity: 0, transform: 'translateY(48px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 700, easing: OUT, fill: 'backwards' })
  const jump = el.animate(...motion(h.top + h.height + 40, to, Math.min(120, h.top * 0.5)))
  later(() => (buzz('tap'), charm?.jolt(3.4, 2.2)), LAND * 1000)
  later(() => charm?.jolt(1.2, -1.4), (LAND + 0.36) * 1000)
  load3d(id)
  await jump.finished.catch(() => {})
  if (id !== run || !current.value) return
  el.style.display = 'none'
  drop3d()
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
  drop3d()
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
      <span ref="hero" class="drop" aria-hidden="true">
        <canvas ref="canvas" :class="{ live }"></canvas>
        <EggArt :id="live ? 'none' : current.egg.id" />
      </span>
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
/* 蛋是透明的，後面的字會透過來：出現的這幾秒先把頁面淡掉，放進蛋盒再還給它（不擋點擊） */
.found::before {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--bg);
  animation: found-veil 2.7s linear both;
}
@keyframes found-veil {
  0%,
  100% {
    opacity: 0;
  }
  10%,
  82% {
    opacity: 0.84;
  }
}
/* 名字不要叫 hero：會吃到頁首（base.css）的白底 */
/* 蛋要飛在蛋盒前面，才看得到它跳進去 */
.drop {
  position: absolute;
  z-index: 1;
  left: 50%;
  top: 40%;
  width: 144px;
  margin: -92px 0 0 -72px;
  transform-origin: 50% 88%;
  will-change: transform;
}
/* 蛋的影子：畫一塊就好，不用 filter（裡面的 3D 每一格都在動，手機會一直重算） */
.drop::before {
  content: '';
  position: absolute;
  inset: 34% -14% -16%;
  background: radial-gradient(closest-side, rgb(20 14 44 / 0.3), rgb(20 14 44 / 0.12) 55%, transparent);
}
.drop .egg-art {
  position: relative;
}
.drop canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  visibility: hidden;
}
.drop canvas.live {
  visibility: visible;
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
@media (prefers-reduced-motion: reduce) {
  .found::before {
    content: none;
  }
}
</style>
