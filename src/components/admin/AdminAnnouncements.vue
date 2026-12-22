<script setup>
// 後台「公告」。內文可以放圖片：按「插入圖片」會在游標的位置放一個 [圖1] 記號，公告頁就在那裡顯示那張圖。
// 圖片在瀏覽器縮小壓縮，存在 announcements/{id}/images/{imageId}（見 src/utils/imageDocs.js），一則最多 9 張。
import { ref, computed, inject, reactive, nextTick } from 'vue'
import EditorDialog from './EditorDialog.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useAnnouncements } from '@/stores/content'
import { saveAnnouncement, setAnnouncementPinned, deleteAnnouncement, errorMessage } from '@/stores/admin'
import { ANNOUNCEMENT_CATEGORIES, categoryTone } from '@/constants/types'
import { sortAnnouncements } from '@/utils/announcements'
import { formatDate } from '@/utils/date'
import { compressPhoto, newImageId, saveImage, deleteImage, loadImages, forgetImage } from '@/utils/imageDocs'

const MAX_IMAGES = 9

const notify = inject('notify')
// 科幹一定是校內成員，所以這裡拿到的是全部公告（含校內）
const { announcements, status } = useAnnouncements()
const list = computed(() => sortAnnouncements(announcements.value))

const empty = () => ({ title: '', body: '', category: '活動', pinned: false, audience: 'public' })
// 這則公告的圖片：{ id, data（data 網址，還在讀的是空字串）, isNew }
const images = ref([])
const originalIds = ref([])
const imageBusy = ref(false)
const imageInput = ref(null)
const bodyInput = ref(null)
const caret = ref(null) // 內文游標最後停在哪（按按鈕時文字框已經失去焦點）
const form = reactive(empty())
const editingId = ref(null)
const open = ref(false)
const busy = ref(false)
const error = ref('')

function startNew() {
  Object.assign(form, empty())
  images.value = []
  originalIds.value = []
  caret.value = null
  editingId.value = null
  error.value = ''
  open.value = true
}
function startEdit(a) {
  Object.assign(form, { title: a.title, body: a.body, category: a.category, pinned: a.pinned, audience: a.audience })
  editingId.value = a.id
  error.value = ''
  open.value = true
  const ids = a.images ?? []
  originalIds.value = ids.slice()
  caret.value = null
  images.value = ids.map((id) => ({ id, data: '', isNew: false }))
  loadImages('announcements', a.id, 'images', ids).then((list) => {
    list.forEach((data, i) => {
      const item = images.value.find((x) => x.id === ids[i])
      if (item) item.data = data
    })
  })
}

// 插入圖片：壓縮好放進清單，在游標的位置插入 [圖N]（自己一行）
async function pickImage(e) {
  const files = Array.from(e.target.files ?? [])
  e.target.value = ''
  if (!files.length) return
  error.value = ''
  imageBusy.value = true
  try {
    for (const file of files) {
      if (images.value.length >= MAX_IMAGES) {
        error.value = `一則公告最多 ${MAX_IMAGES} 張圖`
        break
      }
      const data = await compressPhoto(file)
      images.value.push({ id: newImageId(), data, isNew: true })
      insertToken(`[圖${images.value.length}]`)
    }
  } catch (err) {
    error.value = err.message
  } finally {
    imageBusy.value = false
  }
}

function insertToken(token) {
  const el = bodyInput.value
  const body = form.body
  const at = caret.value != null ? Math.min(caret.value, body.length) : body.length
  const before = body.slice(0, at)
  const after = body.slice(at)
  const pre = before && !before.endsWith('\n') ? '\n' : ''
  const post = after && !after.startsWith('\n') ? '\n' : ''
  form.body = before + pre + token + post + after
  nextTick(() => {
    if (!el) return
    const pos = (before + pre + token).length
    caret.value = pos
    el.setSelectionRange(pos, pos)
  })
}

// 拿掉第 i 張：內文裡它的記號一起刪掉，後面的編號往前補
function removeImage(i) {
  images.value.splice(i, 1)
  const n = i + 1
  form.body = form.body
    .replace(new RegExp(`\\n?\\[圖${n}\\]`, 'g'), '')
    .replace(/\[圖(\d+)\]/g, (m, k) => (Number(k) > n ? `[圖${Number(k) - 1}]` : m))
}

async function submit() {
  if (!form.title.trim()) return (error.value = '請輸入標題')
  if (form.title.trim().length > 100) return (error.value = '標題最多 100 個字')
  if (!form.body.trim()) return (error.value = '請輸入內容')
  busy.value = true
  error.value = ''
  try {
    if (images.value.some((x) => !x.isNew && !x.data)) throw new Error('圖片還在讀取，等一下再儲存')
    const ids = images.value.map((x) => x.id)
    // 先存公告（登記圖片 id），圖片才寫得進去（規則規定）；再傳新圖、刪掉拿掉的圖
    const id = await saveAnnouncement(editingId.value, { ...form, images: ids })
    for (const img of images.value.filter((x) => x.isNew)) await saveImage('announcements', id, 'images', img.id, img.data)
    for (const old of originalIds.value.filter((x) => !ids.includes(x))) {
      await deleteImage('announcements', id, 'images', old).catch(console.error)
      forgetImage('announcements', id, 'images', old)
    }
    notify(editingId.value ? '公告已更新' : '公告已發布')
    open.value = false
  } catch (err) {
    error.value = err?.code ? errorMessage(err) : err.message
  } finally {
    busy.value = false
  }
}

async function togglePin(a) {
  try {
    await setAnnouncementPinned(a.id, !a.pinned)
    notify(a.pinned ? `已取消置頂「${a.title}」` : `已置頂「${a.title}」`)
  } catch (err) {
    notify(errorMessage(err))
  }
}

async function remove() {
  if (!confirm(`確定要刪除「${form.title}」嗎？刪除後無法復原。`)) return
  busy.value = true
  try {
    for (const old of originalIds.value) await deleteImage('announcements', editingId.value, 'images', old).catch(console.error)
    await deleteAnnouncement(editingId.value, form.title)
    notify('公告已刪除')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-label="公告管理">
    <div class="admin-bar">
      <p>共 {{ list.length }} 則公告，置頂的排在最前面</p>
      <button class="btn" @click="startNew">＋ 新增公告</button>
    </div>

    <p v-if="status === 'loading'" class="empty">載入中…</p>
    <p v-else-if="!list.length" class="empty">還沒有公告，按「新增公告」開始。</p>
    <ul v-else class="admin-list">
      <li v-for="a in list" :key="a.id" class="admin-item">
        <div class="admin-main">
          <p class="admin-title">{{ a.title }}</p>
          <p class="admin-meta">
            <span v-if="a.pinned" class="flag"><AppIcon name="pin" :size="13" />置頂</span>
            <span class="tag" :class="categoryTone(a.category) && `tag--${categoryTone(a.category)}`">{{ a.category }}</span>
            <span v-if="a.audience === 'school'" class="flag"><AppIcon name="lock" :size="12" />只給校內</span>
            <span v-else>公開</span>
            <span class="num">{{ formatDate(a.createdAt) }} 發布</span>
          </p>
        </div>
        <div class="admin-actions">
          <button class="btn btn--plain btn--sm" @click="togglePin(a)">{{ a.pinned ? '取消置頂' : '置頂' }}</button>
          <button class="btn btn--ghost btn--sm" @click="startEdit(a)">編輯</button>
        </div>
      </li>
    </ul>

    <EditorDialog :open="open" :title="editingId ? '編輯公告' : '新增公告'" :busy="busy" @close="open = false" @submit="submit">
      <label class="field">
        <span class="field-label">標題</span>
        <input v-model="form.title" class="input" maxlength="100" required />
      </label>

      <div class="field-row">
        <label class="field">
          <span class="field-label">分類</span>
          <select v-model="form.category" class="select">
            <option v-for="c in ANNOUNCEMENT_CATEGORIES" :key="c.value" :value="c.value">{{ c.value }}</option>
          </select>
        </label>
        <fieldset class="field plain">
          <legend class="field-label">誰看得到</legend>
          <div class="radio-row">
            <label class="check"><input v-model="form.audience" type="radio" value="public" />所有人</label>
            <label class="check"><input v-model="form.audience" type="radio" value="school" />只給校內（要登入）</label>
          </div>
        </fieldset>
      </div>

      <label class="check"><input v-model="form.pinned" type="checkbox" />置頂（排在最前面，也會出現在首頁）</label>

      <label class="field">
        <span class="field-label">內容</span>
        <textarea ref="bodyInput" v-model="form.body" @blur="caret = $event.target.selectionEnd" class="textarea" maxlength="20000" required></textarea>
        <span class="field-hint">直接換行就會分段。[圖1]、[圖2] 是圖片放的位置，可以搬到想要的段落</span>
      </label>

      <div class="field">
        <span class="field-label">內文圖片（{{ images.length }} / {{ MAX_IMAGES }}）</span>
        <ul v-if="images.length" class="img-list">
          <li v-for="(img, i) in images" :key="img.id" class="img-item">
            <img v-if="img.data" :src="img.data" alt="" class="img-thumb" />
            <span v-else class="img-thumb img-thumb--loading" aria-hidden="true">讀取中</span>
            <span class="img-no num">[圖{{ i + 1 }}]</span>
            <button type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="removeImage(i)">移除</button>
          </li>
        </ul>
        <div>
          <button :aria-busy="imageBusy"
            type="button"
            class="btn btn--ghost btn--sm"
            :disabled="busy || imageBusy || images.length >= MAX_IMAGES"
            @click="imageInput.click()"
          >
            {{ imageBusy ? '處理中…' : '＋ 插入圖片' }}
          </button>
          <input ref="imageInput" type="file" accept="image/*" multiple hidden @change="pickImage" />
        </div>
        <span class="field-hint">先把游標點在要放圖的地方再按。圖片會縮到長邊 1600 再上傳。</span>
      </div>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <template #actions>
        <button v-if="editingId" type="button" class="btn btn--plain" :disabled="busy" @click="remove">刪除</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="open = false">取消</button>
        <button :aria-busy="busy" type="submit" class="btn" :disabled="busy || imageBusy">{{ busy ? '儲存中…' : editingId ? '儲存' : '發布' }}</button>
      </template>
    </EditorDialog>
  </section>
</template>

<style scoped>
.flag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 600;
  color: var(--ink-2);
}
.img-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 12px;
  margin: 4px 0 10px;
  padding: 0;
  list-style: none;
}
.img-item {
  display: grid;
  gap: 4px;
  justify-items: start;
}
.img-thumb {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  background: var(--surface-2);
}
.img-thumb--loading {
  display: grid;
  place-items: center;
  font-size: 12px;
  color: var(--ink-3);
}
.img-no {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-2);
}
.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
</style>
