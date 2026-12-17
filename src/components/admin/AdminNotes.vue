<script setup>
// 後台「共學筆記」：大家檢舉的共學筆記。科幹以上看得到、能標已處理、能下架那則筆記；admin 能刪檢舉。
import { computed, inject, onMounted, reactive, ref } from 'vue'
import { useAuth } from '@/stores/auth'
import { errorMessage } from '@/stores/admin'
import {
  listNoteReports,
  setNoteReportStatus,
  deleteNoteReport,
  deleteNote,
  getNoteOnce
} from '@/stores/notes'
import { reportReasonLabel } from '@/constants/notes'
import { markdownExcerpt } from '@/utils/markdown'

const notify = inject('notify')
const { isAdmin } = useAuth()

const items = ref([])
const loading = ref(true)
const loadError = ref('')
const show = ref('open') // open | done | all
const noteCache = reactive({}) // { noteId: note | 'gone' }

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    items.value = await listNoteReports()
  } catch (e) {
    loadError.value = errorMessage(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const counts = computed(() => ({
  open: items.value.filter((r) => r.status !== 'done').length,
  done: items.value.filter((r) => r.status === 'done').length,
  all: items.value.length
}))
const shown = computed(() =>
  items.value.filter((r) => show.value === 'all' || (show.value === 'done' ? r.status === 'done' : r.status !== 'done'))
)
const pad = (n) => String(n).padStart(2, '0')
const when = (d) => (d ? `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '剛剛')

async function peek(noteId) {
  if (noteCache[noteId]) return
  const n = await getNoteOnce(noteId)
  noteCache[noteId] = n || 'gone'
}
const noteOf = (id) => (noteCache[id] && noteCache[id] !== 'gone' ? noteCache[id] : null)
const notePreview = (n) => (n.kind === 'link' ? n.url : markdownExcerpt(n.body, 140))

async function toggle(r) {
  const next = r.status === 'done' ? 'open' : 'done'
  try {
    await setNoteReportStatus(r.id, next)
    r.status = next
    notify(next === 'done' ? '標成已處理' : '改回未處理')
  } catch (e) {
    notify(errorMessage(e))
  }
}

async function takedown(r) {
  if (!confirm('要下架這則筆記嗎？下架後所有人都看不到，作者也救不回。')) return
  try {
    await deleteNote(r.noteId)
    noteCache[r.noteId] = 'gone'
    // 下架後把這則檢舉標成已處理
    if (r.status !== 'done') {
      await setNoteReportStatus(r.id, 'done').catch(() => {})
      r.status = 'done'
    }
    notify('已下架這則筆記')
  } catch (e) {
    notify(errorMessage(e))
  }
}

async function removeReport(r) {
  if (!confirm('刪掉這則檢舉紀錄？（不會動到筆記本身）')) return
  try {
    await deleteNoteReport(r.id)
    items.value = items.value.filter((x) => x.id !== r.id)
    notify('已刪除檢舉')
  } catch (e) {
    notify(errorMessage(e))
  }
}
</script>

<template>
  <section>
    <p class="muted lead">大家檢舉的共學筆記。看過沒問題就按「已處理」；不合適的按「下架筆記」，所有人都會看不到。</p>

    <div class="bar">
      <div class="chips" role="group" aria-label="顯示">
        <button type="button" class="chip" :aria-pressed="show === 'open'" @click="show = 'open'">未處理 {{ counts.open }}</button>
        <button type="button" class="chip" :aria-pressed="show === 'done'" @click="show = 'done'">已處理 {{ counts.done }}</button>
        <button type="button" class="chip" :aria-pressed="show === 'all'" @click="show = 'all'">全部 {{ counts.all }}</button>
      </div>
      <button class="btn btn--plain btn--sm" type="button" :disabled="loading" @click="load">重新整理</button>
    </div>

    <p v-if="loadError" class="form-error" role="alert">{{ loadError }}</p>
    <p v-else-if="loading" class="empty">載入中…</p>
    <p v-else-if="!shown.length" class="empty">{{ show === 'open' ? '沒有待處理的檢舉 🎉' : '沒有檢舉' }}</p>
    <ul v-else class="admin-list">
      <li v-for="r in shown" :key="r.id" class="admin-item" :class="{ 'is-done': r.status === 'done' }">
        <div class="admin-main">
          <p class="admin-meta">
            <span class="tag">{{ reportReasonLabel(r.reason) }}</span>
            {{ when(r.createdAt) }}・檢舉人 {{ r.email }}
          </p>
          <p v-if="r.detail" class="report-text">{{ r.detail }}</p>

          <!-- 被檢舉的筆記 -->
          <div class="note-peek">
            <template v-if="noteCache[r.noteId] === 'gone'">
              <span class="muted">（這則筆記已不存在，可能已被刪除或下架）</span>
            </template>
            <template v-else-if="noteOf(r.noteId)">
              <a :href="`/sig/notes/${r.noteId}`" target="_blank" rel="noopener" class="peek-title">{{ noteOf(r.noteId).title }} ↗</a>
              <span class="peek-body">{{ notePreview(noteOf(r.noteId)) }}</span>
              <span class="muted">— {{ noteOf(r.noteId).authorName }}</span>
            </template>
            <button v-else type="button" class="btn btn--plain btn--sm" @click="peek(r.noteId)">看被檢舉的筆記</button>
          </div>
        </div>

        <div class="row-actions">
          <button class="btn btn--sm" :class="{ 'btn--plain': r.status === 'done' }" type="button" @click="toggle(r)">
            {{ r.status === 'done' ? '改回未處理' : '已處理' }}
          </button>
          <button v-if="noteCache[r.noteId] !== 'gone'" class="btn btn--plain btn--sm" type="button" @click="takedown(r)">下架筆記</button>
          <button v-if="isAdmin" class="btn btn--plain btn--sm" type="button" @click="removeReport(r)">刪檢舉</button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.lead {
  margin-bottom: 16px;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.row-actions {
  display: flex;
  gap: 8px;
  flex: none;
}
.report-text {
  margin: 6px 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.note-peek {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 10px;
  margin-top: 8px;
  padding: 8px 0 8px 12px;
  border-left: 2px solid var(--line-strong);
  font-size: 0.9375rem;
}
.peek-title {
  font-weight: 700;
  color: var(--brand);
}
.peek-body {
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.tag {
  margin-right: 6px;
}
.is-done .report-text {
  color: var(--ink-3);
}
</style>
