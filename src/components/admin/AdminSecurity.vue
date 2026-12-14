<script setup>
// 後台「資安回報」（只有 admin 看得到；規則也只讓 admin 讀、改狀態、刪）。大家從 /security 送來的。
import { computed, inject, onMounted, ref } from 'vue'
import { deleteSecurityReport, listSecurityReports, setSecurityReportStatus } from '@/stores/securityReports'
import { errorMessage } from '@/stores/admin'

const notify = inject('notify')
const items = ref([])
const loading = ref(true)
const loadError = ref('')
const show = ref('open') // open | done | all

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    items.value = await listSecurityReports()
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
const pad = (n) => String(n).padStart(2, '0')
const when = (d) => (d ? `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '剛剛')

async function toggle(r) {
  const next = r.status === 'done' ? 'open' : 'done'
  try {
    await setSecurityReportStatus(r.id, next)
    r.status = next
    notify(next === 'done' ? '標成已處理' : '改回未處理')
  } catch (e) {
    notify(errorMessage(e))
  }
}
async function remove(r) {
  if (!confirm('刪掉這則資安回報？刪了就找不回來。')) return
  try {
    await deleteSecurityReport(r.id)
    items.value = items.value.filter((x) => x.id !== r.id)
    notify('已刪除')
  } catch (e) {
    notify(errorMessage(e))
  }
}
</script>

<template>
  <section>
    <p class="muted lead">大家從頁尾「資安回報」送來的，只有管理員看得到。確認、修好後用回報人的學校信箱回覆他，再按「已處理」。修好之前不要公開細節。</p>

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
    <p v-else-if="!shown.length" class="empty">{{ show === 'open' ? '沒有未處理的資安回報' : '沒有資安回報' }}</p>
    <ul v-else class="admin-list">
      <li v-for="r in shown" :key="r.id" class="admin-item" :class="{ 'is-done': r.status === 'done' }">
        <div class="admin-main">
          <p class="admin-meta">{{ when(r.createdAt) }}<template v-if="r.where">・{{ r.where }}</template></p>
          <p class="report-text">{{ r.text }}</p>
          <p class="admin-meta"><a :href="`mailto:${r.email}`">{{ r.email }}</a>・{{ r.device }}</p>
        </div>
        <div class="row-actions">
          <button class="btn btn--sm" :class="{ 'btn--plain': r.status === 'done' }" type="button" @click="toggle(r)">
            {{ r.status === 'done' ? '改回未處理' : '已處理' }}
          </button>
          <button class="btn btn--plain btn--sm" type="button" @click="remove(r)">刪除</button>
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
.is-done .report-text {
  color: var(--ink-3);
}
</style>
