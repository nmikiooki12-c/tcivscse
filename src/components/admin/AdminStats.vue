<script setup>
// 後台「數據」（只有管理員）：即時人數、瀏覽次數、用戶、待處理的回報，以及匯出 CSV。
// 瀏覽次數和即時人數只在正式網址記（src/utils/traffic.js），只記數字不記是誰。
import { computed, inject, onActivated, onDeactivated, onMounted, onUnmounted, ref } from 'vue'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '@/firebase'
import { listAllUsers, listAccess, listAdminNotes, listViews, readPresence, countOpen, listAdminLogs, listTowerPlayers, removeTowerPlayer, logAction, errorMessage, LOG_ACTIONS } from '@/stores/admin'
import { listReports } from '@/stores/reports'
import { effectiveAccess } from '@/constants/access'
import { permsText } from '@/constants/perms'
import { CLASS_CHOICES, classOfUser, isStaffEmail } from '@/utils/studentClass'
import { VERSION, replay } from '@/play/tower'
import { toCsv, downloadCsv, todayStamp } from '@/utils/csv'

const notify = inject('notify')
const loading = ref(true)
const live = ref(null) // { total, signedIn }
const views = ref([])
const users = ref([])
const access = ref([])
const open = ref({ reports: null, securityReports: null, councilMessages: null })

const DAY = 86400000
function dayKey(t) {
  const d = new Date(t + 8 * 3600000)
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`
}
const today = dayKey(Date.now())

async function loadLive() {
  try {
    live.value = await readPresence()
  } catch {
    live.value = null
  }
}
async function load() {
  loading.value = true
  try {
    const [v, u, a, r, s, c] = await Promise.all([
      listViews().catch(() => []),
      listAllUsers(),
      listAccess(),
      countOpen('reports'),
      countOpen('securityReports'),
      countOpen('councilMessages'),
      loadLive(),
      loadTower()
    ])
    views.value = v
    users.value = u
    access.value = a
    open.value = { reports: r, securityReports: s, councilMessages: c }
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    loading.value = false
  }
}
onMounted(load)

// 即時人數：這頁開著時每 30 秒更新一次
let timer = 0
const startTimer = () => {
  clearInterval(timer)
  timer = setInterval(() => document.visibilityState === 'visible' && loadLive(), 30000)
}
onMounted(startTimer)
onActivated(startTimer)
onDeactivated(() => clearInterval(timer))
onUnmounted(() => clearInterval(timer))

const totalViews = computed(() => views.value.reduce((s, v) => s + v.n, 0))
const todayViews = computed(() => views.value.find((v) => v.day === today)?.n ?? 0)
// 最近 14 天（沒有紀錄的天補 0）
const last14 = computed(() => {
  const map = Object.fromEntries(views.value.map((v) => [v.day, v.n]))
  return Array.from({ length: 14 }, (_, i) => {
    const key = dayKey(Date.now() - (13 - i) * DAY)
    return { key, n: map[key] ?? 0, label: `${Number(key.slice(4, 6))}/${Number(key.slice(6))}`, today: key === today }
  })
})
const maxDay = computed(() => Math.max(1, ...last14.value.map((d) => d.n)))
const avg7 = computed(() => Math.round(last14.value.slice(7).reduce((s, d) => s + d.n, 0) / 7))

// 疊大樓的班級排行：用點擊紀錄重算一次，層數對不上的列出來（規則沒辦法重玩一局，只能在這裡查）
const tower = ref(null)
const removing = ref('')
async function loadTower() {
  try {
    tower.value = await listTowerPlayers(Number(today))
  } catch {
    tower.value = null
  }
}
const towerKey = `d:${today.slice(0, 4)}-${today.slice(4, 6)}-${today.slice(6)}`
const badTower = computed(() =>
  (tower.value ?? [])
    .filter((p) => p.v !== VERSION || replay(towerKey, p.taps.split(',').map(Number))?.floors !== p.floors)
    .map((p) => {
      const u = users.value.find((x) => x.uid === p.uid)
      return { ...p, name: u?.displayName || p.uid, email: u?.email ?? '', className: CLASS_CHOICES.find((c) => c.code === p.cls)?.name ?? p.cls }
    })
)
async function removeTower(p) {
  if (!confirm(`移除 ${p.name} 今天的 ${p.floors} 層，並從${p.className}扣掉？`)) return
  removing.value = p.uid
  try {
    await removeTowerPlayer(p, p.email || p.name)
    notify(`已移除 ${p.name} 的紀錄`)
    await loadTower()
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    removing.value = ''
  }
}

const week = Date.now() - 7 * DAY
const activeWeek = computed(() => users.value.filter((u) => u.lastSeen && u.lastSeen.getTime() >= week).length)
const newWeek = computed(() => users.value.filter((u) => u.createdAt && u.createdAt.getTime() >= week).length)
const roleCount = computed(() => {
  const c = { student: 0, officer: 0, admin: 0 }
  users.value.forEach((u) => (c[u.role] = (c[u.role] ?? 0) + 1))
  return c
})
const bannedCount = computed(() => access.value.filter((a) => effectiveAccess(a) === 'banned').length)

// ---------- 匯出 CSV ----------
const exporting = ref('')
const ROLE = { student: '學生', officer: '科幹', admin: '管理員' }
const STATE = { banned: '封鎖', allowed: '允許使用', teacher: '認證老師' }
const KIND = { opening: '上期結餘', income: '收入', expense: '支出' }
const REPORT = { bug: '問題', idea: '建議', other: '其他' }
function classText(u) {
  if (isStaffEmail(u.email)) return u.teacher && u.teacher !== 'none' ? `${u.teacher}老師` : ''
  const c = classOfUser(u.email, u.classCode)
  return c ? `${c.name}${c.seat ? ` ${c.seat}號` : ''}` : ''
}
const EXPORTS = [
  {
    key: 'users',
    label: '用戶名單',
    hint: '名字、email、班級、身分、帳號狀態、第一次登入、最後上線',
    async rows() {
      const acc = Object.fromEntries(access.value.map((a) => [a.uid, a]))
      const notes = await listAdminNotes()
      return {
        rows: users.value,
        columns: [
          { label: '名字', key: 'displayName' },
          { label: 'email', key: 'email' },
          { label: '班級／老師', get: classText },
          { label: '身分', get: (u) => ROLE[u.role] ?? u.role },
          { label: '能改的分頁', get: (u) => (u.role === 'officer' ? permsText(u.perms) : '') },
          { label: '帳號狀態', get: (u) => STATE[effectiveAccess(acc[u.uid])] ?? '一般' },
          { label: '封鎖到', get: (u) => (effectiveAccess(acc[u.uid]) === 'banned' ? acc[u.uid].until : '') },
          { label: '第一次登入', key: 'createdAt' },
          { label: '最後上線', key: 'lastSeen' },
          { label: '管理員備註', get: (u) => notes[u.uid] ?? '' }
        ]
      }
    }
  },
  {
    key: 'fees',
    label: '科費收支',
    hint: '每一筆的學年度、日期、用途、收支和金額',
    async rows() {
      const snap = await getDocs(collection(db, 'fees'))
      const rows = snap.docs.map((d) => ({ ...d.data(), date: d.data().date?.toDate?.() ?? null })).sort((a, b) => a.term.localeCompare(b.term) || a.seq - b.seq)
      return {
        rows,
        columns: [
          { label: '學年度', key: 'term' },
          { label: '順序', key: 'seq' },
          { label: '日期', get: (r) => (r.date ? `${r.date.getFullYear()}-${r.date.getMonth() + 1}-${r.date.getDate()}` : '') },
          { label: '用途', key: 'title' },
          { label: '類別', get: (r) => KIND[r.kind] ?? r.kind },
          { label: '金額', key: 'amount' },
          { label: '備註', key: 'note' }
        ]
      }
    }
  },
  {
    key: 'reports',
    label: '功能回報',
    hint: '最近 300 則：時間、誰送的、類別、內容、頁面、狀態',
    async rows() {
      return {
        rows: await listReports(),
        columns: [
          { label: '時間', key: 'createdAt' },
          { label: 'email', key: 'email' },
          { label: '類別', get: (r) => REPORT[r.kind] ?? r.kind },
          { label: '內容', key: 'text' },
          { label: '頁面', key: 'page' },
          { label: '裝置', key: 'device' },
          { label: '狀態', get: (r) => (r.status === 'done' ? '已處理' : '未處理') }
        ]
      }
    }
  },
  {
    key: 'logs',
    label: '操作紀錄',
    hint: '最近 1000 筆：時間、誰、做了什麼、對象、說明',
    async rows() {
      return {
        rows: await listAdminLogs(1000),
        columns: [
          { label: '時間', key: 'at' },
          { label: 'email', key: 'email' },
          { label: '動作', get: (r) => LOG_ACTIONS[r.action] ?? r.action },
          { label: '對象', key: 'target' },
          { label: '說明', key: 'detail' }
        ]
      }
    }
  },
  {
    key: 'views',
    label: '每日瀏覽次數',
    hint: '每一天打開網站的次數',
    async rows() {
      return {
        rows: views.value,
        columns: [
          { label: '日期', get: (v) => `${v.day.slice(0, 4)}-${v.day.slice(4, 6)}-${v.day.slice(6)}` },
          { label: '瀏覽次數', key: 'n' }
        ]
      }
    }
  }
]
async function exportCsv(x) {
  exporting.value = x.key
  try {
    const { rows, columns } = await x.rows()
    downloadCsv(`科網_${x.label}_${todayStamp()}.csv`, toCsv(rows, columns))
    logAction('data.export', x.label, `${rows.length} 筆`)
    notify(`已匯出${x.label}（${rows.length} 筆）`)
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    exporting.value = ''
  }
}
</script>

<template>
  <section aria-label="數據">
    <!-- 先講結論：現在幾個人在看、今天和累計瀏覽 -->
    <div class="kpis">
      <div class="kpi">
        <p class="kpi-label"><span class="dot" aria-hidden="true" />現在在線</p>
        <p class="kpi-num num">{{ live ? live.total : '—' }}<span class="unit">人</span></p>
        <p class="kpi-sub">{{ live ? `登入 ${live.signedIn}・訪客 ${live.total - live.signedIn}` : '讀不到即時人數' }}</p>
      </div>
      <div class="kpi">
        <p class="kpi-label">今天瀏覽</p>
        <p class="kpi-num num">{{ loading ? '…' : todayViews }}<span class="unit">次</span></p>
        <p class="kpi-sub">最近 7 天平均每天 {{ avg7 }} 次</p>
      </div>
      <div class="kpi">
        <p class="kpi-label">累計瀏覽</p>
        <p class="kpi-num num">{{ loading ? '…' : totalViews.toLocaleString() }}<span class="unit">次</span></p>
        <p class="kpi-sub">{{ views.length ? `從 ${Number(views[0].day.slice(4, 6))}/${Number(views[0].day.slice(6))} 開始記` : '還沒有紀錄' }}</p>
      </div>
    </div>

    <h3 class="section-title">最近 14 天瀏覽次數</h3>
    <div class="bars" role="img" :aria-label="`最近 14 天瀏覽次數，今天 ${todayViews} 次`">
      <div v-for="d in last14" :key="d.key" class="bar-col" :class="{ today: d.today }" :title="`${d.label}：${d.n} 次`">
        <span class="bar-n num">{{ d.n || '' }}</span>
        <span class="bar" :style="{ height: `${Math.max(2, (d.n / maxDay) * 100)}%` }" />
        <span class="bar-day num">{{ d.today ? '今天' : d.label }}</span>
      </div>
    </div>
    <p class="muted foot">同一個分頁換頁、重新整理只算一次；訪客也算。即時人數是最近 3 分鐘有開著網站的分頁，每 30 秒更新。本機和預覽網址不記。</p>

    <h3 class="section-title">用戶</h3>
    <ul class="stat-list">
      <li><span>登入過</span><b class="num">{{ users.length }}</b></li>
      <li><span>最近 7 天上線</span><b class="num">{{ activeWeek }}</b></li>
      <li><span>最近 7 天新帳號</span><b class="num">{{ newWeek }}</b></li>
      <li><span>學生・科幹・管理員</span><b class="num">{{ roleCount.student }}・{{ roleCount.officer }}・{{ roleCount.admin }}</b></li>
      <li><span>封鎖中</span><b class="num">{{ bannedCount }}</b></li>
    </ul>

    <h3 class="section-title">待處理</h3>
    <ul class="stat-list">
      <li><span>功能回報</span><b class="num">{{ open.reports ? `${open.reports.open} 則未處理／共 ${open.reports.all}` : '—' }}</b></li>
      <li><span>資安回報</span><b class="num">{{ open.securityReports ? `${open.securityReports.open} 則未處理／共 ${open.securityReports.all}` : '—' }}</b></li>
      <li><span>想對科學會說的話</span><b class="num">{{ open.councilMessages ? `${open.councilMessages.open} 則未處理／共 ${open.councilMessages.all}` : '—' }}</b></li>
    </ul>

    <h3 class="section-title">疊大樓</h3>
    <ul class="stat-list">
      <li><span>今天上傳到班級排行</span><b class="num">{{ tower ? `${tower.length} 人` : '—' }}</b></li>
      <li><span>點擊紀錄對不上</span><b class="num">{{ tower ? `${badTower.length} 人` : '—' }}</b></li>
    </ul>
    <ul v-if="badTower.length" class="admin-list">
      <li v-for="p in badTower" :key="p.uid" class="admin-item">
        <div class="admin-main">
          <p class="admin-title">{{ p.name }}</p>
          <p class="admin-meta num">{{ p.className }}・{{ p.floors }} 層・{{ p.email }}</p>
        </div>
        <button type="button" class="btn btn--sm btn--ghost" :disabled="!!removing" @click="removeTower(p)">{{ removing === p.uid ? '移除中…' : '移除' }}</button>
      </li>
    </ul>
    <p class="muted foot">用每次點擊的時間重算層數，跟上傳的不一樣就列在上面，移除會從班級總和扣掉。寫程式代打的查不出來，所以每人最多只算 100 層。</p>

    <h3 class="section-title">匯出 CSV</h3>
    <p class="muted foot">用 Excel 或 Google 試算表打開。名單和回報有個資，下載後請小心保管；每次匯出都會記在操作紀錄。</p>
    <ul class="admin-list">
      <li v-for="x in EXPORTS" :key="x.key" class="admin-item">
        <div class="admin-main">
          <p class="admin-title">{{ x.label }}</p>
          <p class="admin-meta">{{ x.hint }}</p>
        </div>
        <button type="button" class="btn btn--sm btn--ghost" :disabled="!!exporting || loading" @click="exportCsv(x)">{{ exporting === x.key ? '匯出中…' : '下載' }}</button>
      </li>
    </ul>

    <div class="refresh">
      <button type="button" class="btn btn--sm btn--plain" :disabled="loading" @click="load">{{ loading ? '讀取中…' : '重新整理' }}</button>
    </div>
  </section>
</template>

<style scoped>
.kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 24px;
  border-top: 2px solid var(--ink);
}
.kpi {
  padding: 14px 0 18px;
}
.kpi-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--ink-2);
}
.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--brand);
  animation: blink 2s var(--ease-out, ease) infinite;
}
@keyframes blink {
  50% {
    opacity: 0.3;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dot {
    animation: none;
  }
}
.kpi-num {
  margin: 4px 0 2px;
  font-size: clamp(2rem, 5vw, 3rem);
  font-weight: 800;
  line-height: 1;
}
.unit {
  margin-left: 6px;
  font-size: 0.9375rem;
  font-weight: 700;
}
.kpi-sub {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.section-title {
  margin: 28px 0 10px;
}
.bars {
  display: grid;
  grid-template-columns: repeat(14, minmax(0, 1fr));
  align-items: end;
  gap: 6px;
  height: 180px;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--line);
}
.bar-col {
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100%;
  justify-items: center;
  align-items: end;
  gap: 4px;
}
.bar {
  align-self: end;
  width: 100%;
  max-width: 28px;
  border-radius: 6px 6px 2px 2px;
  background: var(--line-strong);
  transition: height var(--dur-2, 0.3s) var(--ease-out, ease);
}
.today .bar {
  background: var(--brand);
}
.bar-n {
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.today .bar-n,
.today .bar-day {
  color: var(--brand);
  font-weight: 700;
}
.bar-day {
  font-size: 0.6875rem;
  color: var(--ink-3);
  white-space: nowrap;
}
.foot {
  margin-top: 8px;
  font-size: 0.8125rem;
}
.stat-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line);
}
.stat-list li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.stat-list b {
  font-weight: 800;
}
.refresh {
  margin-top: 20px;
}
@media (max-width: 559.98px) {
  .kpis {
    grid-template-columns: 1fr 1fr;
  }
  .kpi:first-child {
    grid-column: 1 / -1;
  }
  .bar-day {
    font-size: 0.5625rem;
  }
  .bar-col:nth-child(odd):not(.today) .bar-day {
    visibility: hidden;
  }
}
</style>
