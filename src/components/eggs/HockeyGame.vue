<script setup>
// 彩蛋：桌上曲棍球，對手是機器人。競賽成績的選項列來回切打開，白色膠囊會變成冰球（src/eggs/portal.js）。
// 規則和物理在 src/eggs/games/hockeyLogic.js，畫面在 three/hockey3d.js。先進 3 球贏一關，機器人一關比一關快。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { unlock } from '@/eggs'
import { buzz as shake } from '@/utils/haptics'
import { reducedMotion } from '@/utils/motion'
import { xmasOn } from '@/constants/xmas'
import { MALLET, TL, TW, WIN, createHockey, stepHockey } from '@/eggs/games/hockeyLogic'
import { useGame3D } from '@/eggs/three/useGame3D'
import { flying } from '@/eggs/portal'
import GameShell from './GameShell.vue'

const emit = defineEmits(['close'])
const BEST_KEY = 'egg-hockey-best' // 贏到第幾關
const canvas = ref(null)
const state = ref('ready')
const level = ref(1)
const you = ref(0)
const bot = ref(0)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const record = ref(false)
const won = ref(false)
const call = ref(null) // 進球時中間那行字
const touch = window.matchMedia('(pointer: coarse)').matches
const reduced = reducedMotion()

let g = createHockey(1)
let callTimer = 0
const keys = new Set()
// iPhone 在滑動中本來就不給觸感，硬要點那顆隱藏的開關只會打斷手指，所以只有能震動的手機才震
const buzz = (kind) => navigator.vibrate && shake(kind)

const { mode, view } = useGame3D(
  async () => {
    const { createHockey3D } = await import('@/eggs/three/hockey3d')
    return createHockey3D(canvas.value, { reduced, xmas: xmasOn.value })
  },
  (dt, now, v) => {
    if (state.value === 'playing') {
      if (keys.size) steer(dt)
      for (const e of stepHockey(g, dt)) onEvent(e)
    } else g.events = []
    v.render(dt, now, { g, idle: state.value === 'ready', away: flying.value })
  }
)

function onEvent(e) {
  if (e.type === 'hit' && e.mine) e.power > 0.5 ? buzz('good') : buzz('tap')
  if (e.type !== 'goal') return
  you.value = g.you
  bot.value = g.bot
  buzz(e.mine ? 'big' : 'bad')
  call.value = { text: e.mine ? '進球' : '被進了', bad: !e.mine, id: now() }
  clearTimeout(callTimer)
  callTimer = setTimeout(() => (call.value = null), 1100)
  if (g.over) finish()
}
const now = () => performance.now()

function finish() {
  won.value = g.over === 'win'
  state.value = 'over'
  record.value = false
  if (won.value && level.value > best.value) {
    record.value = best.value > 0
    best.value = level.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch (e) {}
  }
}
function start(next = 1) {
  level.value = next
  g = createHockey(next)
  you.value = bot.value = 0
  call.value = null
  finger = null
  state.value = 'playing'
  canvas.value?.focus({ preventScroll: true })
}
const again = () => start(won.value ? level.value + 1 : level.value)
const pause = () => {
  if (state.value === 'playing') state.value = 'paused'
}

// 滑鼠：球拍就在游標的位置。
// 手指：像觸控板，手指滑多少球拍就移多少，按下去球拍不會跳到手指底下。一次只認一根手指，
// 整個畫面都可以滑（不用按在桌上），滑到桌邊再往回，球拍馬上跟著回來。
const REACH = 1.2 // 手指滑 1，球拍走 1.2，不用滑很遠
let finger = null // { id, x, y }
const put = (x, z) => {
  g.aim.x = Math.max(-TW + MALLET, Math.min(TW - MALLET, x))
  g.aim.z = Math.max(MALLET, Math.min(TL - MALLET, z))
}
function follow(e) {
  const p = view()?.toTable(e.clientX, e.clientY)
  if (p) put(p.x, p.z)
}
function onDown(e) {
  if (e.target.closest('button, a, input')) return
  if (e.pointerType === 'mouse' && e.target !== canvas.value) return
  if (state.value === 'paused') state.value = 'playing'
  if (state.value !== 'playing') return
  if (e.pointerType === 'mouse') return follow(e)
  if (finger) return
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY }
  // 從球拍現在的位置開始算，前一次沒走完的不要接著走
  put(g.me.x, g.me.z)
}
function onMove(e) {
  if (state.value !== 'playing') return
  if (e.pointerType === 'mouse') return e.target === canvas.value && follow(e)
  if (!finger || e.pointerId !== finger.id) return
  const step = view()?.step
  if (step) put(g.aim.x + (e.clientX - finger.x) * step.x * REACH, g.aim.z + (e.clientY - finger.y) * step.z * REACH)
  finger.x = e.clientX
  finger.y = e.clientY
}
function onUp(e) {
  if (finger?.id === e.pointerId) finger = null
}
// iPhone：手指在畫面上時不要讓系統拿去捲頁、放大或選字，不然滑到一半會被中斷
function onTouch(e) {
  if (state.value === 'playing' && e.cancelable && !e.target.closest?.('button, a, input')) e.preventDefault()
}

// 鍵盤：方向鍵或 WASD
const MOVES = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }
function steer(dt) {
  let x = 0
  let z = 0
  for (const k of keys) (x += MOVES[k][0]), (z += MOVES[k][1])
  const s = (15 * dt) / (Math.hypot(x, z) || 1)
  put(g.aim.x + x * s, g.aim.z + z * s)
}
function onKey(e) {
  if (MOVES[e.code]) {
    e.preventDefault()
    keys.add(e.code)
    return
  }
  if (!['Space', 'Enter'].includes(e.code) || e.repeat || e.target.closest?.('button')) return
  e.preventDefault()
  if (state.value === 'playing') pause()
  else if (state.value === 'paused') state.value = 'playing'
  else if (state.value === 'ready') start()
  else again()
}
const onKeyUp = (e) => keys.delete(e.code)
const onBlur = () => {
  keys.clear()
  finger = null
}
onMounted(() => {
  unlock('sudo') // 沿用原本「權限不足」那格的紀錄
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  window.addEventListener('touchstart', onTouch, { passive: false })
  window.addEventListener('touchmove', onTouch, { passive: false })
})
onBeforeUnmount(() => {
  clearTimeout(callTimer)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', onBlur)
  window.removeEventListener('pointerdown', onDown)
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onUp)
  window.removeEventListener('touchstart', onTouch)
  window.removeEventListener('touchmove', onTouch)
})
</script>

<template>
  <GameShell name="桌上曲棍球" tag="HOCKEY" :state="state" :mode="mode" @close="emit('close')" @pause="pause" @key="onKey">
    <canvas ref="canvas" :class="{ 'is-on': mode === 'on' }" tabindex="0" aria-label="移動球拍"></canvas>
    <p class="call" aria-live="polite"><b v-if="call" :key="call.id" :class="{ bad: call.bad }">{{ call.text }}</b></p>
    <template #score>
      <span class="label">第 {{ level }} 關</span>
      <span class="vs num" data-no-i18n><strong>{{ you }}</strong><i>:</i><strong class="foe">{{ bot }}</strong></span>
      <span class="who"><span>你</span><span>機器人</span></span>
      <span class="best num"><span class="label">BEST</span> {{ best ? `第 ${best} 關` : '--' }}</span>
    </template>
    <template #msg>
      <template v-if="state === 'ready'">
        <strong>桌上曲棍球</strong>
        <span>{{ touch ? '在畫面上滑動，手指往哪滑，球拍就往哪走' : '移動滑鼠，球拍會跟著走' }}</span>
        <span>先進 {{ WIN }} 球過關，機器人會越來越快</span>
        <div class="acts"><button class="btn" @click="start()">開始</button></div>
      </template>
      <template v-else-if="state === 'paused'">
        <strong>暫停</strong>
        <span>點一下繼續</span>
      </template>
      <template v-else>
        <strong>{{ won ? (record ? '過關，新紀錄' : '過關') : '機器人贏了' }}</strong>
        <span class="final num">{{ you }}:{{ bot }}</span>
        <span>{{ won ? `第 ${level + 1} 關的機器人更快一點` : level > 1 ? `這次打到第 ${level} 關` : '再試一次，看準球再打' }}</span>
        <div class="acts">
          <button class="btn" @click="again">{{ won ? '下一關' : '再打一次' }}</button>
          <button v-if="!won && level > 1" class="btn btn--plain" @click="start()">從第 1 關</button>
        </div>
      </template>
    </template>
    <template #how>
      <li>移動滑鼠，或用方向鍵、WASD</li>
      <li>把球打進對面的球門</li>
      <li>先進 {{ WIN }} 球過關</li>
      <li>球拍揮越快，球越快</li>
      <li>空白鍵 暫停</li>
    </template>
  </GameShell>
</template>

<style scoped>
.label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.1em;
  color: var(--ink-3);
}
.vs {
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-size: 3.5rem;
  font-weight: 800;
  line-height: 0.95;
}
.vs strong {
  color: var(--brand);
}
.vs .foe {
  color: var(--ink);
}
.vs i {
  font-size: 0.6em;
  font-style: normal;
  color: var(--ink-3);
}
.who {
  display: none;
}
.best {
  justify-self: end;
  font-family: var(--font-mono);
  font-size: 0.875rem;
}
@media (min-width: 900px) {
  .vs {
    font-size: 5.5rem;
  }
  .who {
    display: flex;
    gap: 42px;
    font-size: 0.875rem;
    color: var(--ink-2);
  }
  .best {
    justify-self: start;
    margin-top: 8px;
  }
}
</style>
