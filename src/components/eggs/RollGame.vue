<script setup>
// 彩蛋：玻璃滾球。行事曆按住「今天」那一格打開（CalendarView.vue）。
// 球自己往前滾、越滾越快，玩家只管左右；珠子吃滿一條會衝刺，擋路的玻璃直接撞碎。
// 規則和關卡在 src/eggs/games/rollLogic.js，畫面在 three/roll3d.js。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { EGGS, foundCount, unlock } from '@/eggs'
import { buzz as shake } from '@/utils/haptics'
import { reducedMotion } from '@/utils/motion'
import { xmasOn } from '@/constants/xmas'
import { pushRecord } from '@/stores/scores'
import { CHARGE, EDGE, ROW, RUSH, autopilot, createRoll, stepRoll } from '@/eggs/games/rollLogic'
import { useGame3D } from '@/eggs/three/useGame3D'
import { flying } from '@/eggs/portal'
import GameShell from './GameShell.vue'
import GameBoard from './GameBoard.vue'

const emit = defineEmits(['close'])
const BEST_KEY = 'egg-roll-best'
const canvas = ref(null)
const shell = ref(null)
const meter = ref(null)
const state = ref('ready')
const score = ref(0)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const meters = ref(0)
const why = ref('')
const record = ref(false)
const rushing = ref(false)
const call = ref(null) // 上面那行字：衝刺、擦邊
const touch = window.matchMedia('(pointer: coarse)').matches
const reduced = reducedMotion()
let g = createRoll()
let overAt = 0
let callTimer = 0
let waitOver = 0 // 撞到後先看一下碎掉的樣子，再出現結果
const keys = new Set()
// iPhone 在滑動中不給觸感，只有能震動的手機才震
const buzz = (kind) => navigator.vibrate && shake(kind)

const { mode } = useGame3D(
  async () => {
    const { createRoll3D } = await import('@/eggs/three/roll3d')
    return createRoll3D(canvas.value, { reduced, xmas: xmasOn.value, gold: foundCount() === EGGS.length })
  },
  (dt, now, v) => {
    if (state.value === 'playing') {
      if (g.over) {
        g.events = []
        waitOver -= dt
        if (waitOver <= 0) finish()
      } else {
        if (keys.size) put(g.aim + (has('ArrowRight', 'KeyD') - has('ArrowLeft', 'KeyA')) * 17 * dt)
        for (const e of stepRoll(g, dt)) onEvent(e)
        score.value = g.score
        // 衝刺條：吃珠子變長，衝刺時倒數變短
        const k = g.rush > 0 ? g.rush / RUSH : g.charge / CHARGE
        if (meter.value) meter.value.style.transform = `translateX(${(k - 1) * 100}%)`
      }
    } else if (state.value === 'ready') {
      autopilot(g)
      stepRoll(g, dt * 0.7)
      if (g.over) g = createRoll()
    } else g.events = []
    v.render(dt, now, { g, idle: state.value === 'ready', away: flying.value })
  }
)
const has = (...codes) => +codes.some((c) => keys.has(c))

function say(text) {
  call.value = { text, id: performance.now() }
  clearTimeout(callTimer)
  callTimer = setTimeout(() => (call.value = null), 900)
}
function onEvent(e) {
  if (e.type === 'gem') buzz('tap')
  else if (e.type === 'near') buzz('tap'), say('擦邊 +3')
  else if (e.type === 'rush') buzz('big'), (rushing.value = true), say('衝刺')
  else if (e.type === 'calm') rushing.value = false
  else if (e.type === 'smash') buzz('good'), shell.value?.hop()
  else if (e.type === 'over') {
    buzz('bad')
    why.value = e.why
    waitOver = e.why === 'crash' ? 0.75 : 0.25
  }
}
function finish() {
  state.value = 'over'
  overAt = performance.now()
  meters.value = Math.round(g.s / ROW)
  rushing.value = false
  if (score.value > best.value) {
    record.value = best.value > 0
    best.value = score.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch (e) {}
    pushRecord('roll', best.value)
  }
}
function start() {
  g = createRoll()
  finger = null
  score.value = 0
  record.value = false
  rushing.value = false
  call.value = null
  state.value = 'playing'
  canvas.value?.focus({ preventScroll: true })
}
function pause() {
  keys.clear()
  finger = null
  if (state.value === 'playing' && !g.over) state.value = 'paused'
}

// 手指：滑多少球就走多少，整個畫面都能滑，一次只認一根。滑鼠：球跟著游標左右走
let finger = null // { id, x }
const put = (x) => (g.aim = Math.max(-EDGE, Math.min(EDGE, x)))
// 滑過大約半個畫面寬 = 從最左到最右
const reach = () => (EDGE * 2) / Math.min(300, (canvas.value?.clientWidth || 400) * 0.55)
function onDown(e) {
  if (e.target.closest('button, a, input') || e.button > 0) return
  if (e.pointerType === 'mouse' && e.target !== canvas.value) return
  if (state.value === 'paused') state.value = 'playing'
  if (state.value !== 'playing' || e.pointerType === 'mouse' || finger) return
  finger = { id: e.pointerId, x: e.clientX }
}
function onMove(e) {
  if (state.value !== 'playing') return
  if (e.pointerType === 'mouse') {
    const r = canvas.value.getBoundingClientRect()
    return put((e.clientX - r.left - r.width / 2) * (EDGE / Math.min(240, r.width * 0.36)))
  }
  if (!finger || e.pointerId !== finger.id) return
  put(g.aim + (e.clientX - finger.x) * reach())
  finger.x = e.clientX
}
function onUp(e) {
  if (finger?.id === e.pointerId) finger = null
}
function onTouch(e) {
  if (state.value === 'playing' && e.cancelable && !e.target.closest?.('button, a, input')) e.preventDefault()
}

function onKey(e) {
  if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
    e.preventDefault()
    keys.add(e.code)
    return
  }
  if (!['Space', 'Enter', 'KeyP'].includes(e.code) || e.repeat || e.target.closest?.('button')) return
  e.preventDefault()
  if (state.value === 'playing') pause()
  else if (state.value === 'paused') state.value = 'playing'
  else if (e.code !== 'KeyP' && performance.now() - overAt > 700) start()
}
const onKeyUp = (e) => keys.delete(e.code)
const LISTEN = [
  ['keyup', onKeyUp],
  ['blur', pause],
  ['pointerdown', onDown],
  ['pointermove', onMove],
  ['pointerup', onUp],
  ['pointercancel', onUp],
  ['touchstart', onTouch],
  ['touchmove', onTouch]
]
onMounted(() => {
  unlock('teapot') // 沿用原本「418」那格的紀錄
  for (const [name, fn] of LISTEN) window.addEventListener(name, fn, { passive: false })
})
onBeforeUnmount(() => {
  clearTimeout(callTimer)
  for (const [name, fn] of LISTEN) window.removeEventListener(name, fn)
})
</script>

<template>
  <GameShell ref="shell" name="玻璃滾球" tag="ROLL" :digits="4" :score="score" :best="best" :state="state" :mode="mode" @close="emit('close')" @pause="pause" @key="onKey">
    <canvas ref="canvas" :class="{ 'is-on': mode === 'on' }" tabindex="0" aria-label="左右移動，讓球留在路上"></canvas>
    <p class="call" aria-live="polite"><b v-if="call" :key="call.id">{{ call.text }}</b></p>
    <p v-show="state === 'playing'" class="rush" :class="{ on: rushing }" aria-hidden="true"><i ref="meter"></i></p>
    <template #msg>
      <template v-if="state === 'ready'">
        <strong>玻璃滾球</strong>
        <span>{{ touch ? '左右滑，讓球留在路上' : '移動滑鼠或按左右鍵，讓球留在路上' }}</span>
        <span>避開缺口和紅色玻璃</span>
        <span>珠子吃滿就衝刺，什麼都撞得破</span>
        <div class="acts">
          <button class="btn" @click="start">開始</button>
          <GameBoard game="roll" title="玻璃滾球" />
        </div>
      </template>
      <template v-else-if="state === 'paused'">
        <strong>暫停</strong>
        <span>點一下繼續</span>
      </template>
      <template v-else>
        <strong>{{ record ? '新紀錄' : why === 'fall' ? '掉下去了' : '撞碎了' }}</strong>
        <span class="final num">{{ score }}<small>分</small></span>
        <span class="num">滾了 {{ meters }} 格</span>
        <div class="acts">
          <button class="btn" @click="start">再玩一次</button>
          <GameBoard game="roll" title="玻璃滾球" />
        </div>
      </template>
    </template>
    <template #how>
      <li>移動滑鼠，或按左右鍵、A 和 D</li>
      <li>避開缺口和紅色玻璃，越滾越快</li>
      <li>滾過整排亮色的磚會彈起來</li>
      <li>珠子連著吃，一顆比一顆多分</li>
      <li>珠子吃滿一條就衝刺，玻璃一撞就碎</li>
      <li>空白鍵 暫停</li>
    </template>
  </GameShell>
</template>

<style scoped>
/* 衝刺條：吃珠子變長，衝刺時變短 */
.rush {
  position: absolute;
  top: calc(3% + 48px);
  left: 50%;
  width: 132px;
  height: 8px;
  margin: 0 0 0 -66px;
  border-radius: 999px;
  overflow: hidden;
  background: color-mix(in srgb, var(--ink) 10%, transparent);
  pointer-events: none;
  transition: transform 240ms var(--ease-out);
}
.rush.on {
  transform: scale(1.25);
}
.rush i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--brand);
  transform: translateX(-100%);
}
</style>
