<script setup>
// 後台「活動紀錄」：科學會頁「活動紀錄」分頁的內容。
// - 行事曆裡科學會自己的活動結束後會自動列進活動紀錄；這裡可以替它「補照片」，或新增行事曆上沒有的活動。
// - 只放照片（2026-12 起不再放影片）。以前上傳過影片的紀錄，編輯儲存時會把影片一起刪掉。
// - 照片可以放好幾張（最多 30 張），點一張設成封面。照片存在 activities/{id}/photos/{photoId}（見 src/utils/imageDocs.js），
//   封面另外裁成 16:9 小圖存在 photo 欄位，列表和科學會頁直接用。
import { ref, reactive, inject } from 'vue'
import EditorDialog from './EditorDialog.vue'
import { useActivities } from '@/stores/content'
import { saveActivity, deleteActivity, newActivityId, errorMessage } from '@/stores/admin'
import { deleteVideo } from '@/utils/videoChunks'
import { compressPhoto, coverFromDataUrl, newImageId, saveImage, deleteImage, loadImages, forgetImage } from '@/utils/imageDocs'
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
const MAX_PHOTOS = 30
// 這筆紀錄的照片：{ id, data（還在讀的是空字串）, isNew }
const photos = ref([])
const coverId = ref('')
const originalIds = ref([])
const originalCover = ref('')

function reset(values = {}) {
  Object.assign(form, empty(), values)
  error.value = ''
  photos.value = []
  coverId.value = ''
  originalIds.value = []
  originalCover.value = ''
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
  const ids = a.photos ?? []
  originalIds.value = ids.slice()
  coverId.value = originalCover.value = a.coverId || ids[0] || ''
  photos.value = ids.map((id) => ({ id, data: '', isNew: false }))
  loadImages('activities', a.id, 'photos', ids).then((list) => {
    list.forEach((data, i) => {
      const item = photos.value.find((x) => x.id === ids[i])
      if (item) item.data = data
    })
  })
}

async function pickPhoto(e) {
  const files = Array.from(e.target.files ?? [])
  e.target.value = ''
  if (!files.length) return
  photoBusy.value = true
  error.value = ''
  try {
    for (const file of files) {
      if (photos.value.length >= MAX_PHOTOS) {
        error.value = `一筆活動紀錄最多 ${MAX_PHOTOS} 張照片`
        break
      }
      const data = await compressPhoto(file)
      const id = newImageId()
      photos.value.push({ id, data, isNew: true })
      if (!coverId.value) coverId.value = id // 第一張先當封面
    }
  } catch (err) {
    error.value = err.message
  } finally {
    photoBusy.value = false
  }
}

function removePhoto(i) {
  const [gone] = photos.value.splice(i, 1)
  if (gone.id === coverId.value) coverId.value = photos.value[0]?.id ?? ''
}

async function submit() {
  const date = fromDateInput(form.date)
  if (!form.title.trim()) return (error.value = '請輸入活動名稱')
  if (!date) return (error.value = '請選擇日期')
  busy.value = true
  error.value = ''
  const id = editingId.value ?? newActivityId()
  try {
    if (photos.value.some((x) => !x.isNew && !x.data)) throw new Error('照片還在讀取，等一下再儲存')
    const ids = photos.value.map((x) => x.id)
    const cover = ids.includes(coverId.value) ? coverId.value : ids[0] ?? ''
    // 封面小圖：換了封面（或還沒有）就從那張照片重新裁一張 16:9；沒有照片就沿用舊的封面（以前只有一張封面的紀錄）
    let photo = form.photo
    if (cover && (cover !== originalCover.value || !photo)) {
      photo = await coverFromDataUrl(photos.value.find((x) => x.id === cover).data)
    }
    // 先存紀錄（登記照片 id），照片才寫得進去（規則規定）；再傳新照片、刪掉拿掉的
    await saveActivity(id, { ...form, date, photo, photos: ids, coverId: cover, video: null, videoUrl: '' })
    for (const img of photos.value.filter((x) => x.isNew)) await saveImage('activities', id, 'photos', img.id, img.data)
    for (const old of originalIds.value.filter((x) => !ids.includes(x))) {
      await deleteImage('activities', id, 'photos', old).catch(console.error)
      forgetImage('activities', id, 'photos', old)
    }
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
    for (const old of originalIds.value) await deleteImage('activities', editingId.value, 'photos', old).catch(console.error)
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
        想加照片或心得，按「補照片」。行事曆上沒有的活動，用「新增活動紀錄」。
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
              <span v-if="a.photos?.length">{{ a.photos.length }} 張照片</span>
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
            <button class="btn btn--ghost btn--sm" @click="startFromEvent(e)">補照片</button>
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
        <span class="field-label">照片（{{ photos.length }} / {{ MAX_PHOTOS }}）</span>
        <ul v-if="photos.length" class="photo-grid">
          <li v-for="(ph, i) in photos" :key="ph.id" class="photo-item" :class="{ 'is-cover': ph.id === coverId }">
            <button
              type="button"
              class="photo-pick"
              :aria-pressed="ph.id === coverId"
              :aria-label="ph.id === coverId ? '這張是封面' : '設成封面'"
              :disabled="busy"
              @click="coverId = ph.id"
            >
              <img v-if="ph.data" :src="ph.data" alt="" />
              <span v-else class="photo-loading">讀取中</span>
              <span v-if="ph.id === coverId" class="cover-badge">封面</span>
            </button>
            <button type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="removePhoto(i)">移除</button>
          </li>
        </ul>
        <div v-else-if="form.photo" class="media-row">
          <img :src="form.photo" alt="" class="cover" />
          <span class="field-hint">以前的封面。加照片後會改用選的那張。</span>
          <button type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="form.photo = ''">移除</button>
        </div>
        <div>
          <button
            type="button"
            class="btn btn--ghost btn--sm"
            :disabled="photoBusy || busy || photos.length >= MAX_PHOTOS"
            @click="photoInput.click()"
          >
            {{ photoBusy ? '處理中…' : '＋ 加照片' }}
          </button>
          <input ref="photoInput" type="file" accept="image/*" multiple hidden @change="pickPhoto" />
        </div>
        <span class="field-hint">可以一次選好幾張。點照片設成封面（封面會從中間裁成 16:9）。</span>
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
.photo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 12px;
  margin: 4px 0 10px;
  padding: 0;
  list-style: none;
}
.photo-item {
  display: grid;
  gap: 4px;
  justify-items: start;
}
.photo-pick {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 0;
  background: var(--surface-2);
  cursor: pointer;
  outline: 2px solid transparent;
  outline-offset: 2px;
}
.photo-pick img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.is-cover .photo-pick {
  outline-color: var(--brand);
}
.photo-loading {
  display: grid;
  place-items: center;
  height: 100%;
  font-size: 12px;
  color: var(--ink-3);
}
.cover-badge {
  position: absolute;
  left: 6px;
  top: 6px;
  padding: 1px 6px;
  background: var(--brand);
  color: var(--on-brand);
  font-size: 12px;
  font-weight: 700;
}
</style>
