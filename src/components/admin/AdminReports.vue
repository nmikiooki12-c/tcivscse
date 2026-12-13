<script setup>
// 後台「問題回報」：內部測試期間大家按「回報問題」送來的。科幹以上看得到、能標成已處理；admin 能刪。
import { computed, inject, onMounted, ref } from 'vue'
import { useAuth } from '@/stores/auth'
import { REPORT_KINDS, deleteReport, listReports, setReportStatus } from '@/stores/reports'
import { errorMessage } from '@/stores/admin'

const notify = inject('notify')
const { isAdmin } = useAuth()

const items = ref([])
const loading = ref(true)
const loadError = ref('')
const show = ref('open') // open | done | all

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    items.value = await listReports()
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
const shown = computed(() => items.value.filter((r) => show.value === 'all' || (show.value === 'done' ? r.status === 'done' : r.status !== 'done')))
const kindLabel = (k) => REPORT_KINDS.find((x) => x.value === k)?.label ?? k
const pad = (n) => String(n).padStart(2, '0')
const when = (d) => (d ? `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '剛剛')

async function toggle(r) {
  const next = r.status === 'done' ? 'open' : 'done'
  try {
    await setReportStatus(r.id, next)
    r.status = next
    notify(next === 'done' ? '標成已處理' : '改回未處理')
  } catch (e) {
    notify(errorMessage(e))
  }
}
async function remove(r) {
  if (!confirm('刪掉這則回報？刪了就找不回來。')) return
  try {
    await deleteReport(r.id)
    items.value = items.value.filter((x) => x.id !== r.id)
    notify('已刪除')
  } catch (e) {
    notify(errorMessage(e))
  }
}

// 下載成 CSV（Excel 打得開），方便整理成待修清單
function download() {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const rows = [['時間', '狀態', '類型', '內容', '頁面', '裝置', 'email']].concat(
    items.value.map((r) => [r.createdAt?.toISOString() ?? '', r.status === 'done' ? '已處理' : '未處理', kindLabel(r.kind), r.text, r.page, r.device, r.email])
  )
  const blob = new Blob(['﻿' + rows.map((row) => row.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `問題回報-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
</script>

<template>
  <section>
    <p class="muted lead">內部測試期間，大家按網站最上面「回報問題」送來的。修好就按「已處理」。</p>

    <div class="bar">
      <div class="chips" role="group" aria-label="顯示">
        <button type="button" class="chip" :aria-pressed="show === 'open'" @click="show = 'open'">未處理 {{ counts.open }}</button>
        <button type="button" class="chip" :aria-pressed="show === 'done'" @click="show = 'done'">已處理 {{ counts.done }}</button>
        <button type="button" class="chip" :aria-pressed="show === 'all'" @click="show = 'all'">全部 {{ counts.all }}</button>
      </div>
      <div class="bar-actions">
        <button class="btn btn--plain btn--sm" type="button" :disabled="loading" @click="load">重新整理</button>
        <button class="btn btn--plain btn--sm" type="button" :disabled="!items.length" @click="download">下載 CSV</button>
      </div>
    </div>

    <p v-if="loadError" class="form-error" role="alert">{{ loadError }}</p>
    <p v-else-if="loading" class="empty">載入中…</p>
    <p v-else-if="!shown.length" class="empty">{{ show === 'open' ? '沒有未處理的回報 🎉' : '沒有回報' }}</p>
    <ul v-else class="admin-list">
      <li v-for="r in shown" :key="r.id" class="admin-item" :class="{ 'is-done': r.status === 'done' }">
        <div class="admin-main">
          <p class="admin-meta">
            <span class="tag">{{ kindLabel(r.kind) }}</span>
            {{ when(r.createdAt) }}・{{ r.page }}
          </p>
          <p class="report-text">{{ r.text }}</p>
          <p class="admin-meta">{{ r.email }}・{{ r.device }}</p>
        </div>
        <div class="row-actions">
          <button class="btn btn--sm" :class="{ 'btn--plain': r.status === 'done' }" type="button" @click="toggle(r)">
            {{ r.status === 'done' ? '改回未處理' : '已處理' }}
          </button>
          <button v-if="isAdmin" class="btn btn--plain btn--sm" type="button" @click="remove(r)">刪除</button>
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
.bar-actions,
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
.is-done .report-text {
  color: var(--ink-3);
}
.tag {
  margin-right: 6px;
}
</style>
