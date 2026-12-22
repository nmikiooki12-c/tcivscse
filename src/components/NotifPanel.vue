<script setup>
// 鈴鐺打開的通知面板（手機從底部升起、電腦從右邊滑出來，跟其他面板一樣）。
// 點一則：標成已讀，打開看全文（同一個面板換成內文）；有連結的下面有按鈕過去。
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppSheet from '@/components/AppSheet.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useNotifications } from '@/stores/notifications'
import { KIND_LABEL } from '@/constants/notifications'
import { useAuth } from '@/stores/auth'

const emit = defineEmits(['close'])
const router = useRouter()
const { items, unreadCount, isUnread, markRead, markAll } = useNotifications()
const { isSignedIn } = useAuth()
function goLogin() {
  emit('close')
  router.push('/login')
}

// 正在看的那一則（null = 清單）
const current = ref(null)
const props = defineProps({ open: Boolean, side: Boolean })
watch(
  () => props.open,
  (o) => {
    if (!o) current.value = null
  }
)

const kicker = computed(() => (current.value ? KIND_LABEL[current.value.kind] ?? '通知' : '通知'))
const title = computed(() =>
  current.value ? current.value.title : !isSignedIn.value ? '登入才會收到通知' : unreadCount.value ? `${unreadCount.value} 則沒讀過` : '都讀過了'
)

// 2026-12-17 新版 UI：上面一排分類（全部／公告／一般／留言），清單照「今天、昨天、這週、更早」分段
const FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'announcement', label: '公告' },
  { id: 'notice', label: '一般' },
  { id: 'message', label: '留言' }
]
const filter = ref('all')
const kindGroup = (k) => (k === 'announcement' || k === 'message' ? k : 'notice')
const shown = computed(() => (filter.value === 'all' ? items.value : items.value.filter((n) => kindGroup(n.kind) === filter.value)))
function dayGroup(d) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const diff = Math.floor((start - d) / 86400000) + 1
  if (d >= start) return '今天'
  if (diff <= 1) return '昨天'
  if (diff <= 6) return '這週'
  return '更早'
}
const rows = computed(() => {
  let last = ''
  return shown.value.map((n) => {
    const g = dayGroup(n.at)
    const head = g !== last ? g : ''
    last = g
    return { n, head }
  })
})
const filterIndex = computed(() => FILTERS.findIndex((f) => f.id === filter.value))
const emptyText = computed(() => `還沒有${FILTERS[filterIndex.value].label === '全部' ? '' : FILTERS[filterIndex.value].label}通知`)
// 新公告併進來的通知只有開頭一段，全文在公告頁
const isAnnouncement = computed(() => current.value?.kind === 'announcement')

function when(d) {
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function ago(d) {
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 1) return '剛剛'
  if (m < 60) return `${m} 分鐘前`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} 小時前`
  const days = Math.round(h / 24)
  if (days < 7) return `${days} 天前`
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function openOne(n) {
  markRead(n)
  current.value = n
}

// 只走站內路徑（/ 開頭、不是 // 開頭），規則也擋；多一層保險
const safeLink = (l) => typeof l === 'string' && /^\/(?![/\\])/.test(l)
function go(n) {
  if (!safeLink(n.link)) return
  emit('close')
  router.push(n.link)
}
</script>

<template>
  <AppSheet :open="open" :side="side" :kicker="kicker" :title="title" :fixed="isSignedIn" @close="emit('close')">
    <article v-if="current" :key="current.id" class="notif-full">
      <p class="notif-meta">
        <span class="num">{{ when(current.at) }}</span>
        <span>{{ ago(current.at) }}</span>
      </p>
      <p v-if="current.body" class="notif-text">{{ current.body }}{{ isAnnouncement ? '…' : '' }}</p>
      <p v-else class="notif-text muted">這則通知沒有內文。</p>
    </article>

    <div v-else-if="items.length" class="notif-list">
    <div class="filters" role="tablist" aria-label="通知分類">
      <span class="filter-knob" aria-hidden="true" :style="{ transform: `translateX(${filterIndex * 100}%)` }"></span>
      <button
        v-for="f in FILTERS"
        :key="f.id"
        type="button"
        role="tab"
        :aria-selected="filter === f.id"
        @click="filter = f.id"
      >
        {{ f.label }}
      </button>
    </div>
    <ul v-if="rows.length" :key="filter" class="notifs">
      <li v-for="({ n, head }, i) in rows" :key="n.id" :style="{ '--d': `${Math.min(i, 8) * 40}ms` }">
        <p v-if="head" class="notif-day">{{ head }}</p>
        <button type="button" class="notif" :class="{ 'is-unread': isUnread(n) }" @click="openOne(n)">
          <span class="notif-meta">
            <span class="notif-kind">{{ KIND_LABEL[n.kind] ?? '通知' }}</span>
            <span class="notif-time num">{{ ago(n.at) }}</span>
          </span>
          <span class="notif-title">{{ n.title }}</span>
          <span v-if="n.body" class="notif-body">{{ n.body }}</span>
          <AppIcon name="chevron-right" :size="18" class="notif-go" />
        </button>
      </li>
    </ul>
    <div v-else class="notif-empty">
      <span class="empty-ico"><AppIcon name="bell" :size="26" /></span>
      <b>{{ emptyText }}</b>
    </div>
    </div>
    <p v-else-if="!isSignedIn" class="empty">用學校帳號登入後，科學會發的通知和新公告會出現在這裡。</p>
    <p v-else class="empty">最近沒有通知。科學會發的通知和新公告會出現在這裡。</p>

    <template v-if="current" #actions>
      <button type="button" class="btn btn--plain btn--sm" @click="current = null">
        <AppIcon name="chevron-left" :size="16" />全部通知
      </button>
      <span class="spacer"></span>
      <button v-if="safeLink(current.link)" type="button" class="btn btn--sm" @click="go(current)">
        {{ isAnnouncement ? '看公告全文' : '前往' }}
      </button>
    </template>
    <template v-else-if="!isSignedIn" #actions>
      <span class="spacer"></span>
      <button type="button" class="btn btn--sm" @click="goLogin">用學校帳號登入</button>
    </template>
    <template v-else-if="unreadCount" #actions>
      <span class="spacer"></span>
      <button type="button" class="btn btn--plain btn--sm" @click="markAll">全部標為已讀</button>
    </template>
  </AppSheet>
</template>

<style scoped>
.notifs {
  list-style: none;
  margin: 0;
  padding: 0;
}
.notif-list {
  display: grid;
  gap: 6px;
}
/* 分類：玻璃膠囊裡一顆白色小膠囊，換分類時帶一點回彈滑過去 */
.filters {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: 4px;
  border-radius: 20px;
  background: rgb(0 0 0 / 0.05);
}
:root[data-theme='dark'] .filters {
  background: rgb(255 255 255 / 0.06);
}
.filter-knob {
  position: absolute;
  top: 4px;
  left: 4px;
  width: calc((100% - 8px) / 4);
  height: calc(100% - 8px);
  border-radius: 16px;
  background: var(--knob);
  box-shadow: 0 2px 8px rgb(40 30 80 / 0.12);
  transition: transform 380ms var(--ease-glass);
}
.filters button {
  position: relative;
  height: 32px;
  border: 0;
  background: transparent;
  color: var(--ink-2);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
}
.filters button[aria-selected='true'] {
  color: var(--ink);
  font-weight: 700;
}
.notifs {
  list-style: none;
  margin: 0;
  padding: 0;
}
.notifs > li {
  animation: notif-in 420ms var(--ease-out) backwards;
  animation-delay: calc(120ms + var(--d, 0ms));
}
.notif-day {
  margin: 0;
  padding: 14px 8px 6px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink-3);
}
.notif {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'meta go' 'title go' 'body go';
  gap: 3px 12px;
  align-items: center;
  width: 100%;
  padding: 12px 14px 12px 22px;
  border: 0;
  border-radius: 18px;
  background: transparent;
  color: var(--ink-3);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.3s ease, transform 0.16s var(--ease-out);
}
/* 還沒讀的：淡紫底＋左邊一個紫色小圓點；讀了圓點縮掉、底色退掉 */
.notif.is-unread {
  background: rgb(var(--brand-rgb) / 0.07);
}
.notif::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 21px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brand);
  transform: scale(0);
  opacity: 0;
  transition: transform 260ms var(--ease-out), opacity 0.2s ease;
}
.notif.is-unread::before {
  transform: scale(1);
  opacity: 1;
}
.notif-meta {
  grid-area: meta;
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 0.75rem;
}
.notif-kind {
  font-weight: 700;
  color: var(--activity);
}
.notif-title {
  grid-area: title;
  font-weight: 500;
  line-height: 1.45;
  color: var(--ink);
}
.notif.is-unread .notif-title {
  font-weight: 700;
}
.notif-body {
  grid-area: body;
  font-size: 0.8125rem;
  color: var(--ink-2);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.notif-go {
  grid-area: go;
  color: var(--ink-3);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
@media (hover: hover) and (pointer: fine) {
  .notif:hover {
    background: rgb(var(--brand-rgb) / 0.1);
  }
  .notif:hover .notif-go {
    color: var(--ink);
    transform: translateX(3px);
  }
}
.notif:active {
  transform: scale(0.98);
}
.notif-empty {
  display: grid;
  justify-items: center;
  gap: 14px;
  padding: 56px 20px;
  color: var(--ink-2);
  text-align: center;
}
.empty-ico {
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: rgb(var(--brand-rgb) / 0.08);
  color: var(--brand);
}
.notif-empty b {
  color: var(--ink);
}
/* 一則的全文：沿用清單的小字（時間）和內文字級，不另外做框 */
.notif-full {
  padding: 4px 0 8px;
  animation: notif-in var(--dur-3) var(--ease-out) both;
}
.notif-full .notif-meta {
  margin: 0 0 14px;
  color: var(--ink-3);
}
.notif-text {
  margin: 0;
  color: var(--ink);
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
@keyframes notif-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .notif-full,
  .notifs > li {
    animation: none;
  }
  .filter-knob {
    transition: none;
  }
}
.empty {
  margin: 0;
  padding: 24px 0;
  color: var(--ink-3);
}
</style>
