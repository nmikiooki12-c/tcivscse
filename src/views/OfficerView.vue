<script setup>
// 科幹個人頁（/council/:id）。2026-12-22 重新設計（使用者說原本的版本醜）：
// - 去背照站在一片「玻璃舞台」上，頭超出舞台上緣（不再站在一條黑線上、背後也不放大號空心編號）
// - 職位、名字在舞台上方；舞台底部浮著「看 IG 幹介」和左右換人的圓形玻璃鍵
// - 同屆名單改成一排大頭貼（手機左右捲），目前這位有一圈紫色，點了就換
// 電腦版：左邊舞台、右邊文字。←→ 鍵換人；手機左右滑換人。換人時照片從換的方向滑進來。
// 去背照不放底色（使用者說過設計稿的紫色拱形只是示意）。
import { usePageTitle } from '@/utils/pageTitle'
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useOfficers } from '@/stores/content'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { all, status } = useOfficers()

const officer = computed(() => all.value.find((o) => o.id === props.id) ?? null)
const sameTerm = computed(() =>
  officer.value ? all.value.filter((o) => o.term === officer.value.term).sort((a, b) => a.order - b.order) : []
)
const index = computed(() => sameTerm.value.findIndex((o) => o.id === props.id))
// 第一位往前是最後一位、最後一位往後回到第一位：一直滑都換得到人，不會出現「沒有了」的空格
const wrapAt = (i) => {
  const n = sameTerm.value.length
  return n > 1 && index.value >= 0 ? sameTerm.value[(i + n) % n] : null
}
const prev = computed(() => wrapAt(index.value - 1))
const next = computed(() => wrapAt(index.value + 1))
// 分頁標題：「總幹 江丞宇」，搜尋結果和分頁才分得出是誰
usePageTitle(() => props.id, () => officer.value && `${officer.value.position} ${officer.value.name}・第 ${officer.value.term} 屆科學會`)
const pad = (n) => String(n).padStart(2, '0')

// 換人的方向：往後換照片從右邊滑進來，往前換從左邊（循環的頭尾也照最短的方向算）
const dir = ref(1)
watch(index, (now, before) => {
  const n = sameTerm.value.length
  if (before < 0 || now < 0 || !n) return
  const step = (now - before + n) % n
  dir.value = step === 0 ? 1 : step <= n / 2 ? 1 : -1
})
// 名單：目前這位捲到看得到的地方（手機是一排可以左右捲）
const rosterEl = ref(null)
watch(
  () => props.id,
  () =>
    nextTick(() => {
      // 只左右捲名單本身，不用 scrollIntoView（它會連整頁一起上下捲）
      const list = rosterEl.value
      const el = list?.querySelector('[aria-current="page"]')
      if (!list || !el || list.scrollWidth <= list.clientWidth) return
      const box = list.getBoundingClientRect()
      const item = el.getBoundingClientRect()
      const left = list.scrollLeft + item.left - box.left - (box.width - item.width) / 2
      list.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }),
  { immediate: true }
)

function back() {
  if (window.history.state?.back) router.back()
  else router.push('/council')
}
function go(o) {
  if (o) router.replace(`/council/${o.id}`)
}

// 電腦：←→ 換人（打字時不搶）
function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const t = e.target
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
  if (e.key === 'ArrowLeft') go(prev.value)
  else if (e.key === 'ArrowRight') go(next.value)
}
// 手機：橫向快滑換人，直向捲動不受影響
let sx = 0
let sy = 0
let st = 0
function onTouchStart(e) {
  const p = e.touches[0]
  sx = p.clientX
  sy = p.clientY
  st = Date.now()
}
function onTouchEnd(e) {
  const p = e.changedTouches[0]
  const dx = p.clientX - sx
  const dy = p.clientY - sy
  if (Math.abs(dx) < 56 || Math.abs(dy) > Math.abs(dx) * 0.6 || Date.now() - st > 600) return
  go(dx < 0 ? next.value : prev.value)
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <main class="page officer-page">
    <!-- 去背照邊緣常有一圈白邊：把透明邊界往內收 1px 再柔化 -->
    <svg class="defs" width="0" height="0" aria-hidden="true">
      <filter id="cutout-edge" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="erode" radius="1.2" result="eroded" />
        <feGaussianBlur in="eroded" stdDeviation="0.5" result="soft" />
        <feComposite in="SourceGraphic" in2="soft" operator="in" />
      </filter>
    </svg>

    <div class="profile-wrap">
      <div class="profile-top">
        <button class="back glass" data-cursor="返回" @click="back"><AppIcon name="chevron-left" :size="16" />科學會</button>
        <span v-if="sameTerm.length > 1" class="profile-count num">
          <b>{{ pad(index + 1) }}</b> / {{ pad(sameTerm.length) }}<span class="key-hint">← → 鍵換人</span>
        </span>
      </div>

      <section
        v-if="officer"
        class="profile"
        :style="{ '--dir': dir }"
        :aria-label="`${officer.position} ${officer.name}`"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <div :key="'t' + officer.id" class="intro">
          <p class="intro-kicker num">CSE 科學會・第 {{ officer.term }} 屆</p>
          <p class="intro-pos">{{ officer.position }}</p>
          <h1 class="intro-name">{{ officer.name }}</h1>
        </div>

        <figure class="stage glass">
          <!-- 照片的裁切框比舞台高：上面不裁（頭可以超出舞台），下面跟著舞台的圓角裁掉 -->
          <span class="stage-clip">
            <img v-if="officer.portrait" :key="officer.id" :src="officer.portrait" :alt="officer.name" class="stage-cut" data-morph-to />
            <img v-else-if="officer.photo" :key="officer.id" :src="officer.photo" :alt="officer.name" class="stage-photo" data-morph-to />
            <span v-else :key="officer.id" class="stage-initial" aria-hidden="true">{{ officer.name.slice(0, 1) }}</span>
          </span>
          <figcaption class="stage-bar">
            <a v-if="officer.postUrl" :href="officer.postUrl" target="_blank" rel="noopener" class="ig glass" data-cursor="開啟 ↗">
              看 IG 幹介<AppIcon name="external" :size="16" />
            </a>
            <span v-else class="ig ig--none glass">幹介貼文還沒發</span>
            <nav v-if="prev && next" class="pager" aria-label="同屆的上一位、下一位">
              <RouterLink :to="`/council/${prev.id}`" replace class="pager-btn glass" :aria-label="`上一位：${prev.position} ${prev.name}`" data-cursor="上一位">
                <AppIcon name="chevron-left" :size="20" />
              </RouterLink>
              <RouterLink :to="`/council/${next.id}`" replace class="pager-btn glass" :aria-label="`下一位：${next.position} ${next.name}`" data-cursor="下一位">
                <AppIcon name="chevron-right" :size="20" />
              </RouterLink>
            </nav>
          </figcaption>
        </figure>
      </section>

      <section v-else class="profile profile--empty">
        <h1 class="intro-name">{{ status === 'loading' ? '　' : '找不到' }}</h1>
        <p v-if="status !== 'loading'" class="profile-missing">網址可能打錯了，或資料已經刪除。</p>
      </section>

      <section v-if="officer && sameTerm.length > 1" class="roster" aria-label="同屆科幹">
        <div class="roster-head">
          <h2 class="roster-title">第 {{ officer.term }} 屆科學會</h2>
          <span class="roster-note num">{{ sameTerm.length }} 位</span>
        </div>
        <ul ref="rosterEl" class="team">
          <li v-for="o in sameTerm" :key="o.id">
            <RouterLink :to="`/council/${o.id}`" replace class="team-link" :aria-current="o.id === officer.id ? 'page' : undefined">
              <span class="team-face">
                <img v-if="o.photo" :src="o.photo" alt="" loading="lazy" />
                <span v-else>{{ o.name.slice(0, 1) }}</span>
              </span>
              <span class="team-pos">{{ o.position }}</span>
              <span class="team-name">{{ o.name }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>
  </main>
</template>

<style scoped>
.defs {
  position: absolute;
  width: 0;
  height: 0;
}
.profile-wrap {
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + var(--topnav-h) + 20px) var(--gutter) 40px;
}

/* 上方：返回膠囊＋第幾位 */
.profile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
.back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 44px;
  padding: 0 18px 0 12px;
  border-radius: 999px;
  background: var(--glass-bg-strong);
  color: var(--ink);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: transform 160ms var(--ease-out);
}
.back:active,
.ig:active,
.pager-btn:active,
.team-link:active {
  transform: var(--glass-press, scale(0.97));
}
.profile-count {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}
.profile-count b {
  color: var(--ink);
  font-weight: 700;
}
.key-hint {
  margin-left: 14px;
}
@media (max-width: 899.98px), (hover: none) {
  .key-hint {
    display: none;
  }
}

/* 手機：名字在上、舞台在下；電腦：左舞台、右名字 */
.profile {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}
@media (min-width: 900px) {
  .profile {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    grid-template-areas: 'stage intro';
    align-items: end;
    column-gap: clamp(32px, 5vw, 72px);
  }
  .stage {
    grid-area: stage;
  }
  .intro {
    grid-area: intro;
    padding-bottom: 8px;
  }
}

/* 名字：小標 → 職位 → 大名字，換人時一起從下面浮上來 */
.intro {
  display: grid;
  align-content: end;
}
.intro-kicker {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.04em;
  color: var(--ink-3);
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
.intro-pos {
  margin-top: 14px;
  font-size: 1.0625rem;
  font-weight: 800;
  color: var(--brand);
  animation: rise var(--dur-3) var(--ease-out) 0.04s backwards;
}
.intro-name {
  margin-top: 2px;
  font-size: clamp(3rem, 7.5vw, 5.5rem);
  font-weight: 900;
  line-height: 1.02;
  letter-spacing: 0.02em;
  animation: rise var(--dur-3) var(--ease-out) 0.08s backwards;
}

/* 玻璃舞台：一片圓角玻璃，去背照站在上面，頭可以超出上緣 */
.stage {
  --stage-h: clamp(300px, 92vw, 440px);
  --pop: 56px; /* 照片超出舞台上緣多少 */
  position: relative;
  height: var(--stage-h);
  margin: var(--pop) 0 0;
  border-radius: 32px;
  background: var(--glass-bg-strong);
  backdrop-filter: blur(20px) saturate(170%);
  -webkit-backdrop-filter: blur(20px) saturate(170%);
}
@media (min-width: 900px) {
  .stage {
    --stage-h: clamp(380px, 56vh, 520px);
    --pop: 72px;
  }
}
/* 照片腳下一點陰影，看起來是「站在」玻璃上（放在裁切框裡，不蓋掉玻璃的邊緣打光） */
.stage-clip::before {
  content: '';
  position: absolute;
  left: 18%;
  right: 18%;
  bottom: 0;
  height: 28px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(0 0 0 / 0.12), transparent);
  pointer-events: none;
}
.stage-clip {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  top: calc(var(--pop) * -1);
  overflow: hidden;
  border-radius: 0 0 32px 32px;
  pointer-events: none;
  z-index: 1; /* 照片蓋過玻璃上緣那條亮邊，頭才像真的站出來 */
}
.stage-cut,
.stage-photo {
  position: absolute;
  left: 50%;
  bottom: 0;
  translate: -50% 0;
  animation: photo-in 520ms var(--ease-out) backwards;
}
.stage-cut {
  height: 100%;
  width: auto;
  max-width: none;
  object-fit: contain;
  object-position: 50% 100%;
  filter: url(#cutout-edge);
}
/* 只有方形照片（沒有去背）：裁成上圓下方的拱形，放在舞台裡，不超出上緣 */
.stage-photo {
  bottom: 0;
  width: min(62%, 300px);
  height: calc(100% - var(--pop) - 24px);
  border-radius: 999px 999px 0 0;
  object-fit: cover;
  object-position: 50% 20%;
}
.stage-initial {
  position: absolute;
  inset: var(--pop) 0 0;
  display: grid;
  place-items: center;
  font-size: clamp(5rem, 16vw, 8rem);
  font-weight: 900;
  color: var(--brand);
  animation: photo-in 520ms var(--ease-out) backwards;
}
@keyframes photo-in {
  from {
    opacity: 0;
    transform: translateX(calc(var(--dir, 1) * 36px)) scale(0.98);
    filter: blur(4px);
  }
}
/* 舞台底部：左邊幹介、右邊換人，浮在照片上的玻璃鍵 */
.stage-bar {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.ig {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 0 20px;
  border-radius: 999px;
  background: var(--glass-bg-strong);
  color: var(--ink);
  font-weight: 800;
  transition: transform 160ms var(--ease-out);
}
.ig--none {
  color: var(--ink-3);
  font-weight: 600;
  font-size: 0.875rem;
}
.pager {
  display: flex;
  gap: 8px;
}
.pager-btn {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--glass-bg-strong);
  color: var(--ink);
  transition: transform 160ms var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .pager-btn:hover,
  .ig:hover {
    transform: translateY(-2px);
  }
}

.profile--empty {
  display: grid;
  place-content: center;
  min-height: 40vh;
  text-align: center;
}
.profile-missing {
  margin-top: 12px;
  color: var(--ink-2);
}

/* 同屆名單：一排大頭貼，目前這位有一圈紫色；手機左右捲，電腦排成一列或兩列 */
.roster {
  margin-top: 32px;
}
.roster-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.roster-title {
  font-size: 1.125rem;
  font-weight: 800;
}
.roster-note {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}
.team {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 18px 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
@media (max-width: 899.98px) {
  .team {
    display: flex;
    gap: 4px;
    margin: 0 calc(var(--gutter) * -1);
    padding: 4px var(--gutter) 8px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
  }
  .team::-webkit-scrollbar {
    display: none;
  }
  .team li {
    flex: none;
    width: 76px;
    scroll-snap-align: center;
  }
}
.team-link {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 6px 2px;
  border-radius: 18px;
  text-align: center;
  transition: transform 160ms var(--ease-out);
}
.team-face {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin-bottom: 6px;
  overflow: hidden;
  border-radius: 50%;
  background: var(--surface-2);
  box-shadow: 0 0 0 1px var(--line);
  font-weight: 800;
  color: var(--ink-3);
  transition: box-shadow 200ms var(--ease-out), transform 200ms var(--ease-out);
}
.team-face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.team-pos {
  font-size: 0.6875rem;
  font-weight: 700;
  color: var(--ink-3);
}
.team-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 0.875rem;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.team-link[aria-current='page'] .team-face {
  box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--brand);
  transform: scale(1.06);
}
.team-link[aria-current='page'] .team-pos {
  color: var(--brand);
}
.team-link[aria-current='page'] .team-name {
  font-weight: 900;
}
@media (hover: hover) and (pointer: fine) {
  .team-link:not([aria-current='page']):hover .team-face {
    transform: translateY(-2px);
    box-shadow: 0 0 0 1px var(--line-strong);
  }
}

@media (prefers-reduced-motion: reduce) {
  .profile-top,
  .intro-kicker,
  .intro-pos,
  .intro-name,
  .stage-cut,
  .stage-photo,
  .stage-initial {
    animation: none;
  }
}
</style>
