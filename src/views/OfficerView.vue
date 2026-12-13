<script setup>
// 科幹個人頁（/council/:id）：版面照科學會 IG 幹介封面——大張去背照，名字用超大粗字壓在照片下半部，職位放在名字下面。
// 下面是幹介貼文連結、上一位／下一位，以及同屆的科幹（小張去背照排成一列）。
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
    <div class="stage-wrap">
      <div class="stage-top">
        <button class="hero-btn" data-cursor="返回" @click="back"><AppIcon name="chevron-left" :size="18" />科學會</button>
        <span v-if="sameTerm.length > 1" class="stage-count num">{{ pad(index + 1) }} / {{ pad(sameTerm.length) }}</span>
      </div>

      <section v-if="officer" :key="officer.id" class="stage" :aria-label="`${officer.position} ${officer.name}`">
        <p class="stage-mark" aria-hidden="true">CSE<span class="num">第 {{ officer.term }} 屆</span></p>

        <!-- 去背照直接站在頁面底色上，不墊色塊 -->
        <img v-if="officer.portrait" :src="officer.portrait" :alt="officer.name" class="stage-photo" />
        <img v-else-if="officer.photo" :src="officer.photo" :alt="officer.name" class="stage-photo stage-photo--square" />
        <span v-else class="stage-photo stage-initial" aria-hidden="true">{{ officer.name.slice(-2) }}</span>

        <div class="stage-title">
          <h1 class="stage-name" :data-name="officer.name"><span v-scramble>{{ officer.name }}</span></h1>
          <p class="stage-pos">{{ officer.position }}</p>
        </div>
      </section>

      <section v-else class="stage stage--empty">
        <h1 class="stage-name">{{ status === 'loading' ? '　' : '找不到' }}</h1>
        <p v-if="status !== 'loading'" class="stage-missing">網址可能打錯了，或資料已經刪除。</p>
      </section>
    </div>

    <div v-if="officer" class="sheet">
      <div class="actions">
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

        <nav v-if="prev || next" class="pager" aria-label="同屆的上一位、下一位">
          <RouterLink v-if="prev" :to="`/council/${prev.id}`" class="pager-link" data-cursor="上一位">
            <span class="pager-dir">← 上一位</span>
            <span class="pager-name"><span class="pager-pos">{{ prev.position }}</span>{{ prev.name }}</span>
          </RouterLink>
          <span v-else></span>
          <RouterLink v-if="next" :to="`/council/${next.id}`" class="pager-link pager-link--next" data-cursor="下一位">
            <span class="pager-dir">下一位 →</span>
            <span class="pager-name"><span class="pager-pos">{{ next.position }}</span>{{ next.name }}</span>
          </RouterLink>
        </nav>
      </div>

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
/* ---------- 封面：像 IG 幹介那樣，一張圖講完「這是誰、做什麼」 ---------- */
.stage-wrap {
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: calc(env(safe-area-inset-top) + var(--topnav-h) + 20px) var(--gutter) 0;
  border-bottom: 1px solid var(--line-strong);
}
.stage-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
.stage-count {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}

.stage {
  position: relative;
  display: grid;
  justify-items: center;
  /* 照片和名字疊在同一格：名字壓在照片下半部 */
  grid-template-areas: 'stack';
  align-items: end;
  min-height: clamp(420px, 72vh, 760px);
  overflow: hidden;
}
.stage > * {
  grid-area: stack;
}
.stage-mark {
  align-self: start;
  justify-self: start;
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-top: 12px;
  font-family: var(--font-mono);
  font-size: clamp(1.25rem, 2.4vw, 1.75rem);
  font-weight: 700;
  letter-spacing: 0.08em;
  animation: rise var(--dur-3) var(--ease-out) 0.08s backwards;
}
.stage-mark span {
  font-size: 0.75rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--ink-3);
}

.stage-photo {
  display: block;
  width: auto;
  max-width: 100%;
  height: clamp(380px, 68vh, 720px);
  object-fit: contain;
  object-position: 50% 100%;
  /* 去背照裁到的兩側和底部淡掉，邊緣才不會硬切 */
  -webkit-mask-image: linear-gradient(to right, transparent, var(--night) 8%, var(--night) 92%, transparent), linear-gradient(to top, transparent, var(--night) 12%);
  -webkit-mask-composite: source-in;
  mask-image: linear-gradient(to right, transparent, var(--night) 8%, var(--night) 92%, transparent), linear-gradient(to top, transparent, var(--night) 12%);
  mask-composite: intersect;
  animation: photo-in var(--dur-3) var(--ease-out) 0.1s backwards;
}
/* 手機：照片比螢幕寬一點（兩側淡出），不留一大塊空白 */
@media (max-width: 899.98px) {
  .stage {
    min-height: 0;
  }
  .stage-photo:not(.stage-photo--square):not(.stage-initial) {
    width: 132%;
    max-width: none;
    height: auto;
    margin-top: 36px;
  }
}
/* 後台上傳的方形照片（不是去背）：小一點，放在上半部 */
.stage-photo--square {
  align-self: start;
  width: min(360px, 72%);
  height: auto;
  aspect-ratio: 1;
  margin-top: 64px;
  object-fit: cover;
  -webkit-mask-image: linear-gradient(to top, transparent, var(--night) 30%);
  mask-image: linear-gradient(to top, transparent, var(--night) 30%);
}
.stage-initial {
  display: grid;
  place-items: center;
  align-self: start;
  margin-top: 40px;
  height: auto;
  font-size: clamp(9rem, 30vw, 18rem);
  font-weight: 900;
  line-height: 1;
  color: transparent;
  -webkit-text-stroke: 2px var(--line-strong);
  -webkit-mask-image: none;
  mask-image: none;
}

.stage-title {
  position: relative;
  display: grid;
  justify-items: center;
  padding-bottom: clamp(20px, 4vh, 40px);
  text-align: center;
}
/* 名字：超大粗字。外面一圈底色描邊，壓在照片上也看得清楚；後面錯開一層灰色的影子，像 IG 封面的立體字 */
.stage-name {
  position: relative;
  font-size: clamp(4.25rem, 17vw, 11rem);
  font-weight: 900;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--ink);
  -webkit-text-stroke: 0.09em var(--bg);
  paint-order: stroke fill;
  overflow: hidden;
  padding: 0.04em 0.06em 0.08em;
}
.stage-name > span {
  position: relative;
  display: inline-block;
  animation: title-in var(--dur-3) var(--ease-out) 0.2s backwards;
}
.stage-name::before {
  content: attr(data-name);
  position: absolute;
  inset: 0.04em 0.06em 0.08em;
  transform: translate(0.055em, 0.055em);
  color: var(--line-strong);
  -webkit-text-stroke: 0;
  animation: title-in var(--dur-3) var(--ease-out) 0.26s backwards;
}
.stage-pos {
  margin-top: 2px;
  padding: 0 0.5em;
  font-size: clamp(1.125rem, 2.2vw, 1.625rem);
  font-weight: 800;
  letter-spacing: 0.3em;
  text-indent: 0.3em; /* 字距加寬後補回右邊，看起來才置中 */
  color: var(--ink);
  -webkit-text-stroke: 0.22em var(--bg);
  paint-order: stroke fill;
  animation: rise var(--dur-3) var(--ease-out) 0.34s backwards;
}

.stage--empty {
  align-items: center;
  min-height: 40vh;
  text-align: center;
}
.stage--empty .stage-name::before {
  content: none;
}
.stage-missing {
  align-self: end;
  padding-bottom: 32px;
  color: var(--ink-2);
}

@keyframes photo-in {
  from {
    opacity: 0;
    transform: translateY(32px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .stage-top,
  .stage-mark,
  .stage-photo,
  .stage-name > span,
  .stage-name::before,
  .stage-pos {
    animation: none;
  }
}
.is-loading .stage-wrap * {
  animation-play-state: paused;
}

/* ---------- 下面：連結和換人 ---------- */
.actions {
  display: grid;
  gap: 28px;
}
@media (min-width: 900px) {
  .actions {
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 48px;
  }
}
.actions .btn {
  justify-self: start;
}
.pager {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  border-top: 1px solid var(--line-strong);
}
@media (min-width: 900px) {
  .pager {
    border-top: 0;
    border-left: 1px solid var(--line-strong);
    padding-left: 32px;
  }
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
