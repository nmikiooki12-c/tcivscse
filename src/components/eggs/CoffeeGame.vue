<script setup>
// 彩蛋：倒咖啡。首頁終端機打 coffee 打開（HTTP 418：這台是茶壺，泡不了咖啡，但可以自己倒）。
// 按住倒、放開停，離那條線越近越高分。規則在 src/eggs/games/coffeeLogic.js，畫面在 three/coffee3d.js。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { unlock } from '@/eggs'
import { buzz, tapFeel } from '@/utils/haptics'
import { reducedMotion } from '@/utils/motion'
import { xmasOn } from '@/constants/xmas'
import { pushRecord } from '@/stores/scores'
import { LIVES, createCoffee, nextCup, pour } from '@/eggs/games/coffeeLogic'
import { useGame3D } from '@/eggs/three/useGame3D'
import GameShell from './GameShell.vue'
import GameBoard from './GameBoard.vue'

const emit = defineEmits(['close'])
const BEST_KEY = 'egg-coffee-best'
const canvas = ref(null)
const shell = ref(null)
const state = ref('ready')
const score = ref(0)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const lives = ref(LIVES)
const cups = ref(1)
const result = ref(null)
const record = ref(false)
const touch = window.matchMedia('(pointer: coarse)').matches
const reduced = reducedMotion()
let g = createCoffee()
let holding = false
let wait = 0 // 這杯看完結果，換下一杯
let overAt = 0

const WORDS = { perfect: '剛剛好', good: '差一點點', ok: '還可以', under: '太少了', over: '倒太多', spill: '滿出來了' }
const word = computed(() => {
  const r = result.value
  if (!r) return ''
  return r.id === 'perfect' && r.combo > 1 ? `剛剛好 ×${r.combo}` : WORDS[r.id]
})

const { mode } = useGame3D(
  async () => {
    const { createCoffee3D } = await import('@/eggs/three/coffee3d')
    return createCoffee3D(canvas.value, { reduced, xmas: xmasOn.value })
  },
  (dt, now, v) => {
    if (state.value === 'playing') {
      if (wait > 0) {
        wait -= dt
        if (wait <= 0) next()
      } else {
        const r = pour(g, dt, holding)
        if (r) judge(r)
      }
    }
    v.render(dt, now, { g, holding: holding && state.value === 'playing' })
  }
)

function judge(r) {
  holding = false
  result.value = r
  score.value = g.score
  lives.value = g.lives
  if (r.gain) shell.value?.hop()
  buzz(r.id === 'perfect' ? 'good' : r.gain ? 'tap' : 'bad')
  wait = r.gain ? 0.75 : 1.05
  if (g.over) finish()
}
function next() {
  result.value = null
  nextCup(g)
  cups.value = g.n
}
function finish() {
  state.value = 'over'
  overAt = performance.now()
  if (score.value > best.value) {
    record.value = best.value > 0
    best.value = score.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch (e) {}
    pushRecord('coffee', best.value)
  }
}
function start() {
  g = createCoffee()
  holding = false
  wait = 0
  score.value = 0
  lives.value = LIVES
  cups.value = 1
  result.value = null
  record.value = false
  state.value = 'playing'
  canvas.value?.focus({ preventScroll: true })
}
function pause() {
  holding = false
  if (state.value === 'playing') state.value = 'paused'
}

function press() {
  if (state.value === 'paused') return void (state.value = 'playing')
  if (state.value !== 'playing' || wait > 0) return
  holding = true
  tapFeel()
}
const lift = () => (holding = false)
function onDown(e) {
  if (e.button > 0) return
  canvas.value.setPointerCapture?.(e.pointerId)
  press()
}
function onKey(e) {
  if (!['Space', 'Enter', 'KeyP'].includes(e.code) || e.target.closest?.('button')) return
  e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyP') return state.value === 'paused' ? (state.value = 'playing') : pause()
  if (state.value === 'playing' || state.value === 'paused') press()
  else if (performance.now() - overAt > 700) start()
}
onMounted(() => {
  unlock('teapot') // 沿用原本「418」那格的紀錄
  window.addEventListener('keyup', lift)
  window.addEventListener('blur', lift)
})
onBeforeUnmount(() => {
  window.removeEventListener('keyup', lift)
  window.removeEventListener('blur', lift)
})
</script>

<template>
  <GameShell ref="shell" name="倒咖啡" tag="COFFEE" :score="score" :best="best" :state="state" :mode="mode" @close="emit('close')" @pause="pause" @key="onKey">
    <canvas
      ref="canvas"
      :class="{ 'is-on': mode === 'on' }"
      tabindex="0"
      aria-label="按住倒咖啡，放開停"
      @pointerdown.prevent="onDown"
      @pointerup="lift"
      @pointercancel="lift"
      @contextmenu.prevent
    ></canvas>
    <p v-if="state === 'playing' || (state === 'over' && result)" class="call" aria-live="polite">
      <b v-if="result" :key="cups" :class="{ bad: !result.gain }">{{ word }}</b>
      <template v-else>第 {{ cups }} 杯</template>
    </p>
    <p v-if="state === 'playing'" class="tries" :aria-label="`還可以失手 ${lives} 次`">
      <i v-for="n in LIVES" :key="n" :class="{ on: n <= lives }"></i>
    </p>
    <template #msg>
      <template v-if="state === 'ready'">
        <strong>倒咖啡</strong>
        <span>{{ touch ? '按住倒，放開就停' : '按住滑鼠或空白鍵倒，放開就停' }}</span>
        <span>倒到杯子上的那條線，放開後還會再多一點點</span>
        <div class="acts">
          <button class="btn" @click="start">開始</button>
          <GameBoard game="coffee" title="倒咖啡" />
        </div>
      </template>
      <template v-else-if="state === 'paused'">
        <strong>暫停</strong>
        <span>點一下繼續</span>
      </template>
      <template v-else>
        <strong>{{ record ? '新紀錄' : '今天先倒到這裡' }}</strong>
        <span class="final num">{{ score }}<small>分</small></span>
        <span class="num">倒了 {{ cups }} 杯，剛剛好 {{ g.perfects }} 杯</span>
        <div class="acts">
          <button class="btn" @click="start">再玩一次</button>
          <GameBoard game="coffee" title="倒咖啡" />
        </div>
      </template>
    </template>
    <template #how>
      <li>按住倒，放開停</li>
      <li>越接近那條線分數越高，最多 3 分</li>
      <li>連續剛剛好，每杯再加分</li>
      <li>窄的地方漲得快，寬的地方慢</li>
      <li>失手 {{ LIVES }} 次結束</li>
    </template>
  </GameShell>
</template>

<style scoped>
/* 還可以失手幾次：用掉一次暗一格 */
.tries {
  position: absolute;
  top: calc(3% + 44px);
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
  margin: 0;
  pointer-events: none;
}
.tries i {
  width: 22px;
  height: 6px;
  border-radius: 999px;
  background: var(--brand);
  opacity: 0.18;
  transition: opacity 200ms ease;
}
.tries i.on {
  opacity: 1;
}
</style>
