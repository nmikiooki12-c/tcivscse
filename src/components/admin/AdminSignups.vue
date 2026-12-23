<script setup>
// 後台「活動報名」：開報名、看名單、匯出、刪除。能改「活動紀錄」的科幹就能用（規則 can('activities')）。
import { inject, onMounted, reactive, ref } from 'vue'
import EditorDialog from './EditorDialog.vue'
import { errorMessage, logAction } from '@/stores/admin'
import { AUDIENCES, deleteSignup, isDemo, listPeople, listSignups, removePerson, saveSignup } from '@/stores/signups'
import { downloadCsv, formatDateTime, toCsv, todayStamp } from '@/utils/csv'

const notify = inject('notify')
const items = ref([])
const loading = ref(true)
const loadError = ref('')
async function load() {
  loadError.value = ''
  try {
    items.value = await listSignups()
  } catch (err) {
    loadError.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const isClosed = (s) => s.closeAt <= new Date()
const seatText = (s) => (s.limit ? `${s.count} / ${s.limit} 人` : `${s.count} 人，不限人數`)

// ---------- 編輯 ----------
const empty = () => ({ title: '', place: '', note: '', start: '', closeAt: '', limit: 40, audience: 'cse' })
const form = reactive(empty())
const editing = ref(null)
const open = ref(false)
const busy = ref(false)
const error = ref('')
const toInput = (d) => formatDateTime(d).replace(' ', 'T')
function edit(s) {
  Object.assign(form, empty(), s ? { ...s, start: toInput(s.start), closeAt: toInput(s.closeAt) } : {})
  editing.value = s
  error.value = ''
  open.value = true
}
async function submit() {
  const start = new Date(form.start)
  const closeAt = new Date(form.closeAt)
  const limit = Number(form.limit || 0)
  if (!form.title.trim()) return (error.value = '請輸入活動名稱')
  if (Number.isNaN(+start) || Number.isNaN(+closeAt)) return (error.value = '請選擇活動時間和截止時間')
  if (closeAt > start) return (error.value = '截止時間要在活動開始之前')
  if (!Number.isInteger(limit) || limit < 0 || limit > 500) return (error.value = '人數上限要是 0 到 500，0 是不限')
  if (editing.value && limit && limit < editing.value.count) return (error.value = `已經有 ${editing.value.count} 人報名，上限不能比這個少`)
  if (isDemo.value) return (error.value = '預覽只能看樣子，不會存起來')
  busy.value = true
  error.value = ''
  try {
    await saveSignup(editing.value?.id, { ...form, start, closeAt, limit })
    logAction('signup.save', form.title)
    notify(editing.value ? '改好了' : '開放報名了')
    open.value = false
    await load()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
async function remove() {
  const s = editing.value
  if (!confirm(`要刪掉「${s.title}」嗎？${s.count} 個人的報名也會一起刪掉，不能復原。要留名單的話先匯出。`)) return
  busy.value = true
  try {
    await deleteSignup(s.id)
    logAction('signup.delete', s.title, `${s.count} 人報名`)
    notify('刪掉了')
    open.value = false
    await load()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

// ---------- 名單 ----------
const shown = ref('')
const people = ref([])
const peopleLoading = ref(false)
async function togglePeople(s) {
  if (shown.value === s.id) return (shown.value = '')
  shown.value = s.id
  people.value = []
  peopleLoading.value = true
  try {
    const got = await listPeople(s.id)
    if (shown.value === s.id) people.value = got
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    peopleLoading.value = false
  }
}
async function kick(s, p) {
  if (!confirm(`把 ${p.name} 從「${s.title}」的名單拿掉？`)) return
  try {
    if (!isDemo.value) await removePerson(s.id, p.uid)
    logAction('signup.remove', s.title, p.email)
    people.value = people.value.filter((x) => x.uid !== p.uid)
    s.count--
  } catch (err) {
    notify(errorMessage(err))
  }
}
const account = (p) => p.email.split('@')[0]
function exportCsv(s) {
  const rows = people.value.map((p, i) => ({ ...p, n: i + 1 }))
  const columns = [
    { key: 'n', label: '編號' },
    { key: 'name', label: '名字' },
    { key: 'cls', label: '班級' },
    { key: 'no', label: '學校帳號', get: account },
    { key: 'email', label: '信箱' },
    { key: 'at', label: '報名時間' }
  ]
  downloadCsv(`報名名單_${s.title.replace(/[\\/:*?"<>|]/g, '')}_${todayStamp()}.csv`, toCsv(rows, columns))
  logAction('signup.export', s.title, `${rows.length} 人`)
}
async function copyLink(s) {
  const url = `${location.origin}/signup/${s.id}`
  try {
    await navigator.clipboard.writeText(url)
    notify('連結複製好了，可以貼到群組')
  } catch {
    window.prompt('複製這個連結', url)
  }
}
</script>

<template>
  <section aria-label="活動報名管理">
    <div class="admin-bar">
      <p>同學登入後在「活動報名」或首頁就能報，名字和班級會自動帶。</p>
      <button class="btn" type="button" @click="edit(null)">＋ 開一場報名</button>
    </div>

    <p v-if="loadError" class="form-error" role="alert">{{ loadError }}</p>
    <p v-else-if="loading" class="empty">載入中…</p>
    <p v-else-if="!items.length" class="empty">還沒開過報名。</p>
    <ul v-else class="admin-list">
      <li v-for="s in items" :key="s.id" class="row">
        <div class="admin-item">
          <div class="admin-main">
            <p class="admin-title">{{ s.title }}</p>
            <p class="admin-meta num">
              <span>{{ formatDateTime(s.start) }}</span>
              <span><b>{{ seatText(s) }}</b></span>
              <span>{{ isClosed(s) ? '已截止' : `${formatDateTime(s.closeAt)} 截止` }}</span>
            </p>
          </div>
          <div class="acts">
            <button class="btn btn--ghost btn--sm" type="button" :aria-expanded="shown === s.id" @click="togglePeople(s)">{{ shown === s.id ? '收起名單' : '看名單' }}</button>
            <button class="btn btn--ghost btn--sm" type="button" @click="copyLink(s)">複製連結</button>
            <button class="btn btn--ghost btn--sm" type="button" @click="edit(s)">編輯</button>
          </div>
        </div>
        <div v-if="shown === s.id" class="people">
          <p v-if="peopleLoading" class="muted">載入中…</p>
          <p v-else-if="!people.length" class="muted">還沒有人報名。</p>
          <template v-else>
            <ol>
              <li v-for="p in people" :key="p.uid">
                <b>{{ p.name }}</b>
                <span class="muted num">{{ [p.cls, account(p)].filter(Boolean).join('・') }}</span>
                <button type="button" class="btn btn--plain btn--sm" :aria-label="`拿掉 ${p.name}`" @click="kick(s, p)">拿掉</button>
              </li>
            </ol>
            <button type="button" class="btn btn--sm" @click="exportCsv(s)">匯出名單（Excel 可以開）</button>
          </template>
        </div>
      </li>
    </ul>

    <EditorDialog :open="open" :title="editing ? '編輯報名' : '開一場報名'" :busy="busy" @close="open = false" @submit="submit">
      <label class="field">
        <span class="field-label">活動名稱</span>
        <input v-model="form.title" class="input" maxlength="60" required />
      </label>
      <label class="field">
        <span class="field-label">活動時間</span>
        <input v-model="form.start" type="datetime-local" class="input" required />
      </label>
      <label class="field">
        <span class="field-label">報名截止</span>
        <input v-model="form.closeAt" type="datetime-local" class="input" required />
        <span class="field-hint">截止後不能報名，也不能自己取消。想提早停止，改成現在就好。</span>
      </label>
      <label class="field">
        <span class="field-label">地點（選填）</span>
        <input v-model="form.place" class="input" maxlength="60" />
      </label>
      <label class="field">
        <span class="field-label">人數上限</span>
        <input v-model="form.limit" type="number" inputmode="numeric" min="0" max="500" class="input" />
        <span class="field-hint">滿了會自動停止。填 0 是不限人數。</span>
      </label>
      <div class="field">
        <span class="field-label">誰可以報名</span>
        <div class="chips" role="radiogroup" aria-label="誰可以報名">
          <button v-for="a in AUDIENCES" :key="a.id" type="button" role="radio" class="chip" :aria-checked="form.audience === a.id" :aria-pressed="form.audience === a.id" @click="form.audience = a.id">{{ a.label }}</button>
        </div>
      </div>
      <label class="field">
        <span class="field-label">說明（選填）</span>
        <textarea v-model="form.note" class="input" rows="3" maxlength="1000" placeholder="要帶什麼、在哪集合"></textarea>
      </label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <template #actions>
        <button v-if="editing && !isDemo" type="button" class="btn btn--plain" :disabled="busy" @click="remove">刪除</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="open = false">取消</button>
        <button type="submit" class="btn" :aria-busy="busy" :disabled="busy">{{ busy ? '儲存中…' : editing ? '儲存' : '開放報名' }}</button>
      </template>
    </EditorDialog>
  </section>
</template>

<style scoped>
.acts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.row .admin-item {
  flex-wrap: wrap;
}
.people {
  padding: 4px 0 20px;
}
.people ol {
  margin: 0 0 14px;
  padding-left: 1.75em;
}
.people li {
  min-height: 44px;
}
.people li b {
  margin-right: 10px;
}
.people li .btn {
  float: right;
}
</style>
