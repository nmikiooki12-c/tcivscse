<script setup>
// 跑馬燈：接下來的事項排成一行一直往左跑，像車站的跑馬燈。
//   - 平常慢慢跑；往下捲時跟著加速、文字微微傾斜，往上捲就倒著跑，停下來後慢慢回到原本的速度
//   - 滑鼠移上去會放慢，方便看清楚
//   - 「減少動態效果」打開時不動，只排成一行
import { reducedMotion } from '@/utils/motion'
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  // [{ id, title, tone, text }]；tone 是 exam／activity／holiday，聖誕節那一則是 star
  items: { type: Array, required: true }
})

const track = ref(null)
const reduced = ref(false)
let frame = 0
let x = 0
let last = 0
let boost = 0 // 捲動帶來的額外速度（px/s），會慢慢衰減
let lastScroll = 0
let hovering = false
const BASE = 48 // px/s

function loop(now) {
  const el = track.value
  if (!el) return
  const dt = Math.min(0.05, (now - (last || now)) / 1000)
  last = now
  boost *= Math.exp(-3.2 * dt) // 大約 0.3 秒衰減一半
  const speed = (BASE + boost) * (hovering ? 0.25 : 1)
  const half = el.scrollWidth / 2 // 內容重複兩份，跑完一份就接回開頭
  x -= speed * dt
  if (half > 0) {
    if (x <= -half) x += half
    if (x > 0) x -= half
  }
  const skew = Math.max(-8, Math.min(8, boost / 90))
  el.style.transform = `translate3d(${x}px, 0, 0) skewX(${-skew}deg)`
  frame = requestAnimationFrame(loop)
}

function onScroll() {
  const y = window.scrollY
  const dy = y - lastScroll
  lastScroll = y
  boost = Math.max(-900, Math.min(1400, boost + dy * 9))
}

onMounted(() => {
  reduced.value = reducedMotion()
  if (reduced.value) return
  lastScroll = window.scrollY
  window.addEventListener('scroll', onScroll, { passive: true })
  frame = requestAnimationFrame(loop)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <div
    v-if="items.length"
    class="ticker"
    :class="{ 'is-static': reduced }"
    role="marquee"
    aria-label="接下來的事項"
    @pointerenter="hovering = true"
    @pointerleave="hovering = false"
  >
    <div ref="track" class="track">
      <template v-for="copy in reduced ? 1 : 2" :key="copy">
        <span v-for="it in items" :key="`${copy}-${it.id}`" class="item" :aria-hidden="copy === 2 ? 'true' : undefined">
          <!-- 聖誕節那一則用星星代替類型圓點（不是考試／活動／放假，所以不用顏色） -->
          <svg v-if="it.tone === 'star'" class="star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l2.5 5.6 6.1.6-4.6 4.1 1.3 6-5.3-3.1-5.3 3.1 1.3-6L1.4 7.7l6.1-.6z" /></svg>
          <span v-else class="dot" :class="`dot--${it.tone}`"></span>
          <span class="title">{{ it.title }}</span>
          <b class="days num" :class="`tone-${it.tone}`">{{ it.text }}</b>
          <span class="sep" aria-hidden="true">／</span>
        </span>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* 黑底白字的一條帶子（深色模式是深灰底），類型顏色只留在小圓點和天數 */
.ticker {
  position: relative;
  z-index: 1;
  overflow: hidden;
  background: var(--band-bg);
  color: var(--band-fg);
  border-block: 1px solid var(--line-strong);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
}
.track {
  display: flex;
  width: max-content;
  padding: 14px 0;
  will-change: transform;
}
.is-static .track {
  width: auto;
  flex-wrap: wrap;
  padding-inline: var(--gutter);
}
.item {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding-right: 22px;
  font-size: clamp(1rem, 1.6vw, 1.375rem);
  font-weight: 700;
  white-space: nowrap;
}
.dot {
  box-shadow: 0 0 0 2px var(--band-bg);
}
.star {
  flex: none;
  width: 0.8em;
  height: 0.8em;
  fill: currentColor;
}
/* 深底上類型色要亮一點才看得清楚：用深色模式那組（在淺色模式的黑底上） */
.days {
  color: color-mix(in srgb, var(--tone) 72%, var(--band-fg));
}
.sep {
  margin-left: 12px;
  font-weight: 400;
  opacity: 0.35;
}
</style>
