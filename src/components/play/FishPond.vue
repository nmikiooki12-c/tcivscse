<script setup>
// 水溝（/play/fish 用）：點一下甩竿，浮標整個沉下去再點一下拉起來。規則在 src/play/fish.js，畫面在 fishRenderer.js。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SLOTS, SPOTS, cast, dayAt, entryOf, hourAt, isOpen, look, pull, reel, spotOf, waitMs } from '@/play/fish'
import { shortTime } from '@/play/farm'
import { fish, saveFish } from '@/play/fishStore'
import { createPond } from '@/play/fishRenderer'
import PixelArt from '@/components/play/PixelArt.vue'
import { records, saveRecords } from '@/play/records'
import { playSound, wakeSound } from '@/play/sound'
import { nowMs } from '@/constants/beta'
import { SITE } from '@/constants/seo'
import { reducedMotion } from '@/utils/motion'
import '@/styles/play.css'

const FRAME = 1000 / 15 // 像素風，一秒 15 格就夠
const DRAIN_MS = 14000 // 塞子拔掉後，水少掉多久

const now = ref(nowMs())
const last = ref('') // 剛釣到的（標題）
const note = ref('') // 剛剛發生的事（下面那行）
const reveal = ref(null) // 第一次釣到的：跳出來介紹
const shared = ref('')
const canvas = ref(null)
const tapBtn = ref(null)
const goBtn = ref(null)
let pond = null
let raf = 0
let drawn = 0
let clock = 0
let sayTimer = 0
let openTimer = 0
let plugTimer = 0
let sizer = null
let seen = null
let visible = true
let fedAt = -1e9
let drainAt = -1e9

const day = computed(() => dayAt(now.value))
const lines = computed(() => Object.fromEntries(SLOTS.map((s) => [s, look(fish, s, now.value)])))
const biting = computed(() => SLOTS.find((s) => lines.value[s]?.kind === 'bite') ?? '')
const here = computed(() => spotOf(fish.spot))
const mine = computed(() => lines.value[here.value.slot]) // 現在選的那支竿子

const headline = computed(() => {
  if (biting.value) return '有東西！點一下拉起來'
  if (last.value) return last.value
  if (mine.value && here.value.slot === 'hand') return '等浮標整個沉下去'
  if (mine.value) return `${spotOf(mine.value.spot).name}還要 ${shortTime(mine.value.left)}`
  return fish.total ? '再點一下水溝，甩竿' : '點一下水溝，甩竿'
})
const hint = computed(() => {
  if (note.value) return note.value
  if (biting.value) return '不拉也不會跑掉'
  if (mine.value) return here.value.slot === 'hand' ? '動一下的不算' : '關掉網頁也會繼續釣'
  return fish.total < 5 ? '丟下去，等浮標沉下去再點一下' : '丟得越遠，等越久'
})
// 等很久的才需要收線，腳邊的等一下就好
const action = computed(() => (!biting.value && mine.value?.left > 12e3 ? { label: '收線', run: takeIn } : null))

function say(text, head = '') {
  note.value = text
  last.value = head
  clearTimeout(sayTimer)
  sayTimer = setTimeout(() => (note.value = last.value = ''), 5000)
}
function sound(kind, combo) {
  if (records.sound) playSound(kind, combo)
}

// ---------- 操作 ----------
function hit() {
  if (reveal.value) return
  wakeSound()
  now.value = nowMs()
  if (biting.value) return got(biting.value)
  const { slot } = here.value
  if (!mine.value) return toss()
  if (mine.value.kind === 'nibble') {
    const r = pull(fish, slot, now.value)
    saveFish()
    pond?.splash(r.spot, now.value)
    sound('miss')
    navigator.vibrate?.(20)
    return say('牠只是碰一下，跑掉了', '拉太早')
  }
  say(slot === 'hand' ? '還沒有動靜' : '架著就好，牠會自己等')
}
function toss() {
  const { id, slot } = here.value
  if (!cast(fish, id, now.value)) return
  // 遠的架著等，手上這支接著釣近的
  if (slot === 'stand' && !fish.lines.hand) fish.spot = fish.hand
  saveFish()
  sound('cut')
  if (slot === 'stand') say('架好了，可以先釣別的')
  else say('')
}
function got(slot) {
  const r = pull(fish, slot, now.value)
  saveFish()
  const e = entryOf(r.id)
  pond?.up(r.id, r.spot, now.value)
  sound('perfect', Math.max(1, r.streak))
  navigator.vibrate?.(r.odd ? [20, 40, 30] : 15)
  if (r.id === 'plug') {
    drainAt = now.value
    clearTimeout(plugTimer)
    plugTimer = setTimeout(() => say('有人把塞子塞回去了'), DRAIN_MS - 2500)
  }
  if (r.id === 'fish') fedAt = now.value
  const times = r.first ? '第一次釣到' : `釣過 ${fish.book[r.id]} 次了`
  if (r.opened.length) say(`可以丟到${r.opened[0].name}了`, e.name)
  else if (r.gift && !r.gift.first) say('貓叼走了，留下一根魚骨頭', e.name)
  else if (r.id === 'fish') say('貓叼走了', e.name)
  else if (r.quick && r.streak > 1) say(`剛剛好，連續 ${r.streak} 次`, e.name)
  else say(times, e.name)
  if (r.first) open(e, r.odd ? '釣到怪東西了' : '釣到了')
  else if (r.gift?.first) open(entryOf(r.gift.id), '貓留下的')
}
function takeIn() {
  if (!reel(fish, here.value.slot, nowMs())) return
  saveFish()
  now.value = nowMs()
  say('收回來了，沒有東西')
}
function pick(s) {
  if (!isOpen(fish, s.id)) return
  fish.spot = s.id
  if (s.slot === 'hand') fish.hand = s.id
  saveFish()
  say('')
}

// ---------- 第一次釣到 ----------
function open(e, kicker) {
  clearTimeout(openTimer)
  // 先看它從水裡飛起來，再介紹
  openTimer = setTimeout(
    async () => {
      shared.value = ''
      reveal.value = { ...e, kicker }
      await nextTick()
      goBtn.value?.focus({ preventScroll: true })
    },
    reducedMotion() ? 200 : 750
  )
}
function close() {
  reveal.value = null
  nextTick(() => tapBtn.value?.focus({ preventScroll: true }))
}
async function share() {
  const text = `我在水溝釣到「${reveal.value.name}」。`
  const url = `${SITE}/play/fish`
  try {
    if (navigator.share) await navigator.share({ text, url })
    else {
      await navigator.clipboard.writeText(`${text} ${url}`)
      shared.value = '已複製，貼給同學吧'
    }
  } catch (err) {
    if (err?.name !== 'AbortError') shared.value = '這個瀏覽器不能分享'
  }
}
function toggleSound() {
  records.sound = !records.sound
  saveRecords()
  if (records.sound) {
    wakeSound()
    playSound('perfect', 1)
  }
}

/** 每個地方下面那行字：還沒開、那支竿子在這裡（剩多久／有東西）、大概等多久 */
function spotText(s) {
  if (!isOpen(fish, s.id)) return `再釣 ${s.need - fish.total} 次`
  const l = lines.value[s.slot]
  if (l?.spot === s.id) return l.kind === 'bite' ? '有東西了' : s.slot === 'stand' ? `剩 ${shortTime(l.left)}` : '等牠上鉤'
  const ms = waitMs(s, day.value)
  return ms < 2e4 ? '幾秒' : ms < 6e4 ? `${ms / 1000} 秒` : ms < 36e5 ? `${Math.ceil(ms / 6e4)} 分鐘` : `${ms / 36e5} 小時`
}
const isFast = (s) => isOpen(fish, s.id) && !!day.value.half?.includes(s.id)

// ---------- 畫面 ----------
function drain(t) {
  const age = t - drainAt
  if (age > DRAIN_MS) return 0
  return Math.min(1, age / 2500, (DRAIN_MS - age) / 2500)
}
function paint() {
  const t = nowMs()
  const fed = t - fedAt
  pond.draw({
    now: t,
    hour: hourAt(t),
    rain: day.value.id === 'rain',
    hand: look(fish, 'hand', t),
    stand: look(fish, 'stand', t),
    hasStand: isOpen(fish, 'far'),
    fed: fed < 1600 ? 1 + fed / 1600 : 0,
    drain: drain(t)
  })
}
function frame(ts) {
  raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0
  if (ts - drawn < (reducedMotion() ? 200 : FRAME) - 2) return
  drawn = ts
  paint()
}
const wake = () => {
  now.value = nowMs()
  if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame)
}
watch(biting, (slot) => {
  if (!slot || document.hidden) return
  sound('bite')
  navigator.vibrate?.([30, 50, 30])
})
const onKey = (e) => e.key === 'Escape' && reveal.value && close()

onMounted(() => {
  pond = createPond(canvas.value, { reduced: reducedMotion() })
  sizer = new ResizeObserver(() => {
    pond.resize()
    paint()
  })
  sizer.observe(canvas.value)
  seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
    wake()
  })
  seen.observe(canvas.value)
  clock = setInterval(() => !document.hidden && (now.value = nowMs()), 200)
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('keydown', onKey)
  wake()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearInterval(clock)
  clearTimeout(sayTimer)
  clearTimeout(openTimer)
  clearTimeout(plugTimer)
  sizer?.disconnect()
  seen?.disconnect()
  document.removeEventListener('visibilitychange', wake)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <section class="gm" aria-label="水溝釣魚">
    <header class="gm-top">
      <div class="gm-say">
        <h2 class="gm-head num">{{ headline }}</h2>
        <p class="gm-note num" role="status">{{ hint }}</p>
      </div>
      <button v-if="action" type="button" class="btn btn--plain btn--sm gm-act" @click="action.run">{{ action.label }}</button>
      <button type="button" class="glass-btn glass gm-sound" :aria-label="records.sound ? '關掉聲音' : '打開聲音'" :aria-pressed="records.sound" @click="toggleSound">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          <path v-if="records.sound" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
          <path v-else d="m16 9.5 5 5M21 9.5l-5 5" />
        </svg>
      </button>
    </header>

    <div class="pond">
      <p class="room"><b>{{ day.name }}</b><span>{{ day.desc }}</span></p>
      <button ref="tapBtn" type="button" class="tap" :aria-label="biting ? '拉起來' : '甩竿'" :inert="!!reveal" @click="hit">
        <canvas ref="canvas" aria-hidden="true" />
      </button>

      <div v-if="reveal" class="reveal" role="dialog" aria-modal="false" :aria-label="reveal.name">
        <div class="rv-art"><PixelArt :name="reveal.id" /></div>
        <p class="rv-kicker">{{ reveal.kicker }}</p>
        <h3>{{ reveal.name }}</h3>
        <p class="rv-desc">{{ reveal.desc }}</p>
        <div class="rv-actions">
          <button ref="goBtn" type="button" class="btn rv-go" @click="close">繼續釣</button>
          <button type="button" class="btn rv-share" @click="share">分享</button>
        </div>
        <p v-if="shared" class="rv-desc" role="status">{{ shared }}</p>
      </div>
    </div>

    <div class="seeds spots" role="radiogroup" aria-label="要丟到哪裡">
      <button v-for="s in SPOTS" :key="s.id" type="button" role="radio" class="seed" :aria-checked="fish.spot === s.id" :disabled="!isOpen(fish, s.id)" @click="pick(s)">
        <b>{{ s.name }}</b>
        <span class="num" :class="{ 'is-fast': isFast(s) || lines[s.slot]?.spot === s.id }">{{ spotText(s) }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.pond {
  position: relative;
  margin-top: 14px;
  padding: 12px;
  border-radius: 18px;
  background: var(--farm-cabinet);
}
.tap {
  display: block;
  width: 100%;
  margin-top: 10px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 10px;
  background: none;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.tap:focus-visible {
  outline: 2px solid var(--farm-gold);
  outline-offset: 2px;
}
.tap canvas {
  display: block;
  width: 100%;
  height: clamp(240px, 52vh, 460px);
  image-rendering: pixelated;
}
.pond .rv-art {
  width: clamp(80px, 13vh, 132px);
  margin-bottom: 4px;
}
.pond .reveal {
  gap: 4px;
  padding: 12px;
}
.pond .rv-actions {
  margin-top: 10px;
}
.gm .spots {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.gm .spots .seed {
  grid-template-columns: 1fr;
  padding: 10px 14px;
}
@media (max-width: 520px) {
  .pond {
    padding: 8px;
  }
  .tap canvas {
    height: auto;
    aspect-ratio: 160 / 132;
  }
  .gm .spots {
    gap: 6px;
  }
  .gm .spots .seed {
    padding: 8px 2px;
  }
}
</style>
