<script setup>
import { ref, computed, inject, reactive, watch } from 'vue'
import EditorDialog from './EditorDialog.vue'
import { useEvents, useSettings, schoolCalendarInfo } from '@/stores/content'
import { saveEvent, deleteEvent, saveSettings, errorMessage } from '@/stores/admin'
import { EVENT_TYPES, EVENT_TYPE_KEYS } from '@/constants/types'
import { eventCountdown, formatRange, daysUntil, formatFullDate } from '@/utils/date'
import { toDateInput, fromDateInput } from '@/utils/dateInput'

const notify = inject('notify')
const { events, status } = useEvents()
const { settings, status: settingsStatus } = useSettings()

// ---------- 網站設定：統測日期、IG ----------
const site = reactive({ examDate: '', igUrl: '' })
const siteBusy = ref(false)
const siteError = ref('')
// Firestore 資料到了（或被別人改了）就更新表單
watch(
  settings,
  (s) => {
    site.examDate = toDateInput(s.rawExamDate)
    site.igUrl = s.igUrl ?? ''
  },
  { immediate: true }
)
const examPreview = computed(() => {
  const d = fromDateInput(site.examDate)
  if (!d) {
    return settings.value.examFromSchool
      ? `沒有設定時，用學校行事曆的「統一入學測驗」：${formatFullDate(settings.value.examDate)}`
      : '沒有設定時，首頁會顯示「統測日期尚未設定」'
  }
  const n = daysUntil(d)
  return n > 0 ? `首頁會顯示「距離統測還有 ${n} 天」` : n === 0 ? '就是今天' : '這個日期已經過了'
})

async function submitSite() {
  if (site.igUrl.trim() && !/^https:\/\/.+/.test(site.igUrl.trim())) {
    siteError.value = 'IG 網址要用 https:// 開頭'
    return
  }
  siteBusy.value = true
  siteError.value = ''
  try {
    await saveSettings({ examDate: fromDateInput(site.examDate), igUrl: site.igUrl })
    notify('網站設定已儲存')
  } catch (err) {
    siteError.value = errorMessage(err)
  } finally {
    siteBusy.value = false
  }
}

// ---------- 行事曆 ----------
const upcoming = computed(() =>
  events.value.filter((e) => eventCountdown(e).state !== 'past').sort((a, b) => a.start - b.start)
)
const past = computed(() =>
  events.value.filter((e) => eventCountdown(e).state === 'past').sort((a, b) => b.start - a.start)
)
const showPast = ref(false)
const ownCount = computed(() => upcoming.value.filter((e) => e.source !== 'school').length)
const syncedAt = schoolCalendarInfo.fetchedAt
  ? schoolCalendarInfo.fetchedAt.toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short', hour12: false })
  : '還沒同步過'

const empty = () => ({ title: '', type: 'activity', start: toDateInput(new Date()), end: '', note: '' })
const form = reactive(empty())
const editingId = ref(null)
const supplementing = ref(false) // 正在補充學校行事曆的事項
const open = ref(false)
const busy = ref(false)
const error = ref('')

function startNew() {
  Object.assign(form, empty())
  editingId.value = null
  supplementing.value = false
  error.value = ''
  open.value = true
}
// 學校行事曆的事項不能改原本的資料，「補充」會另存一筆同一天同名的事項，網站上就改用這一筆
function startEdit(e) {
  Object.assign(form, {
    title: e.title,
    type: e.type,
    start: toDateInput(e.start),
    end: toDateInput(e.end),
    note: e.note ?? ''
  })
  editingId.value = e.source === 'school' ? null : e.id
  supplementing.value = e.source === 'school'
  error.value = ''
  open.value = true
}

async function submit() {
  const start = fromDateInput(form.start)
  const end = fromDateInput(form.end)
  if (!form.title.trim()) return (error.value = '請輸入名稱')
  if (!start) return (error.value = '請選擇日期')
  if (end && end < start) return (error.value = '結束日期不能早於開始日期')
  busy.value = true
  error.value = ''
  try {
    await saveEvent(editingId.value, { title: form.title, type: form.type, start, end, note: form.note })
    notify(editingId.value ? '行事曆已更新' : '已加入行事曆')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!confirm(`確定要刪除「${form.title}」嗎？刪除後無法復原。`)) return
  busy.value = true
  try {
    await deleteEvent(editingId.value, form.title)
    notify('已從行事曆刪除')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-label="行事曆管理">
    <!-- 網站設定 -->
    <form class="site-form" @submit.prevent="submitSite">
      <div class="section-head"><h2 class="section-title">首頁設定</h2></div>
      <div class="field-row">
        <label class="field">
          <span class="field-label">統測日期</span>
          <input v-model="site.examDate" type="date" class="input" :disabled="settingsStatus === 'loading'" />
          <span class="field-hint">{{ examPreview }}</span>
        </label>
        <label class="field">
          <span class="field-label">科學會 IG 網址</span>
          <input v-model="site.igUrl" type="url" class="input" placeholder="https://www.instagram.com/..." />
          <span class="field-hint">留空就不顯示 IG 連結</span>
        </label>
      </div>
      <p v-if="siteError" class="form-error" role="alert">{{ siteError }}</p>
      <div>
        <button :aria-busy="siteBusy" class="btn btn--ghost" :disabled="siteBusy">{{ siteBusy ? '儲存中…' : '儲存設定' }}</button>
      </div>
    </form>

    <div class="sync-note">
      <p>
        <strong>學校行事曆自動同步</strong>：每天從教務處的行事曆抓 {{ schoolCalendarInfo.count }} 件考試、活動、放假（最後同步 {{ syncedAt }}），不用自己輸入。
        科學會自己的活動再用「新增事項」加；學校的事項想加備註或改類型，按「補充」。
      </p>
    </div>

    <div class="admin-bar">
      <p>接下來有 {{ upcoming.length }} 件事<template v-if="ownCount">，其中 {{ ownCount }} 件是後台新增的</template></p>
      <button class="btn" @click="startNew">＋ 新增事項</button>
    </div>

    <p v-if="status === 'loading'" class="empty">載入中…</p>
    <template v-else>
      <p v-if="!upcoming.length" class="empty">接下來沒有排定的事項。</p>
      <ul v-else class="admin-list">
        <li v-for="e in upcoming" :key="e.id" class="admin-item">
          <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`" aria-hidden="true"></span>
          <div class="admin-main">
            <p class="admin-title">{{ e.title }}</p>
            <p class="admin-meta num">
              <span>{{ EVENT_TYPES[e.type].label }}</span>
              <span>{{ formatRange(e.start, e.end) }}</span>
              <span>{{ eventCountdown(e).text }}</span>
              <span v-if="e.note">{{ e.note }}</span>
              <span v-if="e.source === 'school'" class="tag">學校行事曆</span>
            </p>
          </div>
          <button class="btn btn--ghost btn--sm" @click="startEdit(e)">{{ e.source === 'school' ? '補充' : '編輯' }}</button>
        </li>
      </ul>

      <button v-if="past.length" class="past-toggle" :aria-expanded="showPast" @click="showPast = !showPast">
        {{ showPast ? '收起' : '顯示' }}已經過去的 {{ past.length }} 件事
      </button>
      <ul v-if="showPast" class="admin-list past">
        <li v-for="e in past" :key="e.id" class="admin-item">
          <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`" aria-hidden="true"></span>
          <div class="admin-main">
            <p class="admin-title">{{ e.title }}</p>
            <p class="admin-meta num">
              <span>{{ EVENT_TYPES[e.type].label }}</span><span>{{ formatRange(e.start, e.end) }}</span>
              <span v-if="e.source === 'school'" class="tag">學校行事曆</span>
            </p>
          </div>
          <button class="btn btn--ghost btn--sm" @click="startEdit(e)">{{ e.source === 'school' ? '補充' : '編輯' }}</button>
        </li>
      </ul>
    </template>

    <EditorDialog :open="open" :title="editingId ? '編輯事項' : supplementing ? '補充學校行事曆' : '新增事項'" :busy="busy" @close="open = false" @submit="submit">
      <label class="field">
        <span class="field-label">名稱</span>
        <input v-model="form.title" class="input" maxlength="100" required />
      </label>

      <fieldset class="field plain">
        <legend class="field-label">類型（決定在行事曆上的顏色）</legend>
        <div class="radio-row">
          <label v-for="t in EVENT_TYPE_KEYS" :key="t" class="check">
            <input v-model="form.type" type="radio" :value="t" />
            <span class="dot" :class="`dot--${EVENT_TYPES[t].tone}`"></span>{{ EVENT_TYPES[t].label }}
          </label>
        </div>
      </fieldset>

      <div class="field-row">
        <label class="field">
          <span class="field-label">日期</span>
          <input v-model="form.start" type="date" class="input" required />
        </label>
        <label class="field">
          <span class="field-label">結束日期（選填）</span>
          <input v-model="form.end" type="date" class="input" :min="form.start" />
          <span class="field-hint">只有一天就留空</span>
        </label>
      </div>

      <label class="field">
        <span class="field-label">備註（選填）</span>
        <textarea v-model="form.note" class="input" rows="4" maxlength="500" :placeholder="form.type === 'exam' ? '1/18 高二\n08:00-08:50 英語文\n10:20-11:40 數學' : '例如：地點、範圍'"></textarea>
        <span v-if="form.type === 'exam'" class="field-hint">寫考程的話一行一科：時間＋考科，日期和年級自己一行（1/18 高二）；課輔不上就寫一行「課輔停課」。那天首頁的「今天」會把那幾節換成考科</span>
      </label>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <template #actions>
        <button v-if="editingId" type="button" class="btn btn--plain" :disabled="busy" @click="remove">刪除</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="open = false">取消</button>
        <button :aria-busy="busy" type="submit" class="btn" :disabled="busy">{{ busy ? '儲存中…' : '儲存' }}</button>
      </template>
    </EditorDialog>
  </section>
</template>

<style scoped>
.sync-note {
  margin-top: 24px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.7;
}
.sync-note strong {
  color: var(--ink);
}
.tag {
  padding: 0 6px;
  border: 1px solid var(--line-strong);
  border-radius: 4px;
  font-size: 12px;
}
.site-form {
  display: grid;
  gap: 16px;
  margin-top: 32px;
  padding-bottom: 32px;
}
.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
.past-toggle {
  margin-top: 16px;
  padding: 6px 0;
  border: 0;
  background: none;
  color: var(--brand);
  font-weight: 600;
}
.past {
  opacity: 0.7;
}
</style>
