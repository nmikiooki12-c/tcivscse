<script setup>
import { canForce } from '@/utils/mobileApp'
import { computed, defineAsyncComponent, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isFound } from '@/eggs'
import PageHero from '@/components/PageHero.vue'
import { useOfficers, useActivities } from '@/stores/content'
import { pastTerms, groupPhotos } from '@/constants/officers'
import { formatDate, schoolYear } from '@/utils/date'

// 只有觸發的時候才下載
const OfficerMerge = defineAsyncComponent(() => import('@/components/eggs/OfficerMerge.vue'))

const route = useRoute()
const router = useRouter()

// 科幹讀 Firestore（最新一屆），每一位都點得進去看個人頁（/council/:id）
const { officers: currentOfficers, term: currentTerm, status: officersStatus } = useOfficers()

// 活動紀錄 = 後台「活動紀錄」新增的（可以有好幾張照片，選一張當封面）＋ 行事曆裡科學會自己的活動（已結束），依學年度分組（新的在上面）。
// 學校行事曆同步來的（社團、運動會…）不算科學會的活動紀錄。
const { history: activityHistory, loading: activitiesLoading } = useActivities()
const pastGroups = computed(() => {
  const map = new Map()
  for (const e of activityHistory.value) {
    const y = schoolYear(e.start)
    if (!map.has(y)) map.set(y, [])
    map.get(y).push(e)
  }
  return [...map.entries()].map(([year, list]) => ({ year, list }))
})
const pastCount = computed(() => pastGroups.value.reduce((n, g) => n + g.list.length, 0))

// 歷屆科幹（取自 IG 幹介貼文）；本屆已經在第一個分頁，所以不重複列
const history = computed(() => pastTerms.filter((t) => t.term !== currentTerm.value))
const historyPeople = computed(() => history.value.reduce((n, t) => n + t.posts.reduce((m, p) => m + p.names.length, 0), 0))

// 最上面的分頁：本屆科幹／活動紀錄／歷屆科幹（想對科學會說的話是自己一頁 /message），記在網址（?tab=），重新整理或分享連結都會停在同一頁
const tabs = computed(() => [
  { key: 'officers', label: '本屆科幹', count: currentOfficers.value.length },
  { key: 'activities', label: '活動紀錄', count: pastCount.value },
  { key: 'history', label: '歷屆科幹', count: historyPeople.value }
])
const tab = computed(() => tabs.value.find((t) => t.key === route.query.tab)?.key ?? 'officers')
function setTab(key) {
  router.replace({ query: { ...route.query, tab: key === 'officers' ? undefined : key } })
}

// 團體照：三張可以切換，第一張預設。點小圖，或在照片上左右滑（手機手指滑、電腦拖曳或觸控板左右滑）
const shot = ref(0)
const n = groupPhotos.length
function go(step) {
  shot.value = (shot.value + step + n) % n
  noteSwipe()
}

let startX = 0
let startY = 0
let tracking = false
function onDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  tracking = true
  startX = e.clientX
  startY = e.clientY
}
function onUp(e) {
  if (!tracking) return
  tracking = false
  const dx = e.clientX - startX
  const dy = e.clientY - startY
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1)
}
let wheelLock = 0
function onWheel(e) {
  // 只管左右滑（觸控板），上下捲動照常捲頁面
  if (Math.abs(e.deltaX) < 24 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return
  e.preventDefault()
  const t = performance.now()
  if (t < wheelLock) return
  wheelLock = t + 450
  go(e.deltaX > 0 ? 1 : -1)
}

// 短時間內一直左右滑團體照（8 秒內換 6 次），就開出科幹合成遊戲
const swipes = []
// 預覽網址加 ?merge=win 直接看合出林居利的畫面（正式站沒有）
const previewWin = canForce() && route.query.merge === 'win'
const merging = ref(previewWin || (canForce() && route.query.merge === '1') || (route.query.play === 'merge' && isFound('merge'))) // ?merge=1 直接開遊戲（預覽）；找到過的人從「我的帳號」的彩蛋再玩
function noteSwipe() {
  const t = performance.now()
  swipes.push(t)
  while (swipes.length && t - swipes[0] > 8000) swipes.shift()
  if (swipes.length >= 6 && !merging.value) {
    swipes.length = 0
    merging.value = true
  }
}
</script>

<template>
  <main class="page">
    <PageHero title="科學會">
      <p v-if="currentOfficers.length" class="hero-lead">
        第 <strong class="num">{{ currentTerm }}</strong> 屆，<strong>{{ currentOfficers.length }} 位科幹</strong>。點名字可以看每個人的個人頁和幹介貼文。
      </p>
      <p v-else-if="officersStatus === 'loading'" class="hero-lead">讀取科幹資料中…</p>
      <p v-else class="hero-lead">科幹資料還沒建立</p>
      <RouterLink to="/message" class="btn btn--plain btn--sm msg-link">想對科學會說的話 →</RouterLink>
    </PageHero>

    <div class="sheet">
      <!-- 團體照：像雜誌的跨頁照片，左下角壓一行屆別，右下角三張小圖切換 -->
      <figure v-reveal class="group">
        <div
          class="group-frame"
          @pointerdown="onDown"
          @pointerup="onUp"
          @pointercancel="tracking = false"
          @wheel="onWheel"
          @dragstart.prevent
        >
          <Transition name="shot">
            <img
              :key="shot"
              :src="groupPhotos[shot].small"
              :srcset="`${groupPhotos[shot].small} 1000w, ${groupPhotos[shot].src} 2000w`"
              sizes="(min-width: 1296px) 1200px, 100vw"
              :alt="`第 ${currentTerm || 115} 屆資訊科學會團體照`"
              class="group-img"
              :fetchpriority="shot === 0 ? 'high' : 'auto'"
            />
          </Transition>
          <figcaption class="group-cap">
            <span class="group-term num">{{ currentTerm || '115' }}</span>
            <span class="group-label">
              <span class="mono">TCIVS / CSE STAFF</span>
              <strong>資訊科學會</strong>
            </span>
          </figcaption>
        </div>
        <div class="group-thumbs" role="group" aria-label="切換團體照">
          <button
            v-for="(g, i) in groupPhotos"
            :key="g.src"
            class="thumb"
            :aria-pressed="shot === i"
            :aria-label="`第 ${i + 1} 張團體照`"
            data-cursor="換一張"
            @click="shot !== i && go(i - shot)"
          >
            <img :src="g.small" alt="" loading="lazy" />
          </button>
        </div>
      </figure>

      <div class="segmented council-tabs" role="tablist" aria-label="科學會內容">
        <button
          v-for="t in tabs"
          :key="t.key"
          role="tab"
          :aria-selected="tab === t.key"
          :aria-controls="`panel-${t.key}`"
          @click="setTab(t.key)"
        >
          {{ t.label }}<span v-if="t.count" class="tab-count num">{{ t.count }}</span>
        </button>
      </div>

      <Transition name="swap" mode="out-in">
        <!-- 本屆科幹 -->
        <section v-if="tab === 'officers'" id="panel-officers" key="officers" class="section panel" role="tabpanel">
          <div class="section-head">
            <h2 class="section-title">科幹介紹</h2>
            <span v-if="currentTerm" class="head-note num">第 {{ currentTerm }} 屆・{{ currentOfficers.length }} 位</span>
          </div>
          <p v-if="officersStatus === 'loading'" class="empty">載入中…</p>
          <p v-else-if="!currentOfficers.length" class="empty">科幹資料還沒建立</p>
          <ul v-else class="officer-list">
            <li v-for="(o, i) in currentOfficers" :key="o.id" v-reveal="(i % 8) * 40">
              <RouterLink :to="`/council/${o.id}`" class="officer" data-cursor="認識">
                <img v-if="o.photo" :src="o.photo" alt="" class="avatar" loading="lazy" data-morph />
                <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(0, 1) }}</span>
                <span class="officer-text">
                  <span class="officer-pos">{{ o.position }}</span>
                  <b class="officer-name">{{ o.name }}</b>
                </span>
              </RouterLink>
            </li>
          </ul>
        </section>

        <!-- 活動紀錄 -->
        <section v-else-if="tab === 'activities'" id="panel-activities" key="activities" class="section panel" role="tabpanel">
          <div class="section-head">
            <h2 class="section-title">活動紀錄</h2>
            <span v-if="pastCount" class="head-note num">共 {{ pastCount }} 場</span>
          </div>
          <p v-if="activitiesLoading && !pastCount" class="empty">讀取中…</p>
          <p v-else-if="!pastCount" class="empty">還沒有活動紀錄。</p>

          <div v-for="g in pastGroups" :key="g.year" class="year">
            <h3 class="year-title num">
              <span class="year-num">{{ g.year }}</span>學年度<span class="year-count">{{ g.list.length }} 場</span>
            </h3>
            <ul class="entries">
              <li v-for="(a, i) in g.list" :key="a.id" v-reveal="(i % 6) * 50">
                <RouterLink :to="`/council/activities/${a.id}`" class="entry" data-cursor="看活動">
                  <span class="entry-meta num">
                    <span class="entry-type"><span class="dot dot--activity"></span>活動</span>
                    <span>{{ formatDate(a.start) }}</span>
                  </span>
                  <span class="entry-title">{{ a.title }}</span>
                  <span v-if="a.note" class="entry-sub record-note">{{ a.note }}</span>
                  <span class="entry-aside"><span class="entry-go" aria-hidden="true">→</span></span>
                </RouterLink>
                <RouterLink
                  v-if="a.photo"
                  :to="`/council/activities/${a.id}`"
                  class="record-media record-cover"
                  :aria-label="a.photos?.length ? `看「${a.title}」的 ${a.photos.length} 張照片` : `看「${a.title}」`"
                  data-cursor="看照片"
                  tabindex="-1"
                >
                  <img :src="a.photo" alt="" class="record-photo" loading="lazy" />
                  <span v-if="a.photos?.length" class="record-count num">{{ a.photos.length }} 張照片 →</span>
                </RouterLink>
              </li>
            </ul>
          </div>
        </section>

        <!-- 歷屆科幹：每屆一排幹介貼文封面，點了開 IG -->
        <section v-else-if="tab === 'history'" id="panel-history" key="history" class="section panel" role="tabpanel">
          <div class="section-head">
            <h2 class="section-title">歷屆科幹</h2>
            <span class="head-note num">{{ history.length }} 屆・{{ historyPeople }} 位</span>
          </div>
          <p class="history-lead">照片是各屆在科學會 IG 發的幹介，點了可以看原本的貼文。</p>
          <div v-for="t in history" :key="t.term" class="year">
            <h3 class="year-title num">
              第<span class="year-num">{{ t.term }}</span>屆<span class="year-count">{{ t.posts.reduce((n, p) => n + p.names.length, 0) }} 位</span>
            </h3>
            <ul class="past-grid">
              <li v-for="(p, i) in t.posts" :key="p.postUrl" v-reveal="(i % 4) * 60">
                <a :href="p.postUrl" target="_blank" rel="noopener" class="past" data-cursor="看幹介 ↗">
                  <span class="past-img"><img :src="p.image" :alt="`${p.position} ${p.names.join('、')}的幹介`" loading="lazy" /></span>
                  <span class="past-pos">{{ p.position }}</span>
                  <span class="past-names">{{ p.names.join('・') }}</span>
                </a>
              </li>
            </ul>
          </div>
        </section>

      </Transition>
    </div>
    <OfficerMerge v-if="merging" :officers="currentOfficers" :term="currentTerm" :loading="officersStatus === 'loading'" :preview-win="previewWin" @close="merging = false" />
  </main>
</template>

<style scoped>
.head-note {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}

/* ---------- 團體照 ---------- */
.group {
  margin: 8px 0 0;
}
.group-frame {
  position: relative;
  overflow: hidden;
  aspect-ratio: 3 / 2;
  background: var(--surface-2);
  touch-action: pan-y; /* 上下照常捲頁面，左右滑交給照片切換 */
  user-select: none;
  -webkit-user-select: none;
}
@media (min-width: 900px) {
  .group-frame {
    aspect-ratio: 21 / 9;
  }
}
.group-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 62%;
}
/* 底部壓暗一點，讓字壓得上去 */
.group-frame::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, color-mix(in srgb, var(--night) 62%, transparent), transparent 46%);
  pointer-events: none;
}
.group-cap {
  position: absolute;
  left: clamp(16px, 3vw, 32px);
  bottom: clamp(12px, 2.4vw, 26px);
  z-index: 1;
  display: flex;
  align-items: flex-end;
  gap: 14px;
  color: var(--on-brand);
}
.group-term {
  font-size: clamp(3.5rem, 10vw, 8.5rem);
  font-weight: 800;
  line-height: 0.8;
  letter-spacing: -0.06em;
}
.group-label {
  display: grid;
  gap: 2px;
  padding-bottom: 4px;
}
.group-label .mono {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  letter-spacing: 0.12em;
  color: var(--on-hero-2);
}
.group-label strong {
  font-size: clamp(1rem, 2vw, 1.375rem);
}
.group-thumbs {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 10px;
}
.thumb {
  width: 72px;
  aspect-ratio: 3 / 2;
  padding: 0;
  border: 0;
  background: none;
  opacity: 0.45;
  outline-offset: 3px;
  transition: opacity var(--dur-1), transform var(--dur-2) var(--ease-out);
}
.thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.thumb[aria-pressed='true'] {
  opacity: 1;
  box-shadow: 0 2px 0 var(--brand); /* 目前所在 = 紫色細線 */
}
@media (hover: hover) {
  .thumb:hover {
    opacity: 1;
    transform: translateY(-2px);
  }
}
/* 換照片：舊的淡出、新的從稍微放大淡入 */
.shot-enter-active,
.shot-leave-active {
  transition: opacity var(--dur-3) var(--ease-out), transform calc(var(--dur-3) * 1.6) var(--ease-out);
}
.shot-enter-from {
  opacity: 0;
  transform: scale(1.04);
}
.shot-leave-to {
  opacity: 0;
}

.msg-link {
  margin-top: 16px;
}

/* ---------- 新版 UI 設計稿（電腦版設計，手機照同一套縮小） ----------
 * 「想對科學會說的話」是頁名右邊的一顆玻璃膠囊；團體照圓角，
 * 左下角的屆別、右下角的三張小圖都放在一小片玻璃上，照片不用再壓暗。 */
.msg-link {
  min-height: 44px;
  margin: 0;
  padding: 0 18px;
  border: 1px solid var(--glass-border);
  border-radius: 22px;
  background: var(--glass-bg);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  backdrop-filter: blur(16px) saturate(180%);
  box-shadow: var(--glass-shadow);
  color: var(--ink);
}
.group {
  position: relative;
  margin-top: 8px;
}
.group-frame {
  border-radius: 28px;
}
.group-frame::after {
  display: none;
}
:is(.group-cap, .group-thumbs) {
  position: absolute;
  bottom: 24px;
  z-index: 1;
  border: 1px solid rgb(255 255 255 / 0.7);
  background: rgb(255 255 255 / 0.35);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  backdrop-filter: blur(16px) saturate(180%);
  box-shadow: var(--glass-shadow);
}
.group-cap {
  left: 24px;
  align-items: center;
  gap: 12px;
  padding: 12px 20px 12px 16px;
  border-radius: 24px;
  color: #1a1a1f;
}
.group-term {
  font-size: 3.375rem;
  font-weight: 700;
  letter-spacing: -0.03em;
}
.group-label .mono {
  color: #3a3940;
}
.group-thumbs {
  right: 24px;
  margin: 0;
  padding: 6px;
  gap: 6px;
  border-radius: 22px;
}
.thumb {
  width: 56px;
  height: 36px;
  border-radius: 14px;
  overflow: hidden;
  opacity: 0.7;
}
.thumb[aria-pressed='true'] {
  opacity: 1;
  box-shadow: inset 0 0 0 2px var(--brand), 0 0 0 2px var(--brand);
}

/* 手機：膠囊放在說明下面；照片上的兩片玻璃縮小、貼近角落 */
.msg-link {
  display: inline-flex;
  align-items: center;
  margin-top: 14px;
  font-weight: 700;
  transition: transform 160ms var(--ease-out);
}
.msg-link:active {
  transform: scale(0.97);
}
@media (max-width: 899.98px) {
  .group-frame {
    border-radius: 24px;
  }
  :is(.group-cap, .group-thumbs) {
    bottom: 12px;
  }
  .group-cap {
    left: 12px;
    gap: 8px;
    padding: 8px 14px 8px 12px;
    border-radius: 18px;
  }
  .group-term {
    font-size: 2rem;
  }
  .group-label .mono {
    font-size: 0.625rem;
  }
  .group-thumbs {
    right: 12px;
    padding: 4px;
    gap: 4px;
    border-radius: 16px;
  }
  .thumb {
    width: 40px;
    height: 28px;
    border-radius: 11px;
  }
}
@media (min-width: 900px) {
  .msg-link {
    position: absolute;
    right: var(--gutter);
    bottom: 8px;
    margin: 0;
  }
}
:root[data-theme='dark'] :is(.group-cap, .group-thumbs) {
  border-color: rgb(255 255 255 / 0.16);
  background: rgb(20 19 26 / 0.45);
  color: #f4f2fa;
}
:root[data-theme='dark'] .group-label .mono {
  color: #c9c6d4;
}

/* ---------- 分頁 ---------- */
.council-tabs {
  position: sticky;
  top: var(--topnav-h);
  z-index: 5;
  margin-top: 36px;
}
@media (max-width: 899.98px) and (hover: none) {
  .council-tabs {
    top: 0;
  }
}
.tab-count {
  margin-left: 6px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-3);
}
.panel {
  margin-top: 28px;
}

/* ---------- 本屆科幹（設計稿：頭像在左，職位小字＋名字，電腦四欄、手機兩欄） ---------- */
.officer-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}
@media (min-width: 900px) {
  .officer-list {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.officer {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 72px;
  padding: 12px;
  border-radius: 20px;
  color: var(--ink);
  text-decoration: none;
  transition: background-color 0.2s ease, transform 160ms var(--ease-out);
}
.officer:active {
  transform: scale(0.97);
}
.officer-text {
  display: grid;
  min-width: 0;
}
.officer-pos {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.officer-name {
  overflow: hidden;
  font-size: 1rem;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.avatar {
  display: block;
  flex: none;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--brand-soft, #efeafb); /* 去背照的底色 */
  border: 1.5px solid var(--ink);
  transition: transform 0.25s var(--ease-out);
}
.avatar--initial {
  display: grid;
  place-items: center;
  color: var(--brand);
  font-weight: 900;
}
@media (hover: hover) and (pointer: fine) {
  .officer:hover {
    background: var(--lens);
  }
  .officer:hover .avatar {
    transform: scale(1.06);
  }
}

/* ---------- 活動紀錄 ---------- */
.record-note {
  white-space: pre-line;
}
/* 封面／影片接在那一列下面，夠寬時跟標題對齊（左邊空出日期那一欄） */
.record-media {
  display: block;
  width: 100%;
  max-width: 720px;
  margin: -4px 0 22px;
}
.record-photo {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  background: var(--surface);
}
/* 有好幾張照片：封面可以點，左下角標「N 張照片 →」，點了開相簿 */
.record-cover {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  overflow: hidden;
}
.record-cover .record-photo {
  transition: transform var(--dur-3) var(--ease-out);
}
.record-count {
  position: absolute;
  left: 0;
  bottom: 0;
  padding: 6px 12px;
  background: var(--night);
  color: var(--band-fg);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
}
@media (hover: hover) {
  .record-cover:hover .record-photo {
    transform: scale(1.03);
  }
}
@container (min-width: 600px) {
  .record-media {
    width: calc(100% - 12em - 32px);
    margin-left: calc(12em + 32px);
  }
}

/* 學年度／屆別：大號數字開頭，像年鑑的分隔頁 */
.year {
  margin-top: 28px;
}
.year-title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line-strong);
  font-size: 0.9375rem;
  font-weight: 700;
}
.year-num {
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.04em;
}
.year-count {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-3);
}

/* ---------- 歷屆科幹 ---------- */
.history-lead {
  margin-top: 12px;
  color: var(--ink-2);
  font-size: 0.9375rem;
}
.past-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px 16px;
  margin: 18px 0 0;
  padding: 0;
  list-style: none;
}
@media (min-width: 640px) {
  .past-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (min-width: 900px) {
  .past-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 32px 24px;
  }
}
.past {
  display: grid;
  gap: 2px;
}
.past-img {
  display: block;
  overflow: hidden;
  aspect-ratio: 1;
  margin-bottom: 8px;
  background: var(--surface-2);
}
.past-img img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: grayscale(1) contrast(1.05);
  transition: filter var(--dur-2) var(--ease-out), transform var(--dur-3) var(--ease-out);
}
.past-pos {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}
.past-names {
  font-weight: 700;
  line-height: 1.4;
}
/* 舊照片平常是黑白（歷史感，也不會跟本屆搶），滑過或按住才顯示彩色 */
@media (hover: hover) {
  .past:hover .past-img img {
    filter: none;
    transform: scale(1.04);
  }
}
@media (hover: none) {
  .past-img img {
    filter: grayscale(0.6);
  }
}
@media (prefers-reduced-motion: reduce) {
  .shot-enter-active,
  .shot-leave-active {
    transition: opacity var(--dur-1) linear;
  }
  .shot-enter-from {
    transform: none;
  }
}
</style>
