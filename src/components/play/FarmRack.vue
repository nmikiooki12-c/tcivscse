<script setup>
// 農場的機櫃（/play/farm 用）：兩排、每排三格，點一下種、點一下收。規則在 src/play/farm.js，圖在 farmArt.js。
// 沒有動畫迴圈：每秒更新一次時間，作物一格一格往上冒。
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { CROPS, HYBRIDS, PLOTS, ROW, canMerge, cropOf, entryOf, growMs, isOpen, look, merge, pet, plant, pull, roomAt, shortTime, stop, summary, tap } from '@/play/farm'
import { farm, saveFarm } from '@/play/farmStore'
import PixelArt from '@/components/play/PixelArt.vue'
import { records, saveRecords } from '@/play/records'
import { playSound, wakeSound } from '@/play/sound'
import { nowMs } from '@/constants/beta'
import { SITE } from '@/constants/seo'
import { reducedMotion } from '@/utils/motion'

const now = ref(nowMs())
const note = ref('') // 剛剛發生的事
const picked = ref(-1) // 點到還在長的／卡住的那格，下面會多一顆按鈕
const reveal = ref(null) // 第一次收到怪作物、混種：跳出來介紹（kicker 是上面那行小字）
const conflict = ref(null) // 合併衝突：{ i, left, right }，等玩家選要留哪個
const cat = ref(null) // 機房貓：{ id, back, stop, heart }，沒來的時候是 null
const shared = ref('')
const pops = reactive({}) // 收成時跳出來的作物
const goBtn = ref(null)
let clock = 0
let noteTimer = 0
let popId = 0
let chain = 0
let chainAt = 0
let catTimer = 0
let petTimer = 0

const room = computed(() => roomAt(now.value))
const seed = computed(() => (isOpen(farm, farm.seed) ? farm.seed : 'onion'))
const cells = computed(() =>
  farm.plots.map((p, i) => {
    const s = look(farm, i, now.value)
    const crop = p && cropOf(p.c)
    const full = s.kind === 'ready'
    // 冒出來幾列（共 16 列）；剛種下去是小芽
    const small = !!p && s.p < 0.12
    const bloom = full && p.odd && p.c === 'onion' // 會動的花：熟了就看得出來
    return {
      i,
      ...s,
      name: !p ? '空格' : s.down ? (p.c === 'bean' && p.odd ? crop.name : `${crop.name};`) : crop.name,
      time: !p ? '點一下種' : s.down ? '枯了' : s.kind === 'stuck' ? '99%' : full ? '可以收了' : `剩 ${shortTime(s.left)}`,
      art: !p ? '' : small ? 'sprout' : bloom ? 'flower' : p.c,
      rows: small || full ? 16 : Math.min(15, 4 + Math.floor(s.p * 12)),
      bloom,
      canMerge: canMerge(farm, i, now.value)
    }
  })
)
const shelves = computed(() => Array.from({ length: PLOTS / ROW }, (_, r) => cells.value.slice(r * ROW, r * ROW + ROW)))

const headline = computed(() => {
  const down = cells.value.find((c) => c.down)
  if (down) return `第 ${Math.floor(down.i / ROW) + 1} 排編譯失敗：少一個分號`
  const s = summary(farm, now.value)
  if (s.ready) return `${s.ready} 格可以收了`
  if (s.next != null) return `最快 ${shortTime(s.next)}後可以收`
  return '先種一顆蔥吧'
})
const hint = computed(() => {
  if (note.value) return note.value
  if (cells.value.some((c) => c.down)) return '其中一顆忘了加，把它找出來'
  if (cells.value.some((c) => c.bug)) return '有蟲，點一下抓掉'
  if (cells.value.some((c) => c.canMerge) && !HYBRIDS.some((h) => farm.book[h.id])) return '隔壁也熟了，合併看看'
  if (!farm.total) return '點空格種下去，熟了再點一下收成'
  return '關掉網頁也會繼續長'
})
const action = computed(() => {
  const c = cells.value[picked.value]
  if (!c || c.down) return null
  if (c.kind === 'stuck') return { label: 'Ctrl+C', run: () => halt(c.i) }
  if (c.kind === 'growing') return { label: '拔掉', run: () => uproot(c.i) }
  return null
})

function say(text, i = -1) {
  note.value = text
  picked.value = i
  clearTimeout(noteTimer)
  noteTimer = setTimeout(() => {
    note.value = ''
    picked.value = -1
  }, 6000)
}
function sound(kind, combo) {
  if (records.sound) playSound(kind, combo)
}

// ---------- 操作 ----------
function hit(i) {
  wakeSound()
  now.value = nowMs()
  const r = tap(farm, i, now.value)
  if (r.type === 'empty') return sow(i)
  if (r.type === 'harvest') return got(i, r)
  const crop = cropOf(farm.plots[i].c)
  if (r.type === 'bug') {
    saveFarm()
    sound('cut')
    say('抓到一隻蟲')
  } else if (r.type === 'wrong') say('這顆有分號，再找找')
  else if (r.type === 'stuck') say('它永遠都快好了', i)
  else say(`${crop.name}還要 ${shortTime(look(farm, i, now.value).left)}`, i)
}
function sow(i) {
  if (!plant(farm, i, seed.value, now.value)) return
  saveFarm()
  sound('cut')
  say('')
}
function got(i, r, kicker = '種出怪東西了') {
  saveFarm()
  const e = entryOf(r.id)
  // 連著收，音階一路往上
  chain = now.value - chainAt < 1500 ? chain + 1 : 1
  chainAt = now.value
  sound(r.id === 'r404' ? 'miss' : 'perfect', chain)
  navigator.vibrate?.(r.odd ? 30 : 10)
  if (i >= 0) {
    const id = ++popId
    pops[i] = { id, art: r.id, ugly: r.ugly && !r.odd }
    setTimeout(() => pops[i]?.id === id && delete pops[i], 900)
  }
  if (r.unlocked.length) say(`解鎖新種子：${r.unlocked[0].name}`)
  else say(r.ugly && !r.odd ? `收成：${e.name}，有點醜` : `收成：${e.name}`)
  if (r.odd && r.first) open(e, kicker)
}
function halt(i) {
  now.value = nowMs()
  const r = stop(farm, i, now.value)
  if (r) got(i, r)
}
function uproot(i) {
  if (!pull(farm, i, nowMs())) return
  saveFarm()
  say('拔掉了，可以重種')
}
function pick(c) {
  if (!isOpen(farm, c.id)) return
  farm.seed = c.id
  saveFarm()
}
// ---------- 合併 ----------
async function ask(i) {
  now.value = nowMs()
  if (!canMerge(farm, i, now.value)) return
  conflict.value = { i, left: cropOf(farm.plots[i].c), right: cropOf(farm.plots[i + 1].c) }
  await nextTick()
  goBtn.value?.focus({ preventScroll: true })
}
function resolve(keep) {
  const { i } = conflict.value
  conflict.value = null
  now.value = nowMs()
  const r = merge(farm, i, keep, now.value)
  if (!r) return
  got(keep === 'right' ? i + 1 : i, r, keep === 'both' ? '合併成功' : undefined)
  if (r.lost && !reveal.value) say(`${cropOf(r.lost).name}不見了，沒有備份`)
}

// ---------- 機房貓 ----------
const PURRS = ['呼嚕呼嚕', '牠瞇起眼睛', '牠踩到電源線，還好沒事', '牠覺得機櫃很暖', '牠看著你，不讓你走', '牠把尾巴收好了']
const catLater = (ms) => {
  clearTimeout(catTimer)
  catTimer = setTimeout(catCome, ms)
}
function catCome() {
  if (document.hidden || conflict.value || reveal.value) return catLater(10000)
  cat.value = { id: ++popId, back: Math.random() < 0.5, stop: false, heart: 0 }
  if (reducedMotion()) catTimer = setTimeout(catGone, 20000) // 不走動，坐一下就離開
}
function catGone() {
  cat.value = null
  catLater(35000 + Math.random() * 40000)
}
function petCat() {
  if (!cat.value) return
  wakeSound()
  const r = pet(farm)
  saveFarm()
  cat.value.stop = true
  cat.value.heart++
  clearTimeout(petTimer)
  petTimer = setTimeout(() => cat.value && (cat.value.stop = false), 1200)
  navigator.vibrate?.(8)
  if (r) return got(-1, r, '貓叼了東西給你')
  sound('perfect', 1)
  say(PURRS[farm.pets % PURRS.length])
}
// 卡在 99% 的藤，真的按 Ctrl+C 也停得掉
function onKey(e) {
  if (e.key === 'Escape') reveal.value = conflict.value = null
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'c' || String(getSelection())) return
  const c = cells.value.find((x) => x.kind === 'stuck' && !x.down && !x.bug)
  if (c && !reveal.value && !conflict.value) halt(c.i)
}

// ---------- 發現怪作物 ----------
async function open(e, kicker) {
  shared.value = ''
  reveal.value = { ...e, kicker }
  await nextTick()
  goBtn.value?.focus({ preventScroll: true })
}
async function share() {
  const e = reveal.value
  const flower = e.id === 'flower'
  const text = flower ? '你看，我在科網農場種的花會動。' : `我在科網農場種出了「${e.name}」。`
  const url = `${SITE}/play/farm${flower ? '?flower=1' : ''}`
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

function needText(c) {
  if (!isOpen(farm, c.id)) return `再收 ${c.need - farm.total} 次`
  const ms = growMs(c, room.value)
  return ms < 6e4 ? `${ms / 1000} 秒` : ms < 36e5 ? `${Math.ceil(ms / 6e4)} 分鐘` : `${ms / 36e5} 小時`
}
const isFast = (c) => isOpen(farm, c.id) && growMs(c, room.value) < c.ms
const tick = () => !document.hidden && (now.value = nowMs())
onMounted(() => {
  clock = setInterval(tick, 1000)
  catLater(7000)
  document.addEventListener('visibilitychange', tick)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearInterval(clock)
  clearTimeout(noteTimer)
  clearTimeout(catTimer)
  clearTimeout(petTimer)
  document.removeEventListener('visibilitychange', tick)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <section class="farm" aria-label="資訊科農場">
    <header class="fm-top">
      <div class="fm-say">
        <h2 class="fm-head num">{{ headline }}</h2>
        <p class="fm-note num" role="status">{{ hint }}</p>
      </div>
      <button v-if="action" type="button" class="btn btn--plain btn--sm fm-act" @click="action.run">{{ action.label }}</button>
      <button type="button" class="glass-btn glass fm-sound" :aria-label="records.sound ? '關掉聲音' : '打開聲音'" :aria-pressed="records.sound" @click="toggleSound">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          <path v-if="records.sound" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
          <path v-else d="m16 9.5 5 5M21 9.5l-5 5" />
        </svg>
      </button>
    </header>

    <div class="rack">
      <div v-if="cat" :key="cat.id" class="cat-walk" :class="{ 'is-back': cat.back, 'is-still': cat.stop }" @animationend.self="catGone">
        <button type="button" class="cat" aria-label="摸機房貓" @click="petCat">
          <PixelArt name="cat" /><PixelArt name="cat2" />
          <span v-if="cat.heart" :key="cat.heart" class="heart"><PixelArt name="heart" /></span>
        </button>
      </div>

      <p class="room"><b>{{ room.name }}</b><span>{{ room.desc }}</span></p>

      <div v-for="(row, r) in shelves" :key="r" class="shelf" :inert="!!reveal || !!conflict" :class="{ 'is-down': row.some((c) => c.down) }">
        <button v-for="c in row" :key="c.i" type="button" class="slot" :class="[`is-${c.kind}`, { 'is-wilted': c.down, 'is-bloom': c.bloom }]" @click="hit(c.i)">
          <span class="bay">
            <span v-if="c.art" class="plant" :style="{ '--rows': c.rows }"><PixelArt :name="c.art" :holes="c.ugly" /></span>
            <span v-else class="ghost"><PixelArt :name="seed" /></span>
            <span v-if="c.bug && !c.down" class="bug"><PixelArt name="bug" /></span>
          </span>
          <span class="tray">
            <b>{{ c.name }}</b>
            <span class="num">{{ c.time }}</span>
            <i class="bar" aria-hidden="true"><i :style="{ transform: `scaleX(${c.down ? 0 : c.p})` }"></i></i>
          </span>
          <span v-if="pops[c.i]" :key="pops[c.i].id" class="pop"><PixelArt :name="pops[c.i].art" :holes="pops[c.i].ugly" /></span>
        </button>
        <template v-for="(c, k) in row" :key="`m${c.i}`">
          <button v-if="c.canMerge" type="button" class="join" :style="{ '--k': k + 1 }" @click="ask(c.i)">合併</button>
        </template>
      </div>

      <div v-if="reveal" class="reveal" role="dialog" aria-modal="false" :aria-label="reveal.name">
        <div class="rv-art" :class="{ 'is-bloom': reveal.id === 'flower' }"><PixelArt :name="reveal.id" /></div>
        <p class="rv-kicker">{{ reveal.kicker }}</p>
        <h3>{{ reveal.name }}</h3>
        <p class="rv-desc">{{ reveal.desc }}</p>
        <div class="rv-actions">
          <button ref="goBtn" type="button" class="btn rv-go" @click="reveal = null">繼續種</button>
          <button type="button" class="btn rv-share" @click="share">分享</button>
        </div>
        <p v-if="shared" class="rv-desc" role="status">{{ shared }}</p>
      </div>

      <div v-else-if="conflict" class="reveal" role="dialog" aria-modal="false" aria-label="合併衝突">
        <div class="cf-art" aria-hidden="true"><PixelArt :name="conflict.left.id" /><PixelArt :name="conflict.right.id" /></div>
        <h3>合併衝突</h3>
        <p class="cf-code" aria-hidden="true">
          <span>&lt;&lt;&lt;&lt;&lt;&lt;&lt; <span>{{ conflict.left.name }}</span></span>
          <span>=======</span>
          <span>&gt;&gt;&gt;&gt;&gt;&gt;&gt; <span>{{ conflict.right.name }}</span></span>
        </p>
        <p class="rv-desc">只留一個的話，另一個會不見</p>
        <div class="rv-actions">
          <button ref="goBtn" type="button" class="btn rv-go" @click="resolve('both')">兩個都留</button>
          <button type="button" class="btn rv-share" @click="resolve('left')">{{ `留${conflict.left.name}` }}</button>
          <button type="button" class="btn rv-share" @click="resolve('right')">{{ `留${conflict.right.name}` }}</button>
        </div>
        <button type="button" class="cf-later" @click="conflict = null">先不要合併</button>
      </div>
    </div>

    <div class="seeds" role="radiogroup" aria-label="要種什麼">
      <button v-for="c in CROPS" :key="c.id" type="button" role="radio" class="seed" :aria-checked="seed === c.id" :disabled="!isOpen(farm, c.id)" @click="pick(c)">
        <span class="sd-art"><PixelArt :name="c.id" /></span>
        <b>{{ isOpen(farm, c.id) ? c.name : '還沒解鎖' }}</b>
        <span class="num" :class="{ 'is-fast': isFast(c) }">{{ needText(c) }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.farm {
  padding: 20px;
  border-radius: 28px;
  background: var(--surface-2);
  user-select: none;
  -webkit-user-select: none;
}
.fm-top {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 56px;
}
.fm-say {
  flex: 1;
  min-width: 0;
}
.fm-head {
  margin: 0;
  font-size: clamp(1.25rem, 4.6vw, 1.75rem);
  line-height: 1.25;
}
.fm-note {
  margin: 2px 0 0;
  color: var(--ink-2);
}
.fm-act {
  flex: none;
  min-height: 44px;
}
.fm-sound {
  display: grid;
  flex: none;
  place-items: center;
  border: 0;
  background: var(--glass-bg-strong);
}
.fm-sound svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* 機櫃：暗的箱子，每一排上面一條植物燈 */
.rack {
  position: relative;
  display: grid;
  gap: 10px;
  margin-top: 30px; /* 上面留給機房貓走路 */
  padding: 12px;
  border-radius: 18px;
  background: var(--farm-cabinet);
}
.room {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
  margin: 0;
  padding: 2px 2px 0;
  color: var(--farm-ink-2);
  font-size: 0.875rem;
}
.room b {
  color: var(--farm-ink);
}

/* 機房貓：沿著機櫃上緣走過去，點一下會停下來 */
.cat-walk {
  position: absolute;
  inset: auto 8px 100%;
  z-index: 2;
  pointer-events: none;
  animation: fm-cat 17s linear both;
}
.cat-walk.is-back {
  animation-direction: reverse;
}
.cat-walk.is-still,
.is-still .cat .px {
  animation-play-state: paused;
}
@keyframes fm-cat {
  from {
    opacity: 0;
    transform: translateX(0);
  }
  5%,
  95% {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: translateX(calc(100% - 56px));
  }
}
.cat {
  position: relative;
  display: block;
  width: 56px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  pointer-events: auto;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.cat > .px {
  position: absolute;
  inset: auto 0 0;
  animation: fm-paw 0.5s steps(1) infinite;
}
.cat > .px + .px {
  opacity: 0;
  animation-name: fm-paw-2;
}
.is-back .cat > .px {
  transform: scaleX(-1);
}
@keyframes fm-paw {
  50% {
    opacity: 0;
  }
}
@keyframes fm-paw-2 {
  50% {
    opacity: 1;
  }
}
.heart {
  position: absolute;
  left: 50%;
  bottom: 34px;
  width: 18px;
  margin-left: -9px;
  animation: fm-heart 1s var(--ease-out) both;
}
@keyframes fm-heart {
  from {
    transform: translateY(8px) scale(0.6);
  }
  60% {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: translateY(-12px);
  }
}
.shelf {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding-top: 4px;
  border-top: 3px solid var(--brand-light);
  background: linear-gradient(color-mix(in srgb, var(--brand) 34%, transparent), transparent 62%);
}
.shelf.is-down {
  border-top-color: var(--farm-red);
  background: none;
}
.slot {
  position: relative;
  display: grid;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: var(--farm-ink);
  font: inherit;
  text-align: left;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.slot:focus-visible {
  outline: 2px solid var(--farm-ink);
  outline-offset: 2px;
}
.bay {
  position: relative;
  display: grid;
  justify-items: center;
  align-items: end;
  height: clamp(104px, 27vw, 132px);
  overflow: hidden;
}
.plant,
.ghost {
  width: min(82%, 120px);
  transform-origin: 50% 100%;
}
.plant {
  transform: translateY(calc((16 - var(--rows)) / 16 * 100%));
}
.ghost {
  opacity: 0;
  filter: grayscale(1);
}
@media (hover: hover) {
  .slot:hover .ghost {
    opacity: 0.28;
  }
}
.slot:focus-visible .ghost {
  opacity: 0.28;
}
.is-ready .plant {
  animation: fm-sway 1.6s steps(2, jump-none) infinite alternate;
}
.is-bloom .plant,
.rv-art.is-bloom {
  animation: fm-dance 0.8s steps(2, jump-none) infinite alternate;
}
.is-wilted .plant {
  filter: grayscale(1) brightness(0.62);
  transform: rotate(-14deg) translateY(8%);
  animation: none;
}
.slot:active .plant {
  scale: 1 0.94;
}
@keyframes fm-sway {
  from {
    transform: rotate(-2deg);
  }
  to {
    transform: rotate(2deg);
  }
}
@keyframes fm-dance {
  from {
    transform: rotate(-9deg);
  }
  to {
    transform: rotate(9deg) translateY(-3%);
  }
}
.bug {
  position: absolute;
  bottom: 14%;
  left: 50%;
  width: 32px;
  animation: fm-crawl 2.4s steps(6) infinite alternate;
}
@keyframes fm-crawl {
  from {
    transform: translateX(-120%);
  }
  to {
    transform: translateX(20%);
  }
}
.tray {
  display: grid;
  gap: 1px;
  padding: 8px 10px 10px;
  border-radius: 4px 4px 10px 10px;
  background: var(--farm-tray);
  font-size: 0.8125rem;
  line-height: 1.35;
}
.tray b,
.tray span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tray b {
  font-size: 0.9375rem;
}
.tray span {
  color: var(--farm-ink-2);
}
.is-ready .tray,
.is-stuck .tray {
  background: var(--farm-tray-2);
}
.is-ready .tray span {
  color: var(--farm-ink);
  font-weight: 700;
}
.bar {
  display: block;
  height: 3px;
  margin-top: 5px;
  background: var(--farm-tray-2);
}
.is-ready .bar,
.is-stuck .bar {
  background: var(--farm-tray);
}
.bar i {
  display: block;
  height: 100%;
  background: var(--farm-ink);
  transform-origin: 0 50%;
}
.pop {
  position: absolute;
  bottom: 40%;
  left: 50%;
  z-index: 2;
  width: min(82%, 120px);
  pointer-events: none;
  animation: fm-pop 0.85s var(--ease-out) both;
}
@keyframes fm-pop {
  from {
    transform: translate(-50%, 30%);
  }
  55%,
  70% {
    opacity: 1;
    transform: translate(-50%, -22%);
  }
  to {
    opacity: 0;
    transform: translate(-50%, -34%);
  }
}

/* 兩格中間的「合併」 */
.join {
  position: absolute;
  left: calc((100% + 8px) / 3 * var(--k) - 4px);
  top: 42%;
  z-index: 1;
  min-height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: var(--farm-ink);
  color: var(--farm-cabinet);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 700;
  white-space: nowrap;
  transform: translate(-50%, -50%);
  touch-action: manipulation;
}
.join::after {
  content: '';
  position: absolute;
  inset: -6px; /* 手指好按一點 */
}
.join:active {
  transform: translate(-50%, -50%) scale(0.94);
}
.join:focus-visible,
.cat:focus-visible {
  outline: 2px solid var(--farm-gold);
  outline-offset: 2px;
}

/* 合併衝突 */
.cf-art {
  display: flex;
  gap: 18px;
}
.cf-art .px {
  width: clamp(64px, 18vw, 96px);
}
.reveal .cf-code {
  display: grid;
  margin: 4px 0;
  font-family: var(--font-mono);
  font-size: 0.875rem;
  line-height: 1.6;
  text-align: left;
  color: var(--farm-ink-2);
}
.cf-later {
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  background: none;
  color: var(--farm-ink-2);
  font: inherit;
  font-size: 0.875rem;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* 第一次種出怪作物 */
.reveal {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 6px;
  padding: 20px;
  border-radius: 18px;
  background: var(--farm-cabinet);
  color: var(--farm-ink);
  text-align: center;
  animation: fm-in var(--dur-3) var(--ease-out);
}
@keyframes fm-in {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
}
.reveal h3,
.reveal p {
  margin: 0;
}
.reveal h3 {
  font-size: clamp(1.375rem, 5.4vw, 2rem);
  text-wrap: balance;
}
.rv-art {
  width: clamp(112px, 34vw, 176px);
  margin-bottom: 10px;
  transform-origin: 50% 100%;
}
.rv-kicker,
.rv-desc {
  color: var(--farm-ink-2);
}
.rv-desc {
  max-width: 24em;
  text-wrap: balance;
}
.rv-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 14px;
}
.farm .reveal .rv-actions .btn {
  min-height: 48px;
  box-shadow: none;
}
.farm .reveal .rv-actions .btn.rv-go {
  background: var(--farm-ink);
  color: var(--farm-cabinet);
}
.farm .reveal .rv-actions .btn.rv-share {
  background: var(--farm-tray-2);
  color: var(--farm-ink);
}

/* 種子 */
.seeds {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 16px;
}
.seed {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  column-gap: 10px;
  align-items: center;
  min-height: 60px;
  padding: 8px;
  border: 0;
  border-radius: 14px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  text-align: left;
  box-shadow: inset 0 0 0 1px var(--line-strong);
}
.seed[aria-checked='true'] {
  box-shadow: inset 0 0 0 2px var(--brand);
}
.sd-art {
  grid-row: span 2;
  padding: 5px;
  border-radius: 9px;
  background: var(--farm-cabinet);
}
.seed b,
.seed .num {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.seed b {
  align-self: end;
  font-size: 0.9375rem;
  line-height: 1.3;
}
.seed .num {
  align-self: start;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.seed .num.is-fast {
  color: var(--ink);
  font-weight: 700;
}
.seed:disabled {
  background: none;
}
.seed:disabled b {
  color: var(--ink-3);
}
.seed:disabled .sd-art svg {
  filter: brightness(0) invert(0.32);
}
@media (max-width: 520px) {
  .farm {
    padding: 16px 12px 12px;
    border-radius: 22px;
  }
  .rack {
    padding: 8px;
  }
  .shelf {
    gap: 6px;
  }
  .tray {
    padding: 7px 7px 9px;
  }
  .seed {
    grid-template-columns: 1fr;
    justify-items: center;
    padding: 8px 4px;
    text-align: center;
  }
  .sd-art {
    grid-row: auto;
    width: 40px;
    margin-bottom: 4px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .is-ready .plant,
  .is-bloom .plant,
  .rv-art.is-bloom,
  .bug,
  .cat-walk,
  .cat > .px,
  .reveal {
    animation: none;
  }
  .pop {
    animation-timing-function: steps(1);
  }
}
</style>
