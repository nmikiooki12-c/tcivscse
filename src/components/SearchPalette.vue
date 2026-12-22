<script setup>
import AppIcon from '@/components/AppIcon.vue'
// 全站搜尋：找頁面、公告和行事曆上的活動。打字就篩，↑↓ 選，Enter 打開，Esc 關。
// 只在電腦版（有鍵盤）用：側邊欄的「搜尋」、上方導覽列的放大鏡、鍵盤 / 或 ⌘K／Ctrl+K。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { searchOpen, closeSearch, openSearch } from '@/composables/useSearch'
import { useAnnouncements, useEvents } from '@/stores/content'
import { formatDate } from '@/utils/date'
import { isMobileApp } from '@/utils/mobileApp'

const router = useRouter()
const { announcements } = useAnnouncements()
const { events } = useEvents()
const q = ref('')
const active = ref(0)
const input = ref(null)

const PAGES = [
  { label: '首頁', to: '/', hint: '統測倒數、今天、這週' },
  { label: '行事曆', to: '/calendar', hint: '考試、活動、放假' },
  { label: '公告', to: '/news', hint: '' },
  { label: '科學會', to: '/council', hint: '科幹、活動紀錄' },
  { label: '共學社群', to: '/sig', hint: '程式、讀書' },
  { label: '競賽成績', to: '/awards', hint: '工科賽、技能競賽、科展' },
  { label: '疊大樓', to: '/play', hint: '小遊戲，每天一棟' },
  { label: '資訊科農場', to: '/play/farm', hint: '小遊戲，在機房種田' },
  { label: '水溝釣魚', to: '/play/fish', hint: '小遊戲，通常釣不到魚' },
  { label: '科費收支', to: '/fees', hint: '收了多少、花在哪' },
  { label: '關於資訊科', to: '/more', hint: '科系簡介、新生、老師、連結' },
  { label: '想對科學會說的話', to: '/message', hint: '建議、想辦的事' },
  { label: '我的帳號', to: '/login', hint: '頭像、班級、設定、語言' },
  { label: '版本日誌', to: '/changelog', hint: '網站更新了什麼' },
  { label: '使用條款', to: '/terms', hint: '' }
]
const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

const results = computed(() => {
  const k = q.value.trim().toLowerCase()
  const has = (s) => (s || '').toLowerCase().includes(k)
  const pages = PAGES.filter((p) => !k || has(p.label) || has(p.hint)).map((p) => ({ kind: '頁面', ...p }))
  if (!k) return pages
  const news = announcements.value
    .filter((a) => has(a.title))
    .slice(0, 5)
    .map((a) => ({ kind: '公告', label: a.title, to: `/news/${a.id}`, hint: a.createdAt ? formatDate(a.createdAt) : '' }))
  const now = Date.now() - 864e5 * 60
  const evs = events.value
    .filter((e) => has(e.title) && new Date(e.start).getTime() > now)
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .slice(0, 5)
    .map((e) => ({ kind: '行事曆', label: e.title, to: { path: '/calendar', query: { d: ymd(new Date(e.start)) } }, hint: formatDate(e.start) }))
  return [...pages, ...news, ...evs]
})
watch(q, () => (active.value = 0))

function go(r) {
  if (!r) return
  closeSearch()
  router.push(r.to)
}
function onKey(e) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    active.value = Math.min(active.value + 1, results.value.length - 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    active.value = Math.max(active.value - 1, 0)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    go(results.value[active.value])
  } else if (e.key === 'Escape') closeSearch()
}
watch(active, () => nextTick(() => document.querySelector('.sp-item[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })))

// 鍵盤：/ 或 ⌘K／Ctrl+K 打開（正在輸入文字時不攔 /）
function onGlobalKey(e) {
  if (isMobileApp.value) return
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)) {
    e.preventDefault()
    searchOpen.value ? closeSearch() : openSearch()
  }
}
onMounted(() => window.addEventListener('keydown', onGlobalKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKey))
watch(searchOpen, (v) => {
  if (v) {
    q.value = ''
    active.value = 0
    nextTick(() => input.value?.focus())
  }
})
// 新版 UI：每一筆前面一個小方塊 icon，看得出是頁面、公告還是行事曆
const KIND_ICON = { 頁面: 'grid', 公告: 'megaphone', 行事曆: 'calendar' }
</script>

<template>
  <Transition name="sp">
    <div v-if="searchOpen" class="sp-layer" @click.self="closeSearch()">
      <div class="sp" role="dialog" aria-modal="true" aria-label="搜尋">
        <div class="sp-field">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 11a7 7 0 1 1-14 0a7 7 0 1 1 14 0M20 20l-4-4" /></svg>
          <input
            ref="input"
            v-model="q"
            type="search"
            placeholder="搜尋頁面、公告、活動"
            aria-label="搜尋頁面、公告、活動"
            role="combobox"
            aria-controls="sp-list"
            aria-expanded="true"
            :aria-activedescendant="results.length ? `sp-${active}` : undefined"
            @keydown="onKey"
          />
          <kbd>Esc</kbd>
          <button type="button" class="sp-cancel" @click="closeSearch()">取消</button>
        </div>
        <ul v-if="results.length" id="sp-list" class="sp-list" role="listbox">
          <li
            v-for="(r, i) in results"
            :id="`sp-${i}`"
            :key="r.kind + r.label + i"
            class="sp-item"
            role="option"
            :aria-selected="i === active"
            :style="{ '--d': `${Math.min(i, 8) * 40}ms` }"
            @mousemove="active = i"
            @click="go(r)"
          >
            <span class="sp-ico"><AppIcon :name="KIND_ICON[r.kind] || 'grid'" :size="18" /></span>
            <span class="sp-text">
              <span class="sp-label">{{ r.label }}</span>
              <span class="sp-sub">{{ r.kind }}<template v-if="r.hint">・<span class="num">{{ r.hint }}</span></template></span>
            </span>
          </li>
        </ul>
        <p v-else class="sp-empty">找不到「{{ q }}」</p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
/* 2026-12-17 新版 UI：一片玻璃從上面輕輕落下（模糊 → 清楚），搜尋框是白色、一圈淡紫邊 */
.sp-layer {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: max(10vh, 80px) 16px 20px;
  background: var(--scrim);
}
@media (min-width: 1100px) {
  :root:not(.m-app) .sp-layer {
    left: var(--side-w);
  }
}
.sp {
  width: min(600px, 100%);
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 10px;
  border: 1px solid var(--glass-border);
  border-radius: 30px;
  background: var(--glass-bg-strong);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  box-shadow: var(--glass-shadow);
  color: var(--ink);
  transform-origin: 50% 0%;
}
.sp-field {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 56px;
  padding: 0 16px;
  border-radius: 22px;
  background: rgb(255 255 255 / 0.85);
  box-shadow: inset 0 0 0 1.5px rgb(var(--brand-rgb) / 0.35);
  color: var(--ink-2);
}
:root[data-theme='dark'] .sp-field {
  background: rgb(255 255 255 / 0.08);
}
.sp-field input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 1.125rem;
  font-weight: 500;
  outline: none;
}
.sp-field input::-webkit-search-cancel-button {
  display: none;
}
kbd {
  padding: 1px 6px;
  border-radius: 4px;
  background: rgb(0 0 0 / 0.06);
  color: var(--ink-2);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
}
.sp-list {
  margin: 0;
  padding: 10px 0 0;
  list-style: none;
  overflow-y: auto;
}
.sp-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 12px;
  border-radius: 16px;
  cursor: pointer;
  animation: sp-row 380ms var(--ease-out) backwards;
  animation-delay: calc(80ms + var(--d, 0ms));
  transition: background-color 0.16s ease;
}
.sp-item[aria-selected='true'] {
  background: rgb(var(--brand-rgb) / 0.1);
}
.sp-ico {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: rgb(0 0 0 / 0.05);
  color: var(--ink-2);
  transition: background-color 0.16s ease, color 0.16s ease;
}
:root[data-theme='dark'] .sp-ico {
  background: rgb(255 255 255 / 0.08);
}
.sp-item[aria-selected='true'] .sp-ico {
  background: var(--brand);
  color: #fff;
}
.sp-ico :deep(.app-icon path) {
  animation: none !important;
  stroke-dashoffset: 0 !important;
}
.sp-text {
  display: grid;
  flex: 1;
  min-width: 0;
}
.sp-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.9375rem;
  font-weight: 700;
}
.sp-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.sp-empty {
  margin: 0;
  padding: 24px 16px 16px;
  color: var(--ink-3);
  font-size: 0.9375rem;
}
@keyframes sp-row {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}
.sp-enter-active {
  transition: opacity 0.3s ease;
}
.sp-enter-active .sp {
  transition: transform 460ms var(--ease-drawer), opacity 220ms ease, filter 460ms var(--ease-drawer);
}
.sp-leave-active {
  transition: opacity 0.2s ease;
}
.sp-leave-active .sp {
  transition: transform 260ms var(--ease-drawer), opacity 160ms ease;
}
.sp-enter-from,
.sp-leave-to {
  opacity: 0;
}
.sp-enter-from .sp,
.sp-leave-to .sp {
  opacity: 0;
  transform: translateY(-12px) scale(0.97);
  filter: blur(6px);
}
@media (prefers-reduced-motion: reduce) {
  .sp-enter-from .sp,
  .sp-leave-to .sp {
    transform: none;
    filter: none;
  }
  .sp-item {
    animation: none;
  }
}

/* 手機（設計稿：搜尋手機版）：整片玻璃貼在畫面上方，右邊一顆「取消」，不顯示 Esc */
.sp-cancel {
  display: none;
}
.m-app .sp-layer {
  padding: calc(env(safe-area-inset-top, 0px) + 8px) 8px 20px;
}
.m-app .sp {
  width: 100%;
  max-height: calc(100dvh - 120px);
}
.m-app kbd {
  display: none;
}
.m-app .sp-field {
  padding-right: 6px;
}
.m-app .sp-cancel {
  display: inline-flex;
  align-items: center;
  flex: none;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  background: none;
  color: var(--brand);
  font: inherit;
  font-size: 1rem;
  font-weight: 700;
  transition: transform 160ms var(--ease-out);
}
.m-app .sp-cancel:active {
  transform: scale(0.97);
}
</style>
