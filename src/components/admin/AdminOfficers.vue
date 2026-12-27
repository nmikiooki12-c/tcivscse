<script setup>
import { ref, computed, inject, reactive } from 'vue'
import EditorDialog from './EditorDialog.vue'
import { useOfficers } from '@/stores/content'
import { saveOfficer, deleteOfficer, addOfficers, errorMessage } from '@/stores/admin'
import { parseOfficerList } from '@/utils/officerList'
import PhotoField from './PhotoField.vue'
import { defaultOfficers, OFFICERS_IG, defaultPhotoFor } from '@/constants/officers'

const notify = inject('notify')
// 後台只處理資料庫裡真正的資料（stored）；資料庫還是空的時候，前台顯示的是預設名單
const { stored: all, usingDefault, status } = useOfficers()
const latestTerm = computed(() => all.value.reduce((max, o) => (Number(o.term) > Number(max) ? o.term : max), ''))

// 預設名單裡還沒存進資料庫的人（同屆同職位同名算已經在了）
const missingDefaults = computed(() => {
  const have = new Set(all.value.map((o) => `${o.term}|${o.position}|${o.name}`))
  return defaultOfficers.filter((o) => !have.has(`${o.term}|${o.position}|${o.name}`))
})
const importing = ref(false)
async function runImport() {
  importing.value = true
  try {
    const n = await addOfficers(missingDefaults.value, defaultOfficers[0].term, all.value)
    notify(`已匯入第 ${defaultOfficers[0].term} 屆 ${n} 位科幹，之後都在這裡改`)
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    importing.value = false
  }
}

// 依屆別分組，新的在上面。網站只顯示最新一屆，舊的留著當紀錄
const groups = computed(() => {
  const map = new Map()
  for (const o of all.value) {
    if (!map.has(o.term)) map.set(o.term, [])
    map.get(o.term).push(o)
  }
  return [...map.entries()]
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([term, list]) => ({ term, list: list.sort((a, b) => a.order - b.order) }))
})

const empty = () => {
  const sameTerm = all.value.filter((o) => o.term === latestTerm.value)
  return {
    name: '',
    position: '',
    duty: '',
    photo: '',
    order: sameTerm.length ? Math.max(...sameTerm.map((o) => o.order)) + 1 : 1,
    term: latestTerm.value || '',
    postUrl: ''
  }
}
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
function startEdit(o) {
  Object.assign(form, { name: o.name, position: o.position, duty: o.duty, photo: o.photo, order: o.order, term: o.term, postUrl: o.postUrl ?? '' })
  editingId.value = o.id
  error.value = ''
  open.value = true
}

async function submit() {
  if (!form.name.trim()) return (error.value = '請輸入姓名')
  if (!form.position.trim()) return (error.value = '請輸入職位')
  if (!/^[0-9]+$/.test(String(form.term).trim())) return (error.value = '屆別只能填數字，例如 115')
  if (form.order === '' || Number.isNaN(Number(form.order))) return (error.value = '排序請填數字')
  if (form.photo.trim() && !form.photo.startsWith('data:image/') && !form.photo.trim().startsWith('/images/')) {
    return (error.value = '照片路徑要用 /images/ 開頭，或直接按「上傳照片」')
  }
  if (form.postUrl.trim() && !/^https:\/\/.+/.test(form.postUrl.trim())) {
    return (error.value = '幹介貼文連結要用 https:// 開頭')
  }
  busy.value = true
  error.value = ''
  try {
    await saveOfficer(editingId.value, form)
    notify(editingId.value ? '科幹資料已更新' : '已新增科幹')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!confirm(`確定要刪除「${form.name}」嗎？刪除後無法復原。`)) return
  busy.value = true
  try {
    await deleteOfficer(editingId.value, form.name)
    notify('科幹資料已刪除')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

// ---------- 貼上名單：直接貼 IG 幹介貼文的名單，一次建好整屆 ----------
const pasteOpen = ref(false)
const pasteText = ref('')
const pasteTerm = ref('')
const pasteBusy = ref(false)
const pasteError = ref('')
const parsed = computed(() => parseOfficerList(pasteText.value))
const pasteExisting = computed(() => all.value.filter((o) => o.term === String(pasteTerm.value).trim()).length)

function startPaste() {
  pasteText.value = ''
  pasteTerm.value = latestTerm.value || ''
  pasteError.value = ''
  pasteOpen.value = true
}

async function submitPaste() {
  const term = String(pasteTerm.value).trim()
  if (!/^[0-9]+$/.test(term)) return (pasteError.value = '屆別只能填數字，例如 115')
  if (!parsed.value.length) return (pasteError.value = '沒有讀到任何人，每一行要是「職位　名字」')
  pasteBusy.value = true
  pasteError.value = ''
  try {
    const n = await addOfficers(parsed.value, term, all.value)
    notify(n ? `已新增第 ${term} 屆 ${n} 位科幹` : '名單裡的人都已經在了，沒有新增')
    pasteOpen.value = false
  } catch (err) {
    pasteError.value = errorMessage(err)
  } finally {
    pasteBusy.value = false
  }
}
</script>

<template>
  <section aria-label="科幹資料管理">
    <div v-if="status !== 'loading' && missingDefaults.length" class="default-note">
      <p v-if="usingDefault">
        資料庫裡還沒有科幹資料，網站現在顯示的是預設的第 {{ defaultOfficers[0].term }} 屆名單（{{ defaultOfficers.length }} 位，幹介連結來自<a :href="OFFICERS_IG" target="_blank" rel="noopener">科學會 IG</a>）。
        先按「匯入預設名單」存進資料庫，之後就能在這裡補照片、負責事項。
      </p>
      <p v-else>
        預設的第 {{ defaultOfficers[0].term }} 屆名單（幹介連結來自<a :href="OFFICERS_IG" target="_blank" rel="noopener">科學會 IG</a>）還有 {{ missingDefaults.length }} 位不在資料庫：{{ missingDefaults.map((o) => o.name).join('、') }}。
        按下面的按鈕補進來，已經在的不會重複。
      </p>
      <button :aria-busy="importing" class="btn" :disabled="importing" @click="runImport">
        {{ importing ? '匯入中…' : usingDefault ? '匯入預設名單' : `匯入其餘 ${missingDefaults.length} 位` }}
      </button>
    </div>

    <div class="admin-bar">
      <p>網站只顯示最新一屆（第 {{ latestTerm || '—' }} 屆）。換屆時新增新一屆的科幹即可，舊資料會自動不顯示。</p>
      <div class="bar-actions">
        <button class="btn btn--ghost" @click="startPaste">貼上名單</button>
        <button class="btn" @click="startNew">＋ 新增科幹</button>
      </div>
    </div>

    <p v-if="status === 'loading'" class="empty">載入中…</p>
    <p v-else-if="!groups.length && !usingDefault" class="empty">還沒有科幹資料。</p>
    <section v-for="g in groups" :key="g.term" class="term">
      <h2 class="term-title">
        第 {{ g.term }} 屆<span v-if="g.term === latestTerm" class="current">網站顯示中</span>
      </h2>
      <ul class="admin-list">
        <li v-for="o in g.list" :key="o.id" class="admin-item">
          <img v-if="o.photo || defaultPhotoFor(o)" :src="o.photo || defaultPhotoFor(o)" :alt="''" class="avatar" />
          <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
          <div class="admin-main">
            <p class="admin-title">{{ o.name }}<span class="position">{{ o.position }}</span></p>
            <p class="admin-meta">
              <span>排序 {{ o.order }}</span><span v-if="o.duty">{{ o.duty }}</span>
            </p>
          </div>
          <button class="btn btn--ghost btn--sm" @click="startEdit(o)">編輯</button>
        </li>
      </ul>
    </section>

    <EditorDialog :open="pasteOpen" title="貼上名單" :busy="pasteBusy" @close="pasteOpen = false" @submit="submitPaste">
      <label class="field">
        <span class="field-label">名單</span>
        <textarea
          v-model="pasteText"
          class="input paste-input"
          rows="9"
          placeholder="直接貼 IG 幹介貼文的名單，例如：&#10;✦ 總幹　江丞宇&#10;✦ 文美　余宇倫・黃宥忻"
        ></textarea>
        <span class="field-hint">每一行「職位　名字」，同一個職位有好幾個人用 ・ 隔開。排序照貼上的順序，負責事項、照片、幹介貼文之後再一個一個補。</span>
      </label>
      <label class="field">
        <span class="field-label">屆別</span>
        <input v-model="pasteTerm" class="input" inputmode="numeric" placeholder="115" required />
        <span v-if="pasteExisting" class="field-hint">第 {{ pasteTerm }} 屆已經有 {{ pasteExisting }} 位，同名同職位的會略過</span>
      </label>
      <div v-if="parsed.length" class="paste-preview">
        <p class="field-label">會新增 {{ parsed.length }} 位</p>
        <ol class="num">
          <li v-for="o in parsed" :key="o.order"><span class="position">{{ o.position }}</span>{{ o.name }}</li>
        </ol>
      </div>
      <p v-if="pasteError" class="form-error" role="alert">{{ pasteError }}</p>
      <template #actions>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="pasteBusy" @click="pasteOpen = false">取消</button>
        <button :aria-busy="pasteBusy" type="submit" class="btn" :disabled="pasteBusy || !parsed.length">{{ pasteBusy ? '新增中…' : `新增 ${parsed.length} 位` }}</button>
      </template>
    </EditorDialog>

    <EditorDialog :open="open" :title="editingId ? '編輯科幹' : '新增科幹'" :busy="busy" @close="open = false" @submit="submit">
      <div class="field-row">
        <label class="field">
          <span class="field-label">姓名</span>
          <input v-model="form.name" class="input" maxlength="100" required />
        </label>
        <label class="field">
          <span class="field-label">職位</span>
          <input v-model="form.position" class="input" maxlength="100" placeholder="例如：會長" required />
        </label>
      </div>

      <label class="field">
        <span class="field-label">負責事項（選填）</span>
        <input v-model="form.duty" class="input" maxlength="200" placeholder="例如：統籌科學會事務、對外聯絡" />
      </label>

      <div class="field-row">
        <label class="field">
          <span class="field-label">屆別</span>
          <input v-model="form.term" class="input" inputmode="numeric" placeholder="115" required />
        </label>
        <label class="field">
          <span class="field-label">排序</span>
          <input v-model.number="form.order" type="number" class="input" required />
          <span class="field-hint">數字小的排前面</span>
        </label>
      </div>

      <PhotoField v-model="form.photo" :fallback="form.name.trim().slice(-2)" />

      <label class="field">
        <span class="field-label">幹介貼文連結（選填）</span>
        <input v-model="form.postUrl" type="url" class="input" placeholder="https://www.instagram.com/p/..." />
        <span class="field-hint">科學會 IG 上介紹這位科幹的貼文，會出現在科幹個人頁</span>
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
.bar-actions {
  display: flex;
  gap: 8px;
}
.paste-input {
  min-height: 180px;
  font-family: var(--font-mono, monospace);
  line-height: 1.7;
  resize: vertical;
}
.paste-preview ol {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 4px 16px;
  margin: 8px 0 0;
  padding-left: 1.6em;
  font-size: 14px;
}
.paste-preview .position {
  margin-right: 6px;
  color: var(--ink-3);
}
.term {
  margin-top: 28px;
}
.term-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
  font-size: 1.0625rem;
  font-weight: 800;
}
.current {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand-ink);
  font-size: 0.75rem;
  font-weight: 700;
}
.avatar {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--surface-2);
}
.avatar--initial {
  display: grid;
  place-items: center;
  background: var(--surface-2);
  color: var(--ink-2);
  font-size: 0.8125rem;
  font-weight: 700;
}
.position {
  margin-left: 8px;
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--ink-3);
}
</style>
