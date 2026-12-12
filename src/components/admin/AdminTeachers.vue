<script setup>
import { ref, computed, inject, reactive } from 'vue'
import EditorDialog from './EditorDialog.vue'
import { useTeachers } from '@/stores/content'
import { saveTeacher, deleteTeacher, importTeachers, errorMessage } from '@/stores/admin'
import { defaultTeachers, TEACHERS_SOURCE } from '@/constants/teachers'

// 老師介紹：「更多」頁的教師團隊。Firestore 還沒有資料時，網站顯示資訊科官網抄來的預設名單
const notify = inject('notify')
const { teachers, retired, all, usingDefault, status } = useTeachers()

const empty = () => ({
  name: '',
  title: '老師',
  education: '',
  certificates: '',
  photo: '',
  order: all.value.length ? Math.max(...all.value.map((t) => t.order)) + 1 : 1,
  retired: false
})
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
function startEdit(t) {
  Object.assign(form, { ...t })
  editingId.value = t.id
  error.value = ''
  open.value = true
}

async function submit() {
  if (!form.name.trim()) return (error.value = '請輸入姓名')
  if (form.order === '' || Number.isNaN(Number(form.order))) return (error.value = '排序請填數字')
  if (form.photo.trim() && !form.photo.trim().startsWith('/images/')) {
    return (error.value = '照片路徑要用 /images/ 開頭，例如 /images/teachers/liu.jpg')
  }
  busy.value = true
  error.value = ''
  try {
    await saveTeacher(editingId.value, form)
    notify(editingId.value ? '老師資料已更新' : '已新增老師')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!confirm(`確定要刪除「${form.name}」嗎？刪除後無法復原。（退休、離校的老師可以改勾「已退休／離校」，資料會留著）`)) return
  busy.value = true
  try {
    await deleteTeacher(editingId.value)
    notify('老師資料已刪除')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

const importing = ref(false)
async function runImport() {
  importing.value = true
  try {
    const n = await importTeachers(defaultTeachers)
    notify(`已匯入 ${n} 位老師，之後都在這裡改`)
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    importing.value = false
  }
}

const groups = computed(() => [
  { key: 'current', title: '現任', list: teachers.value },
  { key: 'retired', title: '退休、已離校', list: retired.value }
])
</script>

<template>
  <section aria-label="老師資料管理">
    <div v-if="usingDefault" class="default-note">
      <p>
        網站現在顯示的是<a :href="TEACHERS_SOURCE" target="_blank" rel="noopener">資訊科官網「教師團隊」</a>抄來的預設名單（{{ defaultTeachers.length }} 位）。
        要修改的話，先按「匯入預設名單」存進資料庫，之後就能在這裡新增、編輯。
      </p>
      <button class="btn" :disabled="importing" @click="runImport">{{ importing ? '匯入中…' : '匯入預設名單' }}</button>
    </div>

    <div class="admin-bar">
      <p>「更多」頁的教師團隊。老師退休或離校，編輯時勾「已退休／離校」就好，不用刪除。</p>
      <button class="btn" :disabled="usingDefault" @click="startNew">＋ 新增老師</button>
    </div>

    <p v-if="status === 'loading'" class="empty">載入中…</p>
    <template v-else-if="!usingDefault">
      <section v-for="g in groups" v-show="g.list.length" :key="g.key" class="group">
        <h2 class="group-title">{{ g.title }}<span class="count num">{{ g.list.length }} 位</span></h2>
        <ul class="admin-list">
          <li v-for="t in g.list" :key="t.id" class="admin-item">
            <div class="admin-main">
              <p class="admin-title">{{ t.name }}<span class="sub">{{ t.title }}</span></p>
              <p class="admin-meta">
                <span>排序 {{ t.order }}</span><span v-if="t.certificates">{{ t.certificates }}</span>
              </p>
            </div>
            <button class="btn btn--ghost btn--sm" @click="startEdit(t)">編輯</button>
          </li>
        </ul>
      </section>
    </template>

    <EditorDialog :open="open" :title="editingId ? '編輯老師' : '新增老師'" :busy="busy" @close="open = false" @submit="submit">
      <div class="field-row">
        <label class="field">
          <span class="field-label">姓名</span>
          <input v-model="form.name" class="input" maxlength="100" required />
        </label>
        <label class="field">
          <span class="field-label">職稱</span>
          <input v-model="form.title" class="input" maxlength="50" placeholder="例如：科主任、老師、技士" />
        </label>
      </div>
      <label class="field">
        <span class="field-label">學歷（選填）</span>
        <input v-model="form.education" class="input" maxlength="500" placeholder="用頓號隔開，例如：國立彰化師範大學工業教育學系" />
      </label>
      <label class="field">
        <span class="field-label">專業證照（選填）</span>
        <input v-model="form.certificates" class="input" maxlength="300" placeholder="例如：電腦硬體裝修乙級、數位電子乙級" />
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">排序</span>
          <input v-model.number="form.order" type="number" class="input" required />
          <span class="field-hint">數字小的排前面</span>
        </label>
        <label class="field">
          <span class="field-label">照片（選填）</span>
          <input v-model="form.photo" class="input" placeholder="/images/teachers/liu.jpg" />
          <span class="field-hint">照片放在 public/images/ 底下</span>
        </label>
      </div>
      <label class="check">
        <input v-model="form.retired" type="checkbox" />
        已退休／離校（會移到教師團隊最下面的「退休、已離校」）
      </label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <template #actions>
        <button v-if="editingId" type="button" class="btn btn--plain" :disabled="busy" @click="remove">刪除</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="open = false">取消</button>
        <button type="submit" class="btn" :disabled="busy">{{ busy ? '儲存中…' : '儲存' }}</button>
      </template>
    </EditorDialog>
  </section>
</template>

<style scoped>
.default-note {
  display: grid;
  gap: 12px;
  justify-items: start;
  margin-top: 24px;
  padding: 16px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.7;
}
.default-note a {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.group {
  margin-top: 28px;
}
.group-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0 0 8px;
  font-size: 1.05rem;
}
.count {
  color: var(--ink-3);
  font-size: 13px;
  font-weight: 500;
}
.sub {
  margin-left: 8px;
  color: var(--ink-3);
  font-size: 13px;
  font-weight: 500;
}
</style>
