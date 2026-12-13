<script setup>
// 後台「活動紀錄」：科學會頁「活動紀錄」分頁的內容。
// - 行事曆裡科學會自己的活動結束後會自動列進活動紀錄；這裡可以替它「補照片」，或新增行事曆上沒有的活動。
// - 只放照片（2026-12 起不再放影片）。以前上傳過影片的紀錄，編輯儲存時會把影片一起刪掉。
import { ref, reactive, inject } from 'vue'
import EditorDialog from './EditorDialog.vue'
import { useActivities } from '@/stores/content'
import { saveActivity, deleteActivity, newActivityId, errorMessage } from '@/stores/admin'
import { deleteVideo } from '@/utils/videoChunks'
import { compressImage } from '@/utils/compressImage'
import { formatFullDate, schoolYear } from '@/utils/date'
import { toDateInput, fromDateInput } from '@/utils/dateInput'

const notify = inject('notify')
const { records, pendingEvents, loading } = useActivities()

const empty = () => ({ title: '', date: toDateInput(new Date()), note: '', photo: '' })
const form = reactive(empty())
const editingId = ref(null) // 正在編輯的活動紀錄；新增時是 null
const oldVideo = ref(null) // 以前上傳過的影片（儲存或刪除時一起清掉）
const open = ref(false)
const busy = ref(false)
const error = ref('')
const photoBusy = ref(false)
const photoInput = ref(null)

function reset(values = {}) {
  Object.assign(form, empty(), values)
  error.value = ''
}

function startNew() {
  reset()
  editingId.value = null
  oldVideo.value = null
  open.value = true
}

// 行事曆的活動：帶入名稱、日期、備註，存成一筆新的活動紀錄（同一天同名，網站上就改用這筆）
function startFromEvent(e) {
  reset({ title: e.title, date: toDateInput(e.start), note: e.note ?? '' })
  editingId.value = null
  oldVideo.value = null
  open.value = true
}

function startEdit(a) {
  reset({ title: a.title, date: toDateInput(a.start), note: a.note, photo: a.photo })
  editingId.value = a.id
  oldVideo.value = a.video
  open.value = true
}

async function pickPhoto(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  photoBusy.value = true
  error.value = ''
  try {
    form.photo = await compressImage(file, { width: 800, height: 450 })
  } catch (err) {
    error.value = err.message
  } finally {
    photoBusy.value = false
  }
}

async function submit() {
  const date = fromDateInput(form.date)
  if (!form.title.trim()) return (error.value = '請輸入活動名稱')
  if (!date) return (error.value = '請選擇日期')
  busy.value = true
  error.value = ''
  const id = editingId.value ?? newActivityId()
  try {
    await saveActivity(id, { ...form, date, video: null, videoUrl: '' })
    // 以前上傳過的影片：紀錄存好之後把影片段刪掉
    if (oldVideo.value) await deleteVideo(id, oldVideo.value).catch(console.error)
    notify(editingId.value ? '活動紀錄已更新' : '已新增活動紀錄')
    open.value = false
  } catch (err) {
    error.value = err?.code ? errorMessage(err) : err.message
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!confirm(`確定要刪除「${form.title}」的活動紀錄嗎？照片會一起刪除，無法復原。`)) return
  busy.value = true
  try {
    await deleteVideo(editingId.value, oldVideo.value)
    await deleteActivity(editingId.value)
    notify('已刪除活動紀錄')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-label="活動紀錄管理">
    <div class="sync-note">
      <p>
        <strong>活動紀錄</strong>會列在科學會頁的「活動紀錄」分頁。行事曆裡科學會自己的活動，結束後會自動列進去；
        想加照片、影片或心得，按「補照片／影片」。行事曆上沒有的活動，用「新增活動紀錄」。
      </p>
    </div>

    <div class="admin-bar">
      <p>已經有 {{ records.length }} 筆活動紀錄</p>
      <button class="btn" @click="startNew">＋ 新增活動紀錄</button>
    </div>

    <p v-if="loading" class="empty">載入中…</p>
    <template v-else>
      <p v-if="!records.length" class="empty">還沒有活動紀錄。</p>
      <ul v-else class="admin-list">
        <li v-for="a in records" :key="a.id" class="admin-item">
          <img v-if="a.photo" :src="a.photo" alt="" class="thumb" />
          <span v-else class="thumb thumb--empty" aria-hidden="true"></span>
          <div class="admin-main">
            <p class="admin-title">{{ a.title }}</p>
            <p class="admin-meta num">
              <span>{{ schoolYear(a.start) }} 學年度</span>
              <span>{{ formatFullDate(a.start) }}</span>
            </p>
          </div>
          <button class="btn btn--ghost btn--sm" @click="startEdit(a)">編輯</button>
        </li>
      </ul>

      <template v-if="pendingEvents.length">
        <div class="section-head sub-head"><h3 class="section-title">行事曆上已結束的活動</h3></div>
        <p class="hint">這些已經自動列在活動紀錄裡，只有名稱和日期。</p>
        <ul class="admin-list">
          <li v-for="e in pendingEvents" :key="e.id" class="admin-item">
            <span class="dot dot--activity" aria-hidden="true"></span>
            <div class="admin-main">
              <p class="admin-title">{{ e.title }}</p>
              <p class="admin-meta num"><span>{{ formatFullDate(e.start) }}</span><span v-if="e.note">{{ e.note }}</span></p>
            </div>
            <button class="btn btn--ghost btn--sm" @click="startFromEvent(e)">補照片／影片</button>
          </li>
        </ul>
      </template>
    </template>

    <EditorDialog :open="open" :title="editingId ? '編輯活動紀錄' : '新增活動紀錄'" :busy="busy" @close="open = false" @submit="submit">
      <label class="field">
        <span class="field-label">活動名稱</span>
        <input v-model="form.title" class="input" maxlength="100" required />
      </label>
      <label class="field">
        <span class="field-label">日期</span>
        <input v-model="form.date" type="date" class="input" required />
        <span class="field-hint">決定排在哪個學年度</span>
      </label>
      <label class="field">
        <span class="field-label">說明（選填）</span>
        <textarea v-model="form.note" class="input textarea" maxlength="2000" rows="3" placeholder="地點、做了什麼、心得"></textarea>
      </label>

      <div class="field">
        <span class="field-label">封面照片（選填）</span>
        <div class="media-row">
          <img v-if="form.photo" :src="form.photo" alt="" class="cover" />
          <span v-else class="cover cover--empty" aria-hidden="true">16:9</span>
          <div class="media-actions">
            <button type="button" class="btn btn--ghost btn--sm" :disabled="photoBusy || busy" @click="photoInput.click()">
              {{ photoBusy ? '處理中…' : form.photo ? '換一張' : '上傳照片' }}
            </button>
            <button v-if="form.photo" type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="form.photo = ''">移除</button>
            <input ref="photoInput" type="file" accept="image/*" hidden @change="pickPhoto" />
          </div>
        </div>
        <span class="field-hint">會從中間裁成 16:9、縮小到 800×450。</span>
      </div>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <template #actions>
        <button v-if="editingId" type="button" class="btn btn--plain" :disabled="busy" @click="remove">刪除</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="open = false">取消</button>
        <button type="submit" class="btn" :disabled="busy || photoBusy">{{ busy ? '儲存中…' : '儲存' }}</button>
      </template>
    </EditorDialog>
  </section>
</template>

<style scoped>
.sync-note {
  margin-top: 32px;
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
.sub-head {
  margin-top: 40px;
}
.hint {
  margin-top: 6px;
  color: var(--ink-3);
  font-size: 14px;
}
.tag {
  padding: 0 6px;
  border: 1px solid var(--line-strong);
  border-radius: 4px;
  font-size: 12px;
}
.thumb {
  width: 64px;
  aspect-ratio: 16 / 9;
  flex: none;
  object-fit: cover;
  background: var(--surface-2);
}
.textarea {
  min-height: 88px;
  resize: vertical;
  line-height: 1.6;
}
.media-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}
.media-actions {
  display: flex;
  gap: 6px;
}
.cover {
  width: 128px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  flex: none;
}
.cover--empty {
  display: grid;
  place-items: center;
  background: var(--surface-2);
  color: var(--ink-3);
  font-family: var(--font-mono);
  font-size: 12px;
}
.video-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1 1 200px;
  font-size: 14px;
  word-break: break-all;
}
.video-icon {
  font-size: 11px;
}
.upload {
  position: relative;
  padding-top: 10px;
}
.upload::before,
.upload-bar {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 3px;
  background: var(--line);
}
.upload-bar {
  background: var(--ink);
  transform-origin: left;
  transition: transform var(--dur-1) linear;
}
.upload-text {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-2);
}
</style>
