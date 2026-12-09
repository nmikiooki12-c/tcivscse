<script setup>
import { ref, computed, inject, reactive } from 'vue'
import EditorDialog from './EditorDialog.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useAnnouncements } from '@/stores/content'
import { saveAnnouncement, setAnnouncementPinned, deleteAnnouncement, errorMessage } from '@/stores/admin'
import { ANNOUNCEMENT_CATEGORIES, categoryTone } from '@/constants/types'
import { sortAnnouncements } from '@/utils/announcements'
import { formatDate } from '@/utils/date'

const notify = inject('notify')
// 科幹一定是校內成員，所以這裡拿到的是全部公告（含校內）
const { announcements, status } = useAnnouncements()
const list = computed(() => sortAnnouncements(announcements.value))

const empty = () => ({ title: '', body: '', category: '活動', pinned: false, audience: 'public' })
const form = reactive(empty())
const editingId = ref(null)
const open = ref(false)
const busy = ref(false)
const error = ref('')

function startNew() {
  Object.assign(form, empty())
  editingId.value = null
  error.value = ''
  open.value = true
}
function startEdit(a) {
  Object.assign(form, { title: a.title, body: a.body, category: a.category, pinned: a.pinned, audience: a.audience })
  editingId.value = a.id
  error.value = ''
  open.value = true
}

async function submit() {
  if (!form.title.trim()) return (error.value = '請輸入標題')
  if (form.title.trim().length > 100) return (error.value = '標題最多 100 個字')
  if (!form.body.trim()) return (error.value = '請輸入內容')
  busy.value = true
  error.value = ''
  try {
    await saveAnnouncement(editingId.value, form)
    notify(editingId.value ? '公告已更新' : '公告已發布')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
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
    await deleteAnnouncement(editingId.value)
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
        <textarea v-model="form.body" class="textarea" maxlength="20000" required></textarea>
        <span class="field-hint">直接換行就會分段</span>
      </label>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <template #actions>
        <button v-if="editingId" type="button" class="btn btn--plain" :disabled="busy" @click="remove">刪除</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="open = false">取消</button>
        <button type="submit" class="btn" :disabled="busy">{{ busy ? '儲存中…' : editingId ? '儲存' : '發布' }}</button>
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
.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
</style>
