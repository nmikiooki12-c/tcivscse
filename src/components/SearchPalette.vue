<script setup>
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
</script>

<template>
  <Transition name="sp">
    <div v-if="searchOpen" class="sp-layer" @click.self="closeSearch()">
      <div class="sp" role="dialog" aria-modal="true" aria-label="搜尋">
        <div class="sp-field">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM16 16l4 4" /></svg>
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
        </div>
        <ul v-if="results.length" id="sp-list" class="sp-list" role="listbox">
          <li
            v-for="(r, i) in results"
            :id="`sp-${i}`"
            :key="r.kind + r.label + i"
            class="sp-item"
            role="option"
            :aria-selected="i === active"
            @mousemove="active = i"
            @click="go(r)"
          >
            <span class="sp-kind">{{ r.kind }}</span>
            <span class="sp-label">{{ r.label }}</span>
            <span v-if="r.hint" class="sp-hint num">{{ r.hint }}</span>
          </li>
        </ul>
        <p v-else class="sp-empty">找不到「{{ q }}」</p>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.sp-layer {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 12vh 20px 20px;
  background: rgb(0 0 0 / 0.32);
}
/* 電腦版有側邊欄：搜尋框置中在內容那一側，不壓到側邊欄 */
@media (min-width: 1100px) {
  :root:not(.m-app) .sp-layer {
    left: var(--side-w);
  }
}
.sp {
  width: min(560px, 100%);
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 20px;
  background: var(--surface);
  color: var(--ink);
  box-shadow: 0 24px 64px rgb(0 0 0 / 0.24);
}
.sp-field {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px;
  border-bottom: 1px solid var(--line);
  color: var(--ink-3);
}
.sp-field input {
  flex: 1;
  min-width: 0;
  height: 56px;
  border: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 1rem;
  outline: none;
}
.sp-field input::-webkit-search-cancel-button {
  display: none;
}
kbd {
  padding: 1px 6px;
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--ink-2);
  font-family: var(--font-sans);
  font-size: 0.75rem;
}
.sp-list {
  margin: 0;
  padding: 8px;
  list-style: none;
  overflow-y: auto;
}
.sp-item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  cursor: pointer;
}
.sp-item[aria-selected='true'] {
  background: var(--surface-2);
}
.sp-kind {
  flex: none;
  width: 3.5em;
  font-size: 0.75rem;
  color: var(--ink-3);
}
.sp-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.9375rem;
}
.sp-hint {
  flex: none;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.sp-empty {
  margin: 0;
  padding: 24px 16px;
  color: var(--ink-3);
  font-size: 0.9375rem;
}
.sp-enter-active {
  transition: opacity 0.18s var(--ease-out);
}
.sp-enter-active .sp {
  transition: transform 0.2s var(--ease-out), opacity 0.2s var(--ease-out);
}
.sp-leave-active {
  transition: opacity 0.12s ease;
}
.sp-enter-from,
.sp-leave-to {
  opacity: 0;
}
.sp-enter-from .sp {
  opacity: 0;
  transform: scale(0.97) translateY(-6px);
}
@media (prefers-reduced-motion: reduce) {
  .sp-enter-from .sp {
    transform: none;
  }
}
</style>
