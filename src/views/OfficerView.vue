<script setup>
// 科幹個人頁（/council/:id）：拱形照片＋淡淡的大號編號，右邊（手機在下面）是職位、名字、幹介、負責什麼、上一位／下一位。
// 電腦版整塊放在一張玻璃卡裡，←→ 鍵換人；手機左右滑換人。下面是同屆名單，點名字切換。
import { computed, onMounted, onBeforeUnmount } from 'vue'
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
const prev = computed(() => sameTerm.value[index.value - 1] ?? null)
const next = computed(() => sameTerm.value[index.value + 1] ?? null)
const pad = (n) => String(n).padStart(2, '0')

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
          {{ pad(index + 1) }} / {{ pad(sameTerm.length) }}<span class="key-hint">← → 鍵切換</span>
        </span>
      </div>

      <section
        v-if="officer"
        :key="officer.id"
        class="profile"
        :aria-label="`${officer.position} ${officer.name}`"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <figure class="portrait">
          <span class="portrait-no num" aria-hidden="true">{{ pad(index + 1) }}</span>
          <span class="arch">
            <img v-if="officer.portrait" :src="officer.portrait" :alt="officer.name" class="arch-cut" />
            <img v-else-if="officer.photo" :src="officer.photo" :alt="officer.name" class="arch-photo" />
            <span v-else class="arch-initial" aria-hidden="true">{{ officer.name.slice(0, 1) }}</span>
          </span>
        </figure>

        <div class="intro">
          <p class="intro-kicker num">CSE 科學會・第 {{ officer.term }} 屆</p>
          <p class="intro-pos">{{ officer.position }}</p>
          <h1 class="intro-name">{{ officer.name }}</h1>
          <div class="intro-actions">
            <a v-if="officer.postUrl" :href="officer.postUrl" target="_blank" rel="noopener" class="ig glass" data-cursor="開啟 ↗">
              看 IG 幹介<AppIcon name="external" :size="16" />
            </a>
            <span v-else class="ig-none">幹介貼文還沒發</span>
            <span v-if="sameTerm.length > 1" class="swipe-hint">左右滑動換人</span>
          </div>

          <div class="duty">
            <p class="duty-title">負責什麼</p>
            <p class="duty-text">{{ officer.duty || '還沒填，之後會補上。' }}</p>
          </div>

          <nav v-if="sameTerm.length > 1" class="pager" aria-label="同屆的上一位、下一位">
            <RouterLink v-if="prev" :to="`/council/${prev.id}`" replace class="pager-link glass" data-cursor="上一位">
              <span class="pager-dir">← 上一位</span>
              <span class="pager-name">{{ prev.position }} {{ prev.name }}</span>
            </RouterLink>
            <span v-else class="pager-link glass is-off" aria-hidden="true">
              <span class="pager-dir">← 上一位</span><span class="pager-name">沒有了</span>
            </span>
            <RouterLink v-if="next" :to="`/council/${next.id}`" replace class="pager-link pager-link--next glass" data-cursor="下一位">
              <span class="pager-dir">下一位 →</span>
              <span class="pager-name">{{ next.position }} {{ next.name }}</span>
            </RouterLink>
            <span v-else class="pager-link pager-link--next glass is-off" aria-hidden="true">
              <span class="pager-dir">下一位 →</span><span class="pager-name">沒有了</span>
            </span>
          </nav>
        </div>
      </section>

      <section v-else class="profile profile--empty">
        <h1 class="intro-name">{{ status === 'loading' ? '　' : '找不到' }}</h1>
        <p v-if="status !== 'loading'" class="profile-missing">網址可能打錯了，或資料已經刪除。</p>
      </section>

      <section v-if="officer && sameTerm.length > 1" class="roster" aria-label="同屆科幹">
        <div class="roster-head">
          <h2 class="roster-title">第 {{ officer.term }} 屆科學會</h2>
          <span class="roster-note num">{{ sameTerm.length }} 位・點名字切換</span>
        </div>
        <ul class="team">
          <li v-for="o in sameTerm" :key="o.id">
            <RouterLink
              :to="`/council/${o.id}`"
              replace
              class="team-link glass"
              :aria-current="o.id === officer.id ? 'page' : undefined"
            >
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
  margin-bottom: 18px;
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
.pager-link:active,
.team-link:active {
  transform: scale(0.97);
}
.profile-count {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}
.key-hint {
  margin-left: 14px;
}
@media (max-width: 899.98px), (hover: none) {
  .key-hint {
    display: none;
  }
}

/* 主卡：電腦是一張玻璃卡（左照片、右文字），手機直接排在頁面上 */
.profile {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
@media (min-width: 900px) {
  .profile {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    column-gap: clamp(28px, 4vw, 56px);
    padding: 28px clamp(24px, 3vw, 40px) 24px 28px;
    border: 1px solid var(--glass-border);
    border-radius: 32px;
    background: var(--glass-bg-strong);
    backdrop-filter: blur(20px) saturate(170%);
    -webkit-backdrop-filter: blur(20px) saturate(170%);
    box-shadow: var(--glass-shadow);
  }
}

/* 照片：拱形色塊站在一條線上，背後淡淡的大號編號 */
.portrait {
  position: relative;
  display: grid;
  place-items: end center;
  margin: 0;
  height: clamp(340px, 62vw, 520px);
  border-bottom: 2px solid var(--ink);
}
@media (min-width: 900px) {
  .portrait {
    align-self: stretch;
    height: auto;
    min-height: clamp(380px, 52vh, 520px);
    padding-top: 36px;
  }
}
.portrait-no {
  position: absolute;
  top: 0;
  right: 0;
  font-family: var(--font-mono);
  font-size: clamp(8rem, 28vw, 13rem);
  font-weight: 400;
  line-height: 0.8;
  letter-spacing: -0.04em;
  color: transparent;
  -webkit-text-stroke: 1.5px var(--line-strong);
  user-select: none;
  animation: rise var(--dur-3) var(--ease-out) 0.05s backwards;
}
.arch {
  position: relative;
  display: grid;
  place-items: center;
  width: min(68%, 300px);
  height: 92%;
  overflow: hidden;
  border-radius: 999px 999px 0 0;
  background: linear-gradient(180deg, color-mix(in srgb, var(--brand) 12%, var(--surface)), color-mix(in srgb, var(--brand) 22%, var(--surface)));
  animation: photo-in var(--dur-3) var(--ease-out) 0.1s backwards;
}
.arch-cut {
  position: absolute;
  left: 50%;
  bottom: 0;
  translate: -50% 0;
  height: 94%;
  width: auto;
  max-width: none;
  object-fit: contain;
  object-position: 50% 100%;
  filter: url(#cutout-edge);
}
.arch-photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.arch-initial {
  font-size: clamp(5rem, 16vw, 7.5rem);
  font-weight: 900;
  line-height: 1;
  color: var(--brand);
}

/* 文字：小標 → 職位 → 名字 → 幹介 → 負責什麼 → 上一位／下一位 */
.intro {
  display: grid;
  align-content: center;
  padding-top: 22px;
}
@media (min-width: 900px) {
  .intro {
    padding-top: 0;
  }
}
.intro-kicker {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.04em;
  color: var(--ink-3);
  animation: rise var(--dur-3) var(--ease-out) 0.12s backwards;
}
.intro-pos {
  margin-top: 18px;
  font-size: 1.125rem;
  font-weight: 800;
  animation: rise var(--dur-3) var(--ease-out) 0.16s backwards;
}
.intro-pos::before {
  content: '';
  display: inline-block;
  width: 28px;
  height: 2px;
  margin-right: 12px;
  vertical-align: 0.32em;
  background: var(--ink);
}
.intro-name {
  margin-top: 6px;
  font-size: clamp(3.25rem, 7vw, 5rem);
  font-weight: 900;
  line-height: 1.05;
  letter-spacing: 0.02em;
  animation: rise var(--dur-3) var(--ease-out) 0.2s backwards;
}
.intro-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  margin-top: 20px;
  animation: rise var(--dur-3) var(--ease-out) 0.26s backwards;
}
.ig {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 22px;
  border-radius: 999px;
  background: var(--glass-bg-strong);
  color: var(--ink);
  font-weight: 800;
  transition: transform 160ms var(--ease-out);
}
.ig-none {
  color: var(--ink-3);
}
.swipe-hint {
  font-size: 0.875rem;
  color: var(--ink-3);
}
@media (min-width: 900px) and (hover: hover) {
  .swipe-hint {
    display: none;
  }
}

.duty {
  margin-top: 20px;
  padding: 16px 18px;
  border: 1.5px dashed var(--line-strong);
  border-radius: 20px;
  animation: rise var(--dur-3) var(--ease-out) 0.3s backwards;
}
.duty-title {
  font-weight: 800;
}
.duty-text {
  margin-top: 4px;
  color: var(--ink-2);
  line-height: 1.6;
}

.pager {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 16px;
  animation: rise var(--dur-3) var(--ease-out) 0.34s backwards;
}
.pager-link {
  display: grid;
  gap: 2px;
  min-width: 0;
  padding: 14px 18px;
  border-radius: 20px;
  background: var(--glass-bg-strong);
  transition: transform 160ms var(--ease-out);
}
.pager-link--next {
  text-align: right;
}
.pager-dir {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.pager-name {
  overflow: hidden;
  font-weight: 800;
  color: var(--brand);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.pager-link.is-off {
  opacity: 0.5;
  box-shadow: none;
}
.pager-link.is-off .pager-name {
  color: var(--ink-3);
}
@media (hover: hover) and (pointer: fine) {
  .pager-link:not(.is-off):hover,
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

/* 同屆名單：職位小字＋名字，目前這位是深色 */
.roster {
  margin-top: 28px;
}
.roster-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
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
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
@media (min-width: 1100px) {
  .team {
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }
}
@media (max-width: 899.98px) {
  .team {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.team-link {
  display: grid;
  gap: 1px;
  min-height: 52px;
  padding: 9px 14px;
  border-radius: 16px;
  background: var(--glass-bg-strong);
  transition: transform 160ms var(--ease-out), background-color 200ms var(--ease-out);
}
.team-pos {
  font-size: 0.6875rem;
  font-weight: 700;
  color: var(--brand);
}
.team-name {
  overflow: hidden;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.team-link[aria-current='page'] {
  border-color: transparent;
  background: var(--ink);
  color: var(--bg);
}
.team-link[aria-current='page'] .team-pos {
  color: color-mix(in srgb, var(--bg) 70%, transparent);
}
@media (hover: hover) and (pointer: fine) {
  .team-link:not([aria-current='page']):hover {
    transform: translateY(-2px);
  }
}

@keyframes photo-in {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .profile-top,
  .portrait-no,
  .arch,
  .intro-kicker,
  .intro-pos,
  .intro-name,
  .intro-actions,
  .duty,
  .pager {
    animation: none;
  }
}
</style>
