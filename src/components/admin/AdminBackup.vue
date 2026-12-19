<script setup>
// 備份分頁（只有 admin 看得到）：
// 1. 下載備份：把整個資料庫（公告、圖片、行事曆、科幹、活動照片、老師、網站內容、使用者）讀出來，用密碼加密後下載
// 2. 從備份還原：選備份檔、輸入密碼，列出「現在沒有了」或「內容不一樣」的資料，勾選要救回來的
// 每週自動備份見 scripts/backup-firestore.mjs 和 HANDOVER.md「備份」
import { computed, inject, ref } from 'vue'
import { useAuth } from '@/stores/auth'
import { errorMessage } from '@/stores/admin'
import { sealBackup, openBackup } from '@/utils/backupFormat'
import { logAction } from '@/stores/admin'
import { collectBackup, backupSize, diffBackup, restoreItem, COLLECTION_LABELS } from '@/utils/backup'
import { markBackedUp } from '@/utils/backupReminder'

const notify = inject('notify')
const { state } = useAuth()

const FREE_LIMIT = 1024 * 1024 * 1024 // Firestore 免費方案的儲存上限 1 GiB
const mb = (bytes) => (bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)

// ---------- 下載備份 ----------
const pw1 = ref('')
const pw2 = ref('')
const making = ref(false)
const progress = ref('')
const madeError = ref('')
const lastSize = ref(null) // 上一次備份的大小（順便當作資料庫用量）

async function download() {
  madeError.value = ''
  if (pw1.value.length < 8) return (madeError.value = '密碼至少要 8 個字')
  if (pw1.value !== pw2.value) return (madeError.value = '兩次輸入的密碼不一樣')
  making.value = true
  try {
    progress.value = '讀取資料中…'
    const backup = await collectBackup((done, total) => (progress.value = `讀取資料中…${done} / ${total}`))
    lastSize.value = backupSize(backup)
    progress.value = '加密中…'
    const text = await sealBackup(backup, pw1.value)
    const day = new Date().toLocaleDateString('sv').replaceAll('-', '') // 20261213
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    a.download = `tcivs-cse-backup-${day}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    markBackedUp()
    notify(`已下載備份（${Object.keys(backup.docs).length} 份資料）`)
    pw1.value = pw2.value = ''
  } catch (err) {
    madeError.value = err.code ? errorMessage(err) : err.message
  } finally {
    making.value = false
    progress.value = ''
  }
}

// ---------- 從備份還原 ----------
const fileInput = ref(null)
const fileName = ref('')
const fileText = ref('')
const pw = ref('')
const opening = ref(false)
const openError = ref('')
const backup = ref(null)
const items = ref(null) // null = 還沒打開
const picked = ref(new Set())
const restoring = ref(false)
const restoreError = ref('')

function pickFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  fileName.value = file.name
  backup.value = null
  items.value = null
  openError.value = ''
  file.text().then((t) => (fileText.value = t))
}

async function open() {
  opening.value = true
  openError.value = ''
  try {
    backup.value = await openBackup(fileText.value, pw.value)
    items.value = await diffBackup(backup.value, state.user?.uid)
    picked.value = new Set(items.value.filter((x) => x.status === 'missing').map((x) => x.key))
  } catch (err) {
    openError.value = err.code ? errorMessage(err) : err.message
  } finally {
    opening.value = false
  }
}

const groups = computed(() => {
  const map = new Map()
  for (const it of items.value ?? []) {
    if (!map.has(it.name)) map.set(it.name, [])
    map.get(it.name).push(it)
  }
  return [...map.entries()].map(([name, list]) => ({ name, label: COLLECTION_LABELS[name], list }))
})
const backupDate = computed(() => (backup.value ? new Date(backup.value.createdAt).toLocaleString('zh-TW', { dateStyle: 'long', timeStyle: 'short' }) : ''))

function toggle(key) {
  const next = new Set(picked.value)
  next.has(key) ? next.delete(key) : next.add(key)
  picked.value = next
}

async function restore() {
  const list = items.value.filter((x) => picked.value.has(x.key))
  if (!list.length) return
  const changed = list.filter((x) => x.status === 'changed').length
  const ok = confirm(
    `要把 ${list.length} 筆資料還原成 ${backupDate.value} 的樣子嗎？` +
      (changed ? `\n其中 ${changed} 筆現在還在，會被備份裡的版本蓋掉（之後的修改會不見）。` : '')
  )
  if (!ok) return
  restoring.value = true
  restoreError.value = ''
  // 一筆一筆還原，某一筆失敗不影響其他筆，最後列出沒成功的
  const failed = []
  for (const it of list) {
    try {
      await restoreItem(backup.value, it, state.user?.uid)
    } catch (err) {
      console.error(err)
      failed.push(`${it.label}（${err.code ? errorMessage(err) : err.message}）`)
    }
  }
  const okCount = list.length - failed.length
  if (okCount) {
    notify(`已還原 ${okCount} 筆`)
    logAction('backup.restore', `${backupDate.value} 的備份`, `還原 ${okCount} 筆`)
  }
  if (failed.length) restoreError.value = `有 ${failed.length} 筆沒有還原成功：${failed.join('、')}`
  try {
    items.value = await diffBackup(backup.value, state.user?.uid)
  } catch (err) {
    notify(errorMessage(err))
  }
  picked.value = new Set()
  restoring.value = false
}
</script>

<template>
  <section aria-label="備份">
    <!-- 下載備份 -->
    <h2 class="section-title block-title">下載備份</h2>
    <p class="muted lead">
      把整個資料庫（公告和圖片、行事曆、科幹資料、活動照片、老師、網站內容、權限）存成一個檔案。
      檔案裡有同學的學校 email，所以一定要設密碼；<strong>忘記密碼就打不開</strong>，請記在安全的地方。
    </p>
    <form class="pw-row" @submit.prevent="download">
      <label class="field">
        <span class="field-label">備份密碼（至少 8 個字）</span>
        <input v-model="pw1" class="input" type="password" autocomplete="new-password" :disabled="making" />
      </label>
      <label class="field">
        <span class="field-label">再輸入一次</span>
        <input v-model="pw2" class="input" type="password" autocomplete="new-password" :disabled="making" />
      </label>
      <button :aria-busy="making" class="btn" :disabled="making || !pw1 || !pw2">{{ making ? progress || '處理中…' : '下載備份' }}</button>
    </form>
    <p v-if="madeError" class="form-error" role="alert">{{ madeError }}</p>
    <p v-if="lastSize !== null" class="muted usage num">
      資料庫目前大約 {{ mb(lastSize) }} MB，是免費上限 1 GB 的 {{ ((lastSize / FREE_LIMIT) * 100).toFixed(1) }}%。
    </p>

    <!-- 還原 -->
    <h2 class="section-title block-title">從備份還原</h2>
    <p class="muted lead">
      刪錯公告、改壞資料時用。選一個備份檔、輸入當時的密碼，會列出跟現在不一樣的資料，勾選要救回來的就好，其他資料不會動。
      自動備份從 GitHub 下載的是 zip，要先解壓縮。
    </p>
    <div class="pw-row">
      <div class="field">
        <span class="field-label">備份檔</span>
        <button type="button" class="btn btn--ghost" :disabled="opening || restoring" @click="fileInput.click()">
          {{ fileName || '選擇檔案' }}
        </button>
        <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="pickFile" />
      </div>
      <label class="field">
        <span class="field-label">備份密碼</span>
        <input v-model="pw" class="input" type="password" autocomplete="off" :disabled="opening || restoring" @keydown.enter.prevent="open" />
      </label>
      <button :aria-busy="opening" type="button" class="btn" :disabled="!fileText || !pw || opening || restoring" @click="open">
        {{ opening ? '打開中…' : '打開' }}
      </button>
    </div>
    <p v-if="openError" class="form-error" role="alert">{{ openError }}</p>

    <template v-if="items">
      <p class="muted backup-info">
        備份時間：{{ backupDate }}・{{ Object.keys(backup.docs).length }} 份資料
      </p>
      <p v-if="!items.length" class="empty">跟現在的資料一模一樣，不用還原。</p>
      <template v-else>
        <div v-for="g in groups" :key="g.name" class="group">
          <h3 class="group-title">{{ g.label }}<span class="num">{{ g.list.length }}</span></h3>
          <ul class="admin-list">
            <li v-for="it in g.list" :key="it.key" class="admin-item">
              <label class="check pick">
                <input type="checkbox" :checked="picked.has(it.key)" :disabled="restoring" @change="toggle(it.key)" />
                <span class="admin-main">
                  <span class="admin-title">{{ it.label }}</span>
                  <span class="admin-meta">
                    <span :class="{ gone: it.status === 'missing' }">{{ it.note }}</span>
                  </span>
                </span>
              </label>
            </li>
          </ul>
        </div>
        <div class="restore-bar">
          <button :aria-busy="restoring" type="button" class="btn" :disabled="!picked.size || restoring" @click="restore">
            {{ restoring ? '還原中…' : `還原勾選的 ${picked.size} 筆` }}
          </button>
          <span class="muted">「現在沒有了」的預設勾選；「內容不一樣」的要自己勾，還原會蓋掉之後的修改。</span>
        </div>
        <p v-if="restoreError" class="form-error" role="alert">{{ restoreError }}</p>
      </template>
    </template>

    <!-- 自動備份 -->
    <h2 class="section-title block-title">多久備份一次</h2>
    <p class="muted lead">
      建議兩週一次，大活動、換屆前也各做一次，檔案存在雲端硬碟。超過兩週沒備份，後台最上面會提醒。
      （想要全自動的話，可以另外設定 GitHub 每週自動備份，選用，見 HANDOVER.md「備份」。）
    </p>
  </section>
</template>

<style scoped>
.block-title {
  margin: 36px 0 8px;
}
.block-title:first-child {
  margin-top: 28px;
}
.lead {
  max-width: 62ch;
  font-size: 0.9375rem;
}
.pw-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
  margin: 16px 0 8px;
}
.pw-row .field {
  flex: 1 1 220px;
  max-width: 320px;
}
.usage,
.backup-info {
  margin-top: 8px;
  font-size: 0.875rem;
}
.group {
  margin-top: 20px;
}
.group-title {
  display: flex;
  gap: 8px;
  align-items: baseline;
  font-weight: 800;
}
.group-title .num {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.pick {
  align-items: flex-start;
  width: 100%;
  cursor: pointer;
}
.pick .admin-main {
  display: grid;
}
.gone {
  color: var(--ink);
  font-weight: 700;
}
.restore-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  font-size: 0.875rem;
}
</style>
