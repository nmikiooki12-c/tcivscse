<script setup>
// 十二顆都找到的結局：十二顆蛋從蛋盒升起來、排成一圈、合成一顆金蛋 → 自己敲三下打開 → 紀念卡（可以存成圖片）。
// 找到最後一顆之後 EggToast 送出 egg-finale；「我的帳號」的蛋盒也可以再看一次。3D 在 src/eggs/three/finale3d.js。
// 「減少動態效果」：直接是金蛋，敲一下就開。3D 開不起來就直接給紀念卡。
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { EGGS, found } from '@/eggs'
import { useEggStage } from '@/eggs/stage'
import { useGame3D } from '@/eggs/three/useGame3D'
import { paintKeepsake } from '@/eggs/keepsake'
import { useAuth } from '@/stores/auth'
import { reducedMotion } from '@/utils/motion'
import { savePng } from '@/utils/savePng'
import { buzz } from '@/utils/haptics'

const emit = defineEmits(['close'])
useEggStage()
const reduced = reducedMotion()
const { state } = useAuth()
// 照找到的時間排；預覽時沒有紀錄，用清單的順序和假的日期
const eggs = computed(() => {
  const list = EGGS.map((e, i) => ({ id: e.id, at: found.value[e.id] || new Date(Date.now() - (EGGS.length - i) * 864e5).toISOString() }))
  return list.sort((a, b) => a.at.localeCompare(b.at))
})
const canvas = ref(null)
const card = ref(null)
const root = ref(null)
const ready = ref(false) // 金蛋出來了，可以敲
const hits = ref(0)
const open = ref(false) // 紀念卡
const msg = ref('')
const busy = ref(false)
let t = 0
let merge = 9
let buzzed = 0
let timer = 0

const { mode, view } = useGame3D(
  async () => {
    try {
      const m = await import('@/eggs/three/finale3d')
      merge = m.MERGE
      if (reduced) t = merge + 1
      return m.createFinale3D(canvas.value, { ids: eggs.value.map((e) => e.id), reduced })
    } catch (e) {
      show()
      throw e
    }
  },
  (dt, now, v) => {
    t += dt
    // 每一顆升到定位輕輕震一下，合起來再重重一下
    if (!reduced && buzzed < 12 && t > 0.45 + buzzed * 0.07) buzzed++ % 3 === 0 && buzz('tap')
    if (!ready.value && t > merge) {
      buzz('big')
      ready.value = true
    }
    v.render(dt, t)
  }
)
function knock() {
  if (!ready.value || hits.value >= 3) return
  do hits.value = view().knock()
  while (reduced && hits.value < 3)
  buzz(hits.value === 3 ? 'big' : 'good')
  if (hits.value === 3) timer = setTimeout(show, reduced ? 200 : 1300)
}
async function show() {
  open.value = true
  await nextTick()
  await paintKeepsake(card.value, { eggs: eggs.value, name: state.user?.displayName })
  root.value?.querySelector('.save')?.focus({ preventScroll: true })
}
async function save() {
  if (busy.value) return
  busy.value = true
  msg.value = ''
  try {
    if ((await savePng(card.value, '科網彩蛋紀念卡.png')) === 'downloaded') msg.value = '已經下載了。'
  } catch (e) {
    if (e?.name !== 'AbortError') msg.value = '存不起來，長按上面的圖也可以儲存。'
  } finally {
    busy.value = false
  }
}
const onKey = (e) => {
  if (e.key === 'Escape') emit('close')
  else if ((e.key === ' ' || e.key === 'Enter') && !open.value) (e.preventDefault(), knock())
}
let prev = ''
onMounted(() => {
  prev = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  document.documentElement.style.overflow = prev
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="root" class="finale" role="dialog" aria-modal="true" aria-label="十二顆彩蛋都找到了">
    <canvas ref="canvas" class="stage" :class="{ 'is-on': mode === 'on', away: open }" @pointerdown="knock"></canvas>
    <!-- 敲幾下：三個點，敲一下亮一個；只在還沒敲的時候說一次怎麼做 -->
    <p v-if="ready && !open" class="tip" :class="{ gone: hits === 3 }">
      <span>{{ hits ? '再敲' : '敲開它' }}</span>
      <i v-for="n in 3" :key="n" :class="{ on: hits >= n }"></i>
    </p>
    <div v-if="open" class="keep">
      <canvas ref="card" class="card" role="img" aria-label="紀念卡：十二顆彩蛋全部找到了"></canvas>
      <div class="acts">
        <button type="button" class="btn save" :aria-busy="busy" @click="save">存成圖片</button>
        <button type="button" class="btn btn--ghost" @click="emit('close')">收下</button>
      </div>
      <p class="prize" role="status">{{ msg || '玻璃滾球的彈珠也換成金色的了' }}</p>
    </div>
    <button v-else type="button" class="skip" aria-label="關閉" @click="emit('close')">×</button>
  </div>
</template>

<style scoped>
.finale {
  position: fixed;
  inset: 0;
  z-index: 1250;
  display: grid;
  place-items: center;
  background: var(--bg);
  color: var(--ink);
  -webkit-user-select: none;
  user-select: none;
  animation: fin-in 420ms var(--ease-out);
}
@keyframes fin-in {
  from {
    opacity: 0;
  }
}
.stage {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  touch-action: manipulation;
  transition: opacity 300ms var(--ease-out), transform 520ms var(--ease-out);
}
.stage.is-on {
  opacity: 1;
}
/* 紀念卡從蛋殼裡升上來，金蛋往下退場 */
.stage.away {
  opacity: 0;
  transform: translateY(12%);
  pointer-events: none;
}
.tip {
  position: absolute;
  bottom: calc(max(12vh, env(safe-area-inset-bottom)) + 8px);
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 1.0625rem;
  font-weight: 700;
  pointer-events: none;
  animation: fin-in 300ms var(--ease-out) 500ms backwards;
  transition: opacity 200ms var(--ease-out);
}
.tip.gone {
  opacity: 0;
}
.tip span {
  margin-right: 4px;
}
.tip i {
  width: 9px;
  height: 12px;
  border-radius: 50% 50% 50% 50% / 58% 58% 42% 42%;
  background: var(--line-strong);
  transition: background-color 160ms ease, transform 220ms var(--ease-out);
}
.tip i.on {
  background: var(--egg-gold);
  transform: scale(1.25);
}
.keep {
  display: grid;
  justify-items: center;
  gap: 18px;
  padding: 20px;
}
.card {
  width: min(86vw, 400px, calc((100dvh - 190px) * 0.8));
  aspect-ratio: 4 / 5;
  border-radius: 28px;
  box-shadow: 0 0 0 1px var(--glass-border), 0 26px 60px -14px rgb(20 14 44 / 0.34);
  animation: card-up 720ms var(--ease-out);
}
@keyframes card-up {
  from {
    opacity: 0;
    transform: translateY(36%) scale(0.7) rotate(-5deg);
  }
}
.acts {
  display: flex;
  gap: 10px;
}
.prize {
  margin: 0;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.acts,
.prize {
  animation: fin-in 320ms var(--ease-out) 420ms backwards;
}
.skip {
  position: absolute;
  top: calc(env(safe-area-inset-top) + 14px);
  right: 16px;
  width: 44px;
  height: 44px;
  border: 1px solid var(--glass-border);
  border-radius: 50%;
  background: var(--glass-bg-strong);
  color: var(--ink);
  font-size: 1.375rem;
  line-height: 1;
}
@media (prefers-reduced-motion: reduce) {
  .card {
    animation: none;
  }
}
</style>
