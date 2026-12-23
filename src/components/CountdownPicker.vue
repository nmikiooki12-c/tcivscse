<script setup>
// 首頁倒數「調整」：選要倒數哪些事（最多 4 個，第一個最大），也可以自己加日子。
// 首頁和「我的帳號」共用。存的地方見 src/stores/prefs.js
import { computed, ref, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useEvents, useSettings } from '@/stores/content'
import { usePrefs } from '@/stores/prefs'
import {
  COUNTDOWN_MAX,
  CUSTOM_TITLE_MAX,
  DEFAULT_COUNTDOWNS,
  countdownChoices,
  customKey,
  resolveCountdowns
} from '@/utils/countdowns'
import { formatDate } from '@/utils/date'

const props = defineProps({ open: { type: Boolean, default: false } })
const emit = defineEmits(['close'])

const { events } = useEvents()
const { settings } = useSettings()
const { prefs, synced, savePrefs } = usePrefs()

const draft = ref([])
const busy = ref(false)
const error = ref('')
const query = ref('')
const customTitle = ref('')
const customDate = ref('')

watch(
  () => props.open,
  (o) => {
    if (!o) return
    draft.value = [...prefs.value.countdowns]
    error.value = ''
    query.value = ''
    customTitle.value = ''
    customDate.value = ''
  },
  { immediate: true }
)

const ctx = computed(() => ({ examDate: settings.value.examDate, events: events.value, now: new Date() }))
const chosen = computed(() => resolveCountdowns(draft.value, ctx.value))
const full = computed(() => draft.value.length >= COUNTDOWN_MAX)

const choiceGroups = computed(() => {
  const q = query.value.trim()
  const groups = new Map()
  for (const c of countdownChoices(ctx.value)) {
    if (draft.value.includes(c.key)) continue
    if (q && !c.title.includes(q)) continue
    if (!groups.has(c.group)) groups.set(c.group, [])
    groups.get(c.group).push(c)
  }
  const ORDER = ['常用', '考試', '放假', '活動', '其他']
  return [...groups]
    .sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))
    .map(([name, items]) => ({ name, items: items.slice(0, q ? 30 : 8) }))
})

function add(key) {
  if (full.value || draft.value.includes(key)) return
  draft.value = [...draft.value, key]
}
function remove(key) {
  draft.value = draft.value.filter((k) => k !== key)
}
function moveUp(i) {
  if (i <= 0) return
  const list = [...draft.value]
  ;[list[i - 1], list[i]] = [list[i], list[i - 1]]
  draft.value = list
}

const todayYmd = (() => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
})()
const canAddCustom = computed(() => customTitle.value.trim() && /^\d{4}-\d{2}-\d{2}$/.test(customDate.value) && !full.value)
function addCustom() {
  if (!canAddCustom.value) return
  const [y, m, d] = customDate.value.split('-').map(Number)
  add(customKey(new Date(y, m - 1, d), customTitle.value))
  customTitle.value = ''
  customDate.value = ''
}

async function save() {
  busy.value = true
  error.value = ''
  try {
    await savePrefs({ countdowns: draft.value })
    emit('close')
  } catch {
    error.value = '存不起來，請檢查網路再試一次。這台裝置上已經先換好了。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppSheet :open="open" kicker="首頁倒數" title="首頁要倒數什麼" :busy="busy" @close="emit('close')" @submit="save">
    <p class="sheet-hint">
      最多 {{ COUNTDOWN_MAX }} 個，第一個會用大字顯示。{{ synced ? '存在你的帳號，換裝置也一樣。' : '沒登入時只存在這台裝置。' }}
    </p>

    <!-- 已選的 -->
    <section class="block" aria-label="已選的倒數">
      <p class="block-title">已選 <span class="num">{{ chosen.length }} / {{ COUNTDOWN_MAX }}</span></p>
      <TransitionGroup v-if="chosen.length" tag="ol" name="row" class="rows">
        <li v-for="(c, i) in chosen" :key="c.key" class="row picked" :class="{ 'is-first': i === 0 }">
          <span class="row-no num">{{ String(i + 1).padStart(2, '0') }}</span>
          <span class="row-text">
            <span class="row-title">{{ c.title }}</span>
            <span class="row-sub num">
              {{ c.date ? formatDate(c.date) + '・' : '' }}<b v-if="c.tone" class="days" :class="`tone-${c.tone}`">{{ c.text }}</b><template v-else>{{ c.text }}</template>
            </span>
          </span>
          <button v-if="i > 0" type="button" class="row-btn" :aria-label="`把「${c.title}」往前移`" @click="moveUp(i)">
            <AppIcon name="arrow-up" :size="18" />
          </button>
          <button type="button" class="row-btn" :aria-label="`拿掉「${c.title}」`" @click="remove(c.key)">
            <AppIcon name="close" :size="18" />
          </button>
        </li>
      </TransitionGroup>
      <p v-else class="empty">還沒選。首頁會顯示統測倒數。</p>
    </section>

    <!-- 加入行事曆上的事 -->
    <section class="block" aria-label="從行事曆加入">
      <p class="block-title">從行事曆加入</p>
      <input v-model="query" @keydown.enter.prevent class="input search" type="search" placeholder="搜尋，例如 段考、寒假" aria-label="搜尋行事曆" />
      <p v-if="full" class="sheet-hint">已經選滿 {{ COUNTDOWN_MAX }} 個，先拿掉一個才能再加。</p>
      <div v-for="g in choiceGroups" :key="g.name" class="group">
        <p class="group-name">{{ g.name }}</p>
        <TransitionGroup tag="ul" name="row" class="rows">
          <li v-for="c in g.items" :key="c.key">
            <button type="button" class="row choice" :disabled="full" @click="add(c.key)">
              <span class="row-title">{{ c.title }}</span>
              <span v-if="c.date" class="row-date num">{{ formatDate(c.date) }}</span>
              <AppIcon name="plus" :size="18" class="row-add" />
            </button>
          </li>
        </TransitionGroup>
      </div>
      <p v-if="!choiceGroups.length && query" class="sheet-hint">行事曆上找不到「{{ query }}」，可以在下面自己加。</p>
    </section>

    <!-- 自己加 -->
    <section class="block" aria-label="自己加一個日子">
      <p class="block-title">自己加一個日子</p>
      <div class="custom-row">
        <input v-model="customTitle" @keydown.enter.prevent="addCustom" class="input" type="text" :maxlength="CUSTOM_TITLE_MAX" placeholder="名字，例如 檢定" aria-label="名字" />
        <input v-model="customDate" @keydown.enter.prevent="addCustom" class="input" type="date" :min="todayYmd" aria-label="日期" />
        <button type="button" class="btn btn--plain btn--sm" :disabled="!canAddCustom" @click="addCustom">加入</button>
      </div>
    </section>

    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <button type="button" class="linkish" :disabled="busy" @click="draft = [...DEFAULT_COUNTDOWNS]">只留統測</button>
      <span class="spacer"></span>
      <button type="button" class="btn btn--plain" :disabled="busy" @click="emit('close')">取消</button>
      <button :aria-busy="busy" type="submit" class="btn" :disabled="busy">{{ busy ? '儲存中…' : '儲存' }}</button>
    </template>
  </AppSheet>
</template>

<style scoped>
.sheet-hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.block {
  display: grid;
  gap: 10px;
}
/* 小標：跟頭像選單的分組標題一樣，等寬小字＋粗線 */
.block-title,
.group-name {
  margin: 0;
  padding-bottom: 8px;
  border-bottom: 2px solid var(--ink);
  font-variant-numeric: tabular-nums;
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: var(--ink-3);
}
.block-title {
  display: flex;
  justify-content: space-between;
}
.group {
  display: grid;
}
.group-name {
  margin-top: 6px;
  padding-bottom: 6px;
  border-bottom-width: 1px;
  border-bottom-color: var(--line-strong);
}
.rows {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
}
.rows > li {
  border-bottom: 1px solid var(--line);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 8px 0;
}
.row-no {
  flex: none;
  width: 1.8em;
  font-variant-numeric: tabular-nums;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.picked.is-first .row-no {
  color: var(--brand);
  font-weight: 700;
}
.row-text {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
}
.row-title {
  min-width: 0;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-sub,
.row-date {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.days {
  font-weight: 700;
  color: var(--tone, var(--ink));
}
.row-btn {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-3);
  transition: background var(--dur-1), color var(--dur-1);
}
.row-btn:hover {
  background: var(--surface-2);
  color: var(--ink);
}
/* 可以加的：整列是按鈕，滑過往右推一點、＋變黑 */
.choice {
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.choice .row-title {
  flex: 1;
  font-weight: 500;
  transition: transform var(--dur-2) var(--ease-out);
}
.row-date {
  flex: none;
}
.row-add {
  flex: none;
  color: var(--ink-3);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
@media (hover: hover) {
  .choice:hover:not(:disabled) .row-title {
    transform: translateX(6px);
  }
  .choice:hover:not(:disabled) .row-add {
    color: var(--ink);
    transform: rotate(90deg);
  }
}
.choice:active:not(:disabled) {
  opacity: 0.6;
}
.choice:disabled {
  opacity: 0.4;
  cursor: default;
}
.empty {
  margin: 0;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  font-size: 0.9375rem;
  color: var(--ink-3);
}
.custom-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px;
}
@media (max-width: 519.98px) {
  .custom-row {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
  .custom-row .input:first-child {
    grid-column: 1 / -1;
  }
}
.linkish {
  padding: 6px 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.875rem;
  color: var(--ink-3);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.linkish:hover:not(:disabled) {
  color: var(--ink);
}

/* 加進來、拿掉、往前移：浮上來淡入、往旁邊淡出、滑到新位置 */
.row-enter-active {
  transition: opacity var(--dur-2) var(--ease-out), transform var(--dur-2) var(--ease-out);
}
.row-leave-active {
  position: absolute;
  left: 0;
  right: 0;
  transition: opacity var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out);
}
.row-enter-from {
  opacity: 0;
  transform: translateY(10px);
}
.row-leave-to {
  opacity: 0;
  transform: translateX(16px);
}
.row-move {
  transition: transform var(--dur-2) var(--ease-out);
}
</style>
