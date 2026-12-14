<script setup>
// 首頁倒數「調整」：選要倒數哪些事（最多 4 個，第一個最大），也可以自己加日子。
// 首頁和「我的帳號」共用。存的地方見 src/stores/prefs.js
import { computed, ref, watch } from 'vue'
import EditorDialog from '@/components/admin/EditorDialog.vue'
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
import AppIcon from '@/components/AppIcon.vue'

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
  <EditorDialog :open="open" title="首頁要倒數什麼" :busy="busy" @close="emit('close')" @submit="save">
    <p class="field-hint">
      最多 {{ COUNTDOWN_MAX }} 個，第一個會用大字顯示。{{ synced ? '存在你的帳號，換裝置也一樣。' : '沒登入時只存在這台裝置。' }}
    </p>

    <!-- 已選的 -->
    <ol v-if="chosen.length" class="picked">
      <li v-for="(c, i) in chosen" :key="c.key" class="picked-row">
        <span class="picked-no num">{{ i + 1 }}</span>
        <span class="picked-text">
          <span class="picked-title"><span v-if="c.tone" class="dot" :class="`dot--${c.tone}`"></span>{{ c.title }}</span>
          <span class="picked-sub num">{{ c.date ? formatDate(c.date) + '・' : '' }}{{ c.text }}</span>
        </span>
        <button v-if="i > 0" type="button" class="icon-btn" :aria-label="`把「${c.title}」往前移`" @click="moveUp(i)"><AppIcon name="arrow-up" :size="16" /></button>
        <button type="button" class="icon-btn" :aria-label="`拿掉「${c.title}」`" @click="remove(c.key)"><AppIcon name="close" :size="16" /></button>
      </li>
    </ol>
    <p v-else class="picked-empty">還沒選。首頁會顯示統測倒數。</p>

    <!-- 加入行事曆上的事 -->
    <div class="field">
      <label class="field-label" for="cd-search">從行事曆加入</label>
      <input id="cd-search" v-model="query" @keydown.enter.prevent class="input" type="search" placeholder="搜尋，例如 段考、寒假" />
    </div>
    <p v-if="full" class="field-hint">已經選滿 {{ COUNTDOWN_MAX }} 個，先拿掉一個才能再加。</p>
    <div v-for="g in choiceGroups" :key="g.name" class="choice-group">
      <p class="choice-name">{{ g.name }}</p>
      <div class="choice-list">
        <button
          v-for="c in g.items"
          :key="c.key"
          type="button"
          class="chip choice"
          :disabled="full"
          @click="add(c.key)"
        >
          <span v-if="c.tone" class="dot" :class="`dot--${c.tone}`"></span>{{ c.title }}
          <span v-if="c.date" class="choice-date num">{{ formatDate(c.date) }}</span>
        </button>
      </div>
    </div>
    <p v-if="!choiceGroups.length && query" class="field-hint">行事曆上找不到「{{ query }}」，可以在下面自己加。</p>

    <!-- 自己加 -->
    <div class="field">
      <span class="field-label">自己加一個日子</span>
      <div class="custom-row">
        <input v-model="customTitle" @keydown.enter.prevent="addCustom" class="input" type="text" :maxlength="CUSTOM_TITLE_MAX" placeholder="名字，例如 檢定" aria-label="名字" />
        <input v-model="customDate" @keydown.enter.prevent="addCustom" class="input" type="date" :min="todayYmd" aria-label="日期" />
        <button type="button" class="btn btn--plain btn--sm" :disabled="!canAddCustom" @click="addCustom">加入</button>
      </div>
    </div>

    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <button type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="draft = [...DEFAULT_COUNTDOWNS]">只留統測</button>
      <span class="spacer"></span>
      <button type="button" class="btn btn--plain" :disabled="busy" @click="emit('close')">取消</button>
      <button type="submit" class="btn" :disabled="busy">{{ busy ? '儲存中…' : '儲存' }}</button>
    </template>
  </EditorDialog>
</template>

<style scoped>
.picked {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line);
}
.picked-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.picked-no {
  width: 1.5em;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.picked-row:first-child .picked-no {
  color: var(--brand);
  font-weight: 700;
}
.picked-text {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
}
.picked-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picked-sub {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.picked-empty {
  color: var(--ink-3);
  font-size: 0.9375rem;
}
.icon-btn {
  flex: none;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-ctl);
  background: var(--surface-2);
  color: var(--ink-2);
}
.icon-btn:hover {
  color: var(--ink);
}
.choice-group {
  display: grid;
  gap: 6px;
}
.choice-name {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink-3);
}
.choice-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.choice {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  font-size: 0.875rem;
  padding: 5px 12px;
  text-align: left;
}
.choice:disabled {
  opacity: 0.4;
}
.choice-date {
  font-size: 0.75rem;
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
</style>
