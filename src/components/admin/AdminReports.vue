<script setup>
// 後台「問題回報」：/security 最下面「功能回報」送來的（內部測試期間是「回報問題」）。科幹以上看得到、能標成已處理；admin 能刪。
import { computed, inject, nextTick, onMounted, reactive, ref } from 'vue'
import { useAuth } from '@/stores/auth'
import { REPORT_KINDS, deleteReport, listReports, setReportStatus } from '@/stores/reports'
import { errorMessage } from '@/stores/admin'
import { loadImage } from '@/utils/imageDocs'

// 截圖要按了才下載（一張最多約 450 KB），不存在裝置裡
const shotData = reactive({}) // { 'reportId/shotId': data 網址 }
const shotOpen = reactive({}) // { reportId: true }
async function showShots(r) {
  shotOpen[r.id] = !shotOpen[r.id]
  if (!shotOpen[r.id]) return
  for (const sid of r.shots || []) {
    const key = `${r.id}/${sid}`
    if (!shotData[key]) shotData[key] = await loadImage('reports', r.id, 'shots', sid, { keep: false })
  }
}
const big = ref('')
let bigFrom = null
function openBig(src, e) {
  bigFrom = e.currentTarget
  big.value = src
  nextTick(() => document.querySelector('.big')?.focus())
}
function closeBig() {
  big.value = ''
  bigFrom?.focus({ preventScroll: true })
}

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
    await deleteReport(r)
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
    <p class="muted lead">大家從資安回報頁最下面的「功能回報」送來的（內部測試期間是網站最上面的「回報問題」）。修好就按「已處理」。</p>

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
    <p v-else-if="!shown.length" class="empty">{{ show === 'open' ? '沒有未處理的回報' : '沒有回報' }}</p>
    <ul v-else class="admin-list">
      <li v-for="r in shown" :key="r.id" class="admin-item" :class="{ 'is-done': r.status === 'done' }">
        <div class="admin-main">
          <p class="admin-meta">
            <span class="tag">{{ kindLabel(r.kind) }}</span>
            {{ when(r.createdAt) }}・{{ r.page }}
          </p>
          <p class="report-text">{{ r.text }}</p>
          <p class="admin-meta">{{ r.email }}・{{ r.device }}</p>
          <template v-if="r.shots?.length">
            <button class="btn btn--plain btn--sm shots-btn" type="button" @click="showShots(r)">
              {{ shotOpen[r.id] ? '收起截圖' : `看截圖（${r.shots.length} 張）` }}
            </button>
            <div v-if="shotOpen[r.id]" class="shots">
              <template v-for="sid in r.shots" :key="sid">
                <button v-if="shotData[`${r.id}/${sid}`]" type="button" class="shot" @click="openBig(shotData[`${r.id}/${sid}`], $event)">
                  <img :src="shotData[`${r.id}/${sid}`]" alt="回報的截圖" />
                </button>
                <span v-else class="muted">載入中…</span>
              </template>
            </div>
          </template>
        </div>
        <div class="row-actions">
          <button class="btn btn--sm" :class="{ 'btn--plain': r.status === 'done' }" type="button" @click="toggle(r)">
            {{ r.status === 'done' ? '改回未處理' : '已處理' }}
          </button>
          <button v-if="isAdmin" class="btn btn--plain btn--sm" type="button" @click="remove(r)">刪除</button>
        </div>
      </li>
    </ul>

    <div v-if="big" class="big" role="dialog" aria-modal="true" aria-label="截圖" tabindex="-1" @click="closeBig" @keydown.esc="closeBig" @keydown.enter="closeBig">
      <img :src="big" alt="回報的截圖（放大）" />
      <p class="muted">點一下關閉</p>
    </div>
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
.shots-btn {
  margin-top: 6px;
}
.shots {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.shot {
  padding: 0;
  border: 1px solid var(--line-strong);
  background: none;
  cursor: zoom-in;
}
.shot img {
  display: block;
  max-width: 220px;
  max-height: 220px;
}
.big {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 8px;
  padding: 24px;
  background: rgb(0 0 0 / 0.85);
  cursor: zoom-out;
}
.big img {
  max-width: 100%;
  max-height: calc(100dvh - 80px);
}
</style>
