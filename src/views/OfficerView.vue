<script setup>
// 科幹個人頁（/council/:id）：像刊物的人物頁——左邊是文字（職位、名字、幹介連結），右邊是去背照站在一條細線上。
// 文字不壓在照片上；手機先看照片，文字接在下面。下面是同屆的上一位／下一位和整屆的人。
import { computed } from 'vue'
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
</script>

<template>
  <main class="page officer-page">
    <!-- 去背照邊緣常有一圈白邊：把透明邊界往內收 1px 再柔化，深色底上才不會發光 -->
    <svg class="defs" width="0" height="0" aria-hidden="true">
      <filter id="cutout-edge" color-interpolation-filters="sRGB">
        <feMorphology in="SourceAlpha" operator="erode" radius="1.2" result="eroded" />
        <feGaussianBlur in="eroded" stdDeviation="0.5" result="soft" />
        <feComposite in="SourceGraphic" in2="soft" operator="in" />
      </filter>
    </svg>

    <div class="profile-wrap">
      <div class="profile-top">
        <button class="hero-btn page-back" data-cursor="返回" @click="back"><AppIcon name="chevron-left" :size="18" />科學會</button>
        <span v-if="sameTerm.length > 1" class="profile-count num">{{ pad(index + 1) }} / {{ pad(sameTerm.length) }}</span>
      </div>

      <section v-if="officer" :key="officer.id" class="profile" :aria-label="`${officer.position} ${officer.name}`">
        <figure class="portrait">
          <!-- 背景淡淡的大號編號：同屆第幾位 -->
          <span class="portrait-no num" aria-hidden="true">{{ pad(index + 1) }}</span>
          <img v-if="officer.portrait" :src="officer.portrait" :alt="officer.name" class="portrait-img" />
          <img v-else-if="officer.photo" :src="officer.photo" :alt="officer.name" class="portrait-img portrait-img--square" />
          <span v-else class="portrait-initial" aria-hidden="true">{{ officer.name.slice(-2) }}</span>
        </figure>

        <div class="intro">
          <p class="intro-kicker num">CSE 科學會・第 {{ officer.term }} 屆</p>
          <p class="intro-pos">{{ officer.position }}</p>
          <h1 class="intro-name"><span v-scramble>{{ officer.name }}</span></h1>
          <p v-if="officer.duty" class="intro-duty">{{ officer.duty }}</p>
          <div class="intro-actions">
            <a
              v-if="officer.postUrl"
              v-magnetic
              :href="officer.postUrl"
              target="_blank"
              rel="noopener"
              class="btn"
              data-cursor="開啟 ↗"
            >
              <span class="roll"><span>看 IG 幹介</span></span>
              <AppIcon name="external" :size="16" />
            </a>
            <p v-else class="empty">幹介貼文還沒發</p>
          </div>

          <nav v-if="prev || next" class="pager" aria-label="同屆的上一位、下一位">
            <RouterLink v-if="prev" :to="`/council/${prev.id}`" class="pager-link" data-cursor="上一位">
              <span class="pager-dir"><AppIcon name="arrow-left" :size="14" />上一位</span>
              <span class="pager-name"><span class="pager-pos">{{ prev.position }}</span>{{ prev.name }}</span>
            </RouterLink>
            <span v-else></span>
            <RouterLink v-if="next" :to="`/council/${next.id}`" class="pager-link pager-link--next" data-cursor="下一位">
              <span class="pager-dir">下一位<AppIcon name="arrow-right" :size="14" /></span>
              <span class="pager-name"><span class="pager-pos">{{ next.position }}</span>{{ next.name }}</span>
            </RouterLink>
          </nav>
        </div>
      </section>

      <section v-else class="profile profile--empty">
        <h1 class="intro-name">{{ status === 'loading' ? '　' : '找不到' }}</h1>
        <p v-if="status !== 'loading'" class="profile-missing">網址可能打錯了，或資料已經刪除。</p>
      </section>
    </div>

    <div v-if="officer && sameTerm.length > 1" class="sheet">
      <section v-if="sameTerm.length > 1" v-reveal class="section">
        <div class="section-head">
          <h2 class="section-title">第 {{ officer.term }} 屆科學會</h2>
          <span class="head-note num">{{ sameTerm.length }} 位</span>
        </div>
        <ul class="team">
          <li v-for="o in sameTerm" :key="o.id">
            <RouterLink
              :to="`/council/${o.id}`"
              class="team-link"
              :aria-current="o.id === officer.id ? 'page' : undefined"
              data-cursor="認識"
            >
              <span class="team-photo">
                <img v-if="o.photo" :src="o.photo" alt="" loading="lazy" />
                <span v-else>{{ o.name.slice(-2) }}</span>
              </span>
              <span class="team-name">{{ o.name }}</span>
              <span class="team-pos">{{ o.position }}</span>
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

/* ---------- 人物頁：左文字、右照片（手機：照片在上） ---------- */
.profile-wrap {
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + var(--topnav-h) + 20px) var(--gutter) 0;
}
.profile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
.profile-count {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}

.profile {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'portrait' 'intro';
}
@media (min-width: 900px) {
  .profile {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-areas: 'intro portrait';
    align-items: end;
    column-gap: 56px;
    min-height: clamp(520px, 76vh, 820px);
  }
}

/* 照片：站在一條細線上（像舞台），背後一個淡淡的大號編號 */
.portrait {
  grid-area: portrait;
  position: relative;
  display: grid;
  place-items: end center;
  margin: 0;
  height: clamp(300px, 56vh, 520px);
  border-bottom: 2px solid var(--ink);
}
@media (min-width: 900px) {
  .portrait {
    height: 100%;
    min-height: clamp(480px, 70vh, 780px);
  }
}
.portrait-no {
  position: absolute;
  top: 4%;
  right: 0;
  font-family: var(--font-mono);
  font-size: clamp(7rem, 20vw, 15rem);
  font-weight: 700;
  line-height: 0.8;
  letter-spacing: -0.06em;
  color: transparent;
  -webkit-text-stroke: 1.5px var(--line-strong);
  user-select: none;
  animation: rise var(--dur-3) var(--ease-out) 0.05s backwards;
}
/* 去背照左右通常有很多透明邊：照片照高度放大，超出欄寬的透明邊裁掉，人才夠大 */
.portrait {
  overflow-x: clip;
}
.portrait-img {
  position: absolute;
  left: 50%;
  bottom: 0;
  translate: -50% 0;
  display: block;
  width: auto;
  max-width: none;
  height: 100%;
  object-fit: contain;
  object-position: 50% 100%;
  filter: url(#cutout-edge);
  animation: photo-in var(--dur-3) var(--ease-out) 0.1s backwards;
}
/* 後台上傳的方形照片（不是去背）：方方正正放在線上 */
.portrait-img--square {
  position: relative;
  left: auto;
  translate: none;
  align-self: center;
  width: min(340px, 78%);
  height: auto;
  aspect-ratio: 1;
  object-fit: cover;
  filter: none;
}
.portrait-initial {
  position: relative;
  align-self: center;
  font-size: clamp(7rem, 22vw, 14rem);
  font-weight: 900;
  line-height: 1;
  color: var(--surface-2);
}

/* 文字：職位（小標）→ 名字（最大）→ 職掌 → 幹介連結 → 上一位／下一位 */
.intro {
  grid-area: intro;
  display: grid;
  align-content: end;
  padding: 28px 0 8px;
}
@media (min-width: 900px) {
  .intro {
    padding: 0 0 4px;
  }
}
.intro-kicker {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.06em;
  color: var(--ink-3);
  animation: rise var(--dur-3) var(--ease-out) 0.12s backwards;
}
.intro-pos {
  margin-top: 18px;
  font-size: clamp(1.125rem, 2vw, 1.5rem);
  font-weight: 800;
  animation: rise var(--dur-3) var(--ease-out) 0.18s backwards;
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
  margin-top: 4px;
  font-size: clamp(3.5rem, 9vw, 7.5rem);
  font-weight: 900;
  line-height: 1.02;
  letter-spacing: 0.01em;
}
.intro-name > span {
  display: inline-block;
  animation: title-in var(--dur-3) var(--ease-out) 0.22s backwards;
}
.intro-duty {
  max-width: 28em;
  margin-top: 14px;
  color: var(--ink-2);
  animation: rise var(--dur-3) var(--ease-out) 0.3s backwards;
}
.intro-actions {
  margin-top: 28px;
  animation: rise var(--dur-3) var(--ease-out) 0.36s backwards;
}
.intro-actions .btn {
  justify-self: start;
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

@keyframes photo-in {
  from {
    opacity: 0;
    transform: translateY(32px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .profile-top,
  .portrait-no,
  .portrait-img,
  .intro-kicker,
  .intro-pos,
  .intro-name > span,
  .intro-duty,
  .intro-actions {
    animation: none;
  }
}
.is-loading .profile-wrap * {
  animation-play-state: paused;
}

/* ---------- 上一位／下一位 ---------- */
.pager {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 32px;
  border-top: 1px solid var(--line-strong);
}
.pager-link {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 14px 0;
}
.pager-link--next {
  text-align: right;
}
.pager-dir {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
.pager-name {
  font-size: 1.125rem;
  font-weight: 800;
}
.pager-pos {
  margin-right: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-3);
}
@media (hover: hover) {
  .pager-link:hover .pager-dir {
    color: var(--ink);
    transform: translateX(-6px);
  }
  .pager-link--next:hover .pager-dir {
    transform: translateX(6px);
  }
}

.head-note {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}

/* 同屆：小張去背照排成一列（手機可以左右滑），自己那位底下一條紫線（目前所在） */
.team {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 8px 4px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
@media (max-width: 899.98px) {
  .team {
    grid-auto-flow: column;
    grid-template-columns: none;
    grid-auto-columns: 88px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    margin-right: calc(var(--gutter) * -1);
    padding-right: var(--gutter);
    scrollbar-width: none;
  }
  .team::-webkit-scrollbar {
    display: none;
  }
  .team li {
    scroll-snap-align: start;
  }
}
.team-link {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding-bottom: 10px;
  border-bottom: 2px solid transparent;
  text-align: center;
  transition: border-color var(--dur-1);
}
.team-link[aria-current='page'] {
  border-bottom-color: var(--brand);
}
.team-photo {
  display: grid;
  place-items: end center;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--ink-3);
}
.team-photo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: 50% 100%;
  transition: transform var(--dur-2) var(--ease-out);
}
.team-name {
  font-weight: 800;
}
.team-pos {
  font-size: 0.75rem;
  color: var(--ink-3);
}
@media (hover: hover) {
  .team-link:hover .team-photo img {
    transform: translateY(-6px) scale(1.04);
  }
}
.team-link:not([aria-current='page']) .team-photo img {
  filter: grayscale(0.15);
}
</style>
