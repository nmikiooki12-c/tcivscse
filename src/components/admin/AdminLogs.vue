<script setup>
// 後台「操作紀錄」（只有管理員）：科幹和管理員在後台做了什麼。紀錄寫了就不能改、不能刪（firestore.rules 的 adminLogs）。
// 紀錄是網頁順便寫的，只能當參考：略過網頁直接改資料庫的不會留下。
import { computed, inject, onMounted, ref } from 'vue'
import { listAdminLogs, errorMessage, LOG_ACTIONS } from '@/stores/admin'

const notify = inject('notify')
const logs = ref([])
const loading = ref(true)
const who = ref('')
const kind = ref('')
const keyword = ref('')

// 動作分組，給篩選用
const KINDS = [
  { key: 'content', label: '內容', test: (a) => /^(announcement|event|activity|officer|teacher|content|settings|fee)\./.test(a) },
  { key: 'people', label: '用戶和權限', test: (a) => /^(user|access)\./.test(a) },
  { key: 'site', label: '網站和通知', test: (a) => /^(control|notif|report|backup)\./.test(a) },
  { key: 'export', label: '匯出', test: (a) => a === 'data.export' }
]

async function load() {
  loading.value = true
  try {
    logs.value = await listAdminLogs(500)
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    loading.value = false
  }
}
onMounted(load)

const people = computed(() => [...new Set(logs.value.map((l) => l.email))].sort())
const shown = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  const test = KINDS.find((x) => x.key === kind.value)?.test
  return logs.value.filter(
    (l) =>
      (!who.value || l.email === who.value) &&
      (!test || test(l.action)) &&
      (!k || `${l.target} ${l.detail} ${LOG_ACTIONS[l.action] ?? l.action}`.toLowerCase().includes(k))
  )
})
const pad = (n) => String(n).padStart(2, '0')
const fmt = (d) => (d ? `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '—')
// 依日期分組，最新的在上面
const days = computed(() => {
  const out = []
  for (const l of shown.value) {
    const key = l.at ? `${l.at.getFullYear()}/${l.at.getMonth() + 1}/${l.at.getDate()}` : '時間不明'
    let g = out.find((x) => x.key === key)
    if (!g) out.push((g = { key, items: [] }))
    g.items.push(l)
  }
  return out
})
</script>

<template>
  <section aria-label="操作紀錄">
    <p class="lead"><b class="num">{{ loading ? '…' : logs.length }}</b> 筆最近的後台操作<span class="muted">（最多顯示 500 筆，全部可以在「數據」匯出）</span></p>

    <div class="tools">
      <select v-model="who" class="input select" aria-label="誰">
        <option value="">所有人</option>
        <option v-for="p in people" :key="p" :value="p">{{ p.split('@')[0] }}</option>
      </select>
      <div class="chips" role="group" aria-label="動作類別">
        <button type="button" class="chip" :aria-pressed="!kind" @click="kind = ''">全部</button>
        <button v-for="k in KINDS" :key="k.key" type="button" class="chip" :aria-pressed="kind === k.key" @click="kind = kind === k.key ? '' : k.key">{{ k.label }}</button>
      </div>
      <input v-model="keyword" class="input" type="search" placeholder="找對象或說明" aria-label="找對象或說明" />
      <button type="button" class="btn btn--sm btn--plain" :disabled="loading" @click="load">{{ loading ? '讀取中…' : '重新整理' }}</button>
    </div>

    <p v-if="!loading && !shown.length" class="empty">{{ logs.length ? '沒有符合的紀錄' : '還沒有紀錄。之後在後台新增、修改、刪除、改權限都會記在這裡。' }}</p>
    <div v-for="g in days" :key="g.key" class="day">
      <h3 class="day-title num">{{ g.key }}</h3>
      <ul class="admin-list">
        <li v-for="l in g.items" :key="l.id" class="admin-item log">
          <span class="time num">{{ fmt(l.at).split(' ')[1] }}</span>
          <div class="admin-main">
            <p class="admin-title">{{ LOG_ACTIONS[l.action] ?? l.action }}<span v-if="l.target" class="target">{{ l.target }}</span></p>
            <p class="admin-meta">
              <span>{{ l.email.split('@')[0] }}</span>
              <span v-if="l.detail" class="detail">{{ l.detail }}</span>
            </p>
          </div>
        </li>
      </ul>
    </div>
    <p class="muted foot">紀錄寫了就不能改、不能刪。是網頁在操作成功後順便記的，只能當參考。</p>
  </section>
</template>

<style scoped>
.lead {
  margin-bottom: 12px;
}
.lead b {
  font-size: 1.5rem;
  font-weight: 800;
  margin-right: 4px;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin-bottom: 8px;
}
.tools .input[type='search'] {
  flex: 1 1 180px;
  max-width: 260px;
}
.select {
  width: auto;
  padding-block: 6px;
}
.day-title {
  margin: 20px 0 4px;
  font-size: 0.8125rem;
  font-weight: 800;
  color: var(--ink-2);
}
.log {
  flex-wrap: nowrap;
  align-items: flex-start;
}
.time {
  flex: none;
  width: 3.2em;
  padding-top: 2px;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.target {
  margin-left: 8px;
  font-weight: 500;
  color: var(--ink-2);
}
.detail {
  word-break: break-word;
}
.foot {
  margin-top: 16px;
  font-size: 0.8125rem;
}
</style>
