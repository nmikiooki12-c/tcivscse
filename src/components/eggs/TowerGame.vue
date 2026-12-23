<script setup>
// 彩蛋：疊大樓。版本日誌最上面的版本號連點打開，版本號會變成第一塊樓板（src/eggs/portal.js）。原本是 qnianjun 在 PR #61 做的遊戲，
// 規則搬到 src/eggs/games/towerLogic.js，畫面重做成跟貪吃蛇一樣的玻璃 3D（three/tower3d.js）。
// 點一下（空白鍵）放下樓板，沒對準的部分會被切掉。還沒開始時後面有電腦自己在疊，一看就懂。
import { computed, onMounted, ref } from 'vue'
import { unlock } from '@/eggs'
import { buzz, tapFeel } from '@/utils/haptics'
import { reducedMotion } from '@/utils/motion'
import { xmasOn } from '@/constants/xmas'
import { nowMs } from '@/constants/beta'
import { pushRecord } from '@/stores/scores'
import { TICKS, createTower, dayKey, drop, floorsOf, nextMilestone, offsetAt } from '@/eggs/games/towerLogic'
import { useGame3D } from '@/eggs/three/useGame3D'
import { flying } from '@/eggs/portal'
import GameShell from './GameShell.vue'
import GameBoard from './GameBoard.vue'

const emit = defineEmits(['close'])
const BEST_KEY = 'egg-tower-best'
const canvas = ref(null)
const shell = ref(null)
const state = ref('ready')
const floors = ref(0)
const best = ref(Number(localStorage.getItem(BEST_KEY) || 0))
const combo = ref(0)
const reached = ref('') // 剛到的里程碑
const record = ref(false)
const touch = window.matchMedia('(pointer: coarse)').matches
const reduced = reducedMotion()

const today = dayKey(nowMs())
let game = createTower(today)
const rule = game.rule
const goal = computed(() => nextMilestone(floors.value))
let part = 0
let aimAt = 0
let overAt = 0
let before = best.value // 開局時的最高紀錄（結束時看有沒有破）

const { mode, view } = useGame3D(
  async () => {
    const { createTower3D } = await import('@/eggs/three/tower3d')
    return createTower3D(canvas.value, { reduced, xmas: xmasOn.value })
  },
  (dt, now, v) => {
    const live = state.value === 'playing' || state.value === 'ready'
    if (live && !game.over) {
      part += dt * TICKS
      const whole = Math.floor(part)
      part -= whole
      if (state.value === 'playing') game.cur.t += whole
      else for (let i = 0; i < whole; i++) demo()
    }
    v.render(dt, now, { game, over: state.value === 'over', alpha: part, away: flying.value })
  }
)
// 示範：電腦自己疊，偶爾沒對準
function demo() {
  const a = offsetAt(game) - aimAt
  game.cur.t++
  if (game.cur.t < 40 || a * (offsetAt(game) - aimAt) > 0) return
  view()?.react(game, drop(game))
  aimAt = Math.random() < 0.5 ? 0 : (Math.random() + Math.random() - 1) * 14
  if (game.over || floorsOf(game) >= 14) fresh()
}
function fresh() {
  game = createTower(today)
  part = 0
  view()?.reset()
}

function start() {
  fresh()
  before = best.value
  floors.value = combo.value = 0
  record.value = false
  reached.value = ''
  state.value = 'playing'
  canvas.value?.focus({ preventScroll: true })
}
function place() {
  const hit = drop(game)
  part = 0
  view()?.react(game, hit)
  floors.value = floorsOf(game)
  combo.value = game.combo
  if (hit.type === 'miss') return finish()
  if (hit.type === 'perfect') buzz(hit.combo >= 3 ? 'good' : 'tap')
  tapFeel()
  shell.value?.hop()
  const m = nextMilestone(floors.value - 1)
  reached.value = m && m.n === floors.value ? m.name : ''
}
function finish() {
  state.value = 'over'
  overAt = performance.now()
  buzz('bad')
  if (floors.value > best.value) {
    record.value = before > 0
    best.value = floors.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch (e) {}
    pushRecord('tower', best.value)
  }
}
const pause = () => state.value === 'playing' && (state.value = 'paused')

function onDown(e) {
  if (e.button > 0) return
  if (state.value === 'playing') place()
  else if (state.value === 'paused') state.value = 'playing'
}
function onKey(e) {
  if (!['Space', 'Enter', 'ArrowDown', 'KeyP'].includes(e.code) || e.repeat || e.target.closest?.('button, input')) return
  e.preventDefault()
  if (e.code === 'KeyP') return state.value === 'paused' ? (state.value = 'playing') : pause()
  if (state.value === 'playing') place()
  else if (state.value === 'paused') state.value = 'playing'
  else if (performance.now() - overAt > 700) start()
}
onMounted(() => unlock('matrix')) // 沿用原本「代碼雨」那格的紀錄
</script>

<template>
  <GameShell ref="shell" name="疊大樓" tag="STACK" :score="floors" :best="best" :state="state" :mode="mode" @close="emit('close')" @pause="pause" @key="onKey">
    <canvas ref="canvas" :class="{ 'is-on': mode === 'on' }" tabindex="0" aria-label="點一下放下樓板" @pointerdown.prevent="onDown"></canvas>
    <p v-if="state === 'playing'" class="call" aria-live="polite">
      <b v-if="reached" :key="reached">{{ reached }}</b>
      <b v-else-if="combo > 1" :key="combo">完美 ×{{ combo }}</b>
      <template v-else-if="goal">再 {{ goal.n - floors }} 層：{{ goal.name }}</template>
    </p>
    <template #msg>
      <template v-if="state === 'ready'">
        <strong>疊大樓</strong>
        <span>{{ touch ? '點一下放下樓板，越準蓋越高' : '點一下或按空白鍵放下樓板' }}</span>
        <span>今天的樓：{{ rule.name }}，{{ rule.desc }}</span>
        <div class="acts">
          <button class="btn" @click="start">開始</button>
          <GameBoard game="tower" title="疊大樓" />
        </div>
      </template>
      <template v-else-if="state === 'paused'">
        <strong>暫停</strong>
        <span>點一下繼續</span>
      </template>
      <template v-else>
        <strong>{{ record ? '新紀錄' : '沒接到' }}</strong>
        <span class="final num">{{ floors }}<small>層</small></span>
        <span class="num">{{ game.perfects ? `完美 ${game.perfects} 次，最長連續 ${game.bestCombo} 次` : `最高 ${best} 層` }}</span>
        <div class="acts">
          <button class="btn" @click="start">再玩一次</button>
          <GameBoard game="tower" title="疊大樓" />
        </div>
      </template>
    </template>
    <template #how>
      <li>點一下或空白鍵放下樓板</li>
      <li>沒對準的部分會被切掉</li>
      <li>連續 {{ rule.growFrom }} 次完美，樓板會長回來</li>
      <li>每天換一種工法，大家疊同一棟</li>
      <li>P 暫停</li>
    </template>
  </GameShell>
</template>
