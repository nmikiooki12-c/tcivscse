<script setup>
// 學生名單（只有 admin 看得到；規則也只允許 admin 列出所有使用者）。
// 列出登入過本站的人：先看總數和各班人數，點班級篩選，也可以用名字或 email 找。
// 每個人可以封鎖／解封（access/{uid}，正式開放後也有效）；內測被擋的人可以個別「允許使用」。
import { seenText } from '@/utils/lastSeen'
import { computed, inject, onMounted, ref } from 'vue'
import { useAuth } from '@/stores/auth'
import UserAvatar from '@/components/UserAvatar.vue'
import AdminUserDetail from './AdminUserDetail.vue'
import { listAllUsers, listBetaBlocked, listAccess, setAccess, clearAccess, batchAccess, batchRole, errorMessage } from '@/stores/admin'
import { BAN_LENGTHS, effectiveAccess } from '@/constants/access'
import { classOfUser, isStaffEmail } from '@/utils/studentClass'
import { betaBlock, BLOCK_REASON } from '@/utils/betaAccess'
import { BETA } from '@/constants/beta'

const notify = inject('notify')
const { state: authState } = useAuth()
const ROLE_NAME = { student: '學生', officer: '科幹', admin: '管理員' }
// 班級的排列順序；看不出班級的（老師、其他科）放最後
const CLASS_ORDER = ['資訊一甲', '資訊一乙', '資訊二甲', '資訊二乙', '資訊三甲', '資訊三乙']
const TEACHER = '老師'
const OTHER = '其他'
// 老師格式的帳號（不是 u＋數字開頭）而且選了是哪位老師 → 老師；學生顯示班級和座號
function describe(u) {
  if (isStaffEmail(u.email)) {
    if (u.teacher && u.teacher !== 'none') return { cls: TEACHER, who: `${u.teacher}老師` }
    return { cls: OTHER, who: '' }
  }
  const c = classOfUser(u.email, u.classCode)
  return c ? { cls: c.name, who: c.seat ? `${c.seat} 號` : '' } : { cls: OTHER, who: '' }
}

const people = ref([])
const loading = ref(true)
const loadedAt = ref(null)
// 內測被擋（src/utils/betaAccess.js）：登入過但現在不能用的人，加上名單確定後才來、還沒有帳號資料的人（betaBlocked 記的）
const BLOCKED = '內測被擋'
const BANNED = '已封鎖'
const blockedOnly = ref([])
const access = ref({}) // uid → { state, email, note, at }

async function load() {
  loading.value = true
  try {
    const [list, tried, acc] = await Promise.all([listAllUsers(), BETA.CSE_ONLY ? listBetaBlocked() : [], listAccess()])
    access.value = Object.fromEntries(acc.map((a) => [a.uid, a]))
    const accessOf = (uid) => access.value[uid]?.state ?? ''
    const triedAt = Object.fromEntries(tried.map((t) => [t.uid, t.at]))
    people.value = list.map((u) => ({ ...u, ...describe(u), block: betaBlock(u.email, u, accessOf(u.uid)), triedAt: triedAt[u.uid] ?? null }))
    const known = new Set(list.map((u) => u.uid))
    // 沒有帳號資料的人：內測被擋時網站記的（betaBlocked），以及被封鎖、被允許但還沒建立帳號的（access）
    const extra = [
      ...tried.map((t) => ({ uid: t.uid, email: t.email, reason: t.reason, at: t.at })),
      ...acc.map((a) => ({ uid: a.uid, email: a.email, reason: '', at: null }))
    ]
    const seen = new Set()
    blockedOnly.value = extra
      .filter((t) => !known.has(t.uid) && !seen.has(t.uid) && seen.add(t.uid))
      .map((t) => ({
        uid: t.uid,
        email: t.email,
        displayName: t.email.split('@')[0],
        photo: '',
        role: 'student',
        createdAt: null,
        ...describe(t),
        block: BETA.CSE_ONLY && !['allowed', 'teacher'].includes(accessOf(t.uid)) ? t.reason || 'other' : false,
        reason: t.reason,
        triedAt: t.at,
        noAccount: true
      }))
    loadedAt.value = new Date()
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    loading.value = false
  }
}
onMounted(load)

const counts = computed(() => {
  const map = Object.fromEntries([...CLASS_ORDER, TEACHER, OTHER].map((c) => [c, 0]))
  for (const p of people.value) map[p.cls]++
  return map
})
const deptCount = computed(() => people.value.length - counts.value[OTHER] - counts.value[TEACHER])
const everyone = computed(() => [...people.value, ...blockedOnly.value])
const blockedList = computed(() => everyone.value.filter((p) => p.block && stateOf(p) !== 'banned'))
const bannedList = computed(() => everyone.value.filter((p) => stateOf(p) === 'banned'))
const stateOf = (p) => effectiveAccess(access.value[p.uid])

// 封鎖／解封／允許：寫 access/{uid}（規則只讓 admin 寫、不能動自己）
const working = ref('')
async function change(p, next) {
  const name = p.displayName || p.email
  if (next === 'banned' && !confirm(`封鎖 ${name}（${p.email}）？\n封鎖後他會馬上被登出，不能再登入，直到你解封。`)) return
  if (next === 'teacher' && !confirm(`認證 ${name}（${p.email}）是資訊科老師？\n認證後他看得到科費收支。`)) return
  working.value = p.uid
  try {
    if (next) await setAccess(p.uid, p.email, next)
    else await clearAccess(p.uid, p.email)
    if (next) access.value = { ...access.value, [p.uid]: { state: next, email: p.email, note: '', at: new Date() } }
    else {
      const { [p.uid]: _, ...rest } = access.value
      access.value = rest
    }
    // 內測被擋的狀態跟著重算（允許使用 = 不受內測限制）
    people.value = people.value.map((x) => (x.uid === p.uid ? { ...x, block: betaBlock(x.email, x, next || '') } : x))
    blockedOnly.value = blockedOnly.value.map((x) =>
      x.uid === p.uid ? { ...x, block: BETA.CSE_ONLY && !['allowed', 'teacher'].includes(next) ? x.reason || 'other' : false } : x
    )
    notify(
      next === 'banned' ? `已封鎖 ${name}` : next === 'allowed' ? `已允許 ${name} 使用` : next === 'teacher' ? `已認證 ${name} 是資訊科老師` : `已恢復 ${name} 的一般狀態`
    )
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    working.value = ''
  }
}

const cls = ref('') // '' = 全部
const keyword = ref('')
const shown = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  const rank = (c) => (c === OTHER ? 99 : c === TEACHER ? 50 : CLASS_ORDER.indexOf(c))
  const base = cls.value === BLOCKED ? blockedList.value : cls.value === BANNED ? bannedList.value : people.value
  return base
    .filter((p) => !cls.value || cls.value === BLOCKED || cls.value === BANNED || p.cls === cls.value)
    .filter((p) => !k || p.email.toLowerCase().includes(k) || p.displayName.toLowerCase().includes(k))
    .sort((a, b) => rank(a.cls) - rank(b.cls) || a.email.localeCompare(b.email))
})

// ---------- 用戶詳情（點一個人打開） ----------
const detailOf = ref(null)
function openDetail(p) {
  if (selecting.value) return togglePick(p)
  detailOf.value = p
}
function onChanged(patch) {
  const { uid, access: acc, ...rest } = patch
  if ('access' in patch) {
    if (acc) access.value = { ...access.value, [uid]: { ...acc, email: detailOf.value?.email ?? '' } }
    else {
      const { [uid]: _, ...others } = access.value
      access.value = others
    }
  }
  people.value = people.value.map((x) => (x.uid === uid ? { ...x, ...rest, block: betaBlock(x.email, { ...x, ...rest }, stateOf(x)) } : x))
  if (detailOf.value?.uid === uid) detailOf.value = { ...detailOf.value, ...rest }
}
function onDeleted(uid) {
  people.value = people.value.filter((x) => x.uid !== uid)
  detailOf.value = null
}

// ---------- 批次操作（勾選多人） ----------
const selecting = ref(false)
const picked = ref(new Set())
const batchDo = ref('banned')
const batchDays = ref(0)
const BATCH_ACTIONS = [
  { value: 'banned', label: '封鎖' },
  { value: 'allowed', label: '允許使用' },
  { value: 'clear', label: '恢復一般狀態' },
  { value: 'officer', label: '改成科幹' },
  { value: 'student', label: '改成學生' }
]
function togglePick(p) {
  if (p.uid === authState.user?.uid) return
  const next = new Set(picked.value)
  next.has(p.uid) ? next.delete(p.uid) : next.add(p.uid)
  picked.value = next
}
function pickAll() {
  const mine = authState.user?.uid
  const all = shown.value.filter((p) => p.uid !== mine).map((p) => p.uid)
  picked.value = picked.value.size === all.length ? new Set() : new Set(all)
}
function stopSelecting() {
  selecting.value = false
  picked.value = new Set()
}
const pickedList = computed(() => everyone.value.filter((p) => picked.value.has(p.uid)))
async function runBatch() {
  const list = pickedList.value
  if (!list.length) return
  const act = BATCH_ACTIONS.find((a) => a.value === batchDo.value)
  const len = BAN_LENGTHS.find((b) => b.days === Number(batchDays.value))
  const end = batchDo.value === 'banned' && len?.days ? new Date(Date.now() + len.days * 86400000) : null
  const names = list.slice(0, 5).map((p) => p.displayName || p.email).join('、') + (list.length > 5 ? ` 等 ${list.length} 人` : '')
  if (!confirm(`對 ${list.length} 個人「${act.label}${batchDo.value === 'banned' ? `（${len.label}）` : ''}」？\n${names}`)) return
  working.value = 'batch'
  try {
    let n = 0
    if (['banned', 'allowed', 'clear'].includes(batchDo.value)) {
      const st = batchDo.value === 'clear' ? '' : batchDo.value
      n = await batchAccess(list, st, end)
      const next = { ...access.value }
      for (const p of list) {
        if (st) next[p.uid] = { state: st, email: p.email, until: end, at: new Date() }
        else delete next[p.uid]
      }
      access.value = next
    } else {
      n = await batchRole(list, batchDo.value)
      people.value = people.value.map((x) => (picked.value.has(x.uid) && x.uid !== authState.user?.uid ? { ...x, role: batchDo.value } : x))
    }
    people.value = people.value.map((x) => ({ ...x, block: betaBlock(x.email, x, stateOf(x)) }))
    notify(`已對 ${n} 個人${act.label}`)
    stopSelecting()
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    working.value = ''
  }
}

const fmt = (d) => (d ? `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}` : '—')
</script>

<template>
  <section aria-label="學生名單">
    <!-- 先講結論：幾個人登入過 -->
    <div class="summary">
      <p class="big num">{{ loading ? '…' : people.length }}<span class="unit">人登入過</span></p>
      <p class="muted">資訊科同學 {{ deptCount }} 人・老師 {{ counts[TEACHER] }} 人・其他 {{ counts[OTHER] }} 人（其他科、職員或看不出班級的帳號）</p>
    </div>

    <!-- 各班人數，點了只看那一班 -->
    <div class="chips class-chips" role="group" aria-label="依班級篩選">
      <button type="button" class="chip" :aria-pressed="!cls" @click="cls = ''">全部 <span class="num">{{ people.length }}</span></button>
      <button
        v-for="c in [...CLASS_ORDER, TEACHER, OTHER]"
        :key="c"
        type="button"
        class="chip"
        :aria-pressed="cls === c"
        :disabled="!counts[c]"
        @click="cls = cls === c ? '' : c"
      >
        {{ c.replace('資訊', '') }} <span class="num">{{ counts[c] }}</span>
      </button>
      <button
        v-if="BETA.CSE_ONLY"
        type="button"
        class="chip"
        :aria-pressed="cls === BLOCKED"
        :disabled="!blockedList.length"
        @click="cls = cls === BLOCKED ? '' : BLOCKED"
      >
        {{ BLOCKED }} <span class="num">{{ blockedList.length }}</span>
      </button>
      <button
        type="button"
        class="chip"
        :aria-pressed="cls === BANNED"
        :disabled="!bannedList.length"
        @click="cls = cls === BANNED ? '' : BANNED"
      >
        {{ BANNED }} <span class="num">{{ bannedList.length }}</span>
      </button>
    </div>

    <div class="tools">
      <input v-model="keyword" class="input" type="search" placeholder="用名字或 email 找" aria-label="用名字或 email 找" />
      <button :aria-busy="loading" type="button" class="btn btn--sm btn--plain" :disabled="loading" @click="load">{{ loading ? '讀取中…' : '重新整理' }}</button>
      <button v-if="!selecting" type="button" class="btn btn--sm btn--ghost" :disabled="loading || !people.length" @click="selecting = true">選取多人</button>
      <button v-else type="button" class="btn btn--sm btn--plain" @click="pickAll">{{ picked.size && picked.size >= shown.filter((p) => p.uid !== authState.user?.uid).length ? '全部取消' : '全選這些人' }}</button>
    </div>
    <p v-if="!selecting && people.length" class="muted tip">點名字看詳細資料、改身分和分頁權限、限時封鎖或清除帳號。</p>

    <p v-if="!loading && !shown.length" class="empty">{{ people.length ? '沒有符合的人' : '還沒有人登入過' }}</p>
    <ul v-else class="admin-list">
      <li v-for="p in shown" :key="p.uid" class="admin-item person" :class="{ picked: picked.has(p.uid) }">
        <input
          v-if="selecting"
          type="checkbox"
          class="pick-box"
          :checked="picked.has(p.uid)"
          :disabled="p.uid === authState.user?.uid"
          :aria-label="`選取 ${p.displayName || p.email}`"
          @change="togglePick(p)"
        />
        <UserAvatar :photo="p.photo" :google-photo="p.googlePhoto" :name="p.displayName" :size="36" />
        <div class="admin-main open-detail" role="button" tabindex="0" @click="openDetail(p)" @keydown.enter.prevent="openDetail(p)">
          <p class="admin-title">{{ p.displayName }}<span v-if="p.role !== 'student'" class="role">{{ ROLE_NAME[p.role] }}</span></p>
          <p class="admin-meta">
            <span>{{ p.email }}</span>
            <span v-if="stateOf(p) === 'banned'" class="state">{{ access[p.uid]?.until ? `封鎖到 ${fmt(access[p.uid].until)}` : '已封鎖' }}</span>
            <span v-else-if="stateOf(p) === 'allowed'" class="state">已允許使用</span>
            <span v-else-if="stateOf(p) === 'teacher'" class="state">已認證老師</span>
            <span v-if="p.block && stateOf(p) !== 'banned'">{{ BLOCK_REASON[p.block] }}<template v-if="p.triedAt">・{{ fmt(p.triedAt) }} 試過登入</template></span>
          </p>
        </div>
        <span class="cls">{{ p.cls === TEACHER ? p.who : p.cls }}<template v-if="p.who && p.cls !== TEACHER"> {{ p.who }}</template></span>
        <span class="since num" title="最後上線">{{ p.lastSeen || p.createdAt ? seenText(p.lastSeen) : '' }}</span>
        <div v-if="p.uid !== authState.user?.uid && !selecting" class="admin-actions">
          <template v-if="stateOf(p) === 'banned'">
            <button type="button" class="btn btn--sm btn--plain" :disabled="working === p.uid" @click="change(p, '')">解封</button>
          </template>
          <template v-else>
            <!-- 老師格式的帳號：管理員認證過才看得到科費（老師自己選名字不算數） -->
            <template v-if="isStaffEmail(p.email)">
              <button v-if="stateOf(p) === 'teacher'" type="button" class="btn btn--sm btn--plain" :disabled="working === p.uid" @click="change(p, '')">取消認證</button>
              <button v-else type="button" class="btn btn--sm btn--ghost" :disabled="working === p.uid" @click="change(p, 'teacher')">認證老師</button>
            </template>
            <button v-if="p.block && stateOf(p) !== 'teacher'" type="button" class="btn btn--sm btn--ghost" :disabled="working === p.uid" @click="change(p, 'allowed')">允許使用</button>
            <button v-else-if="stateOf(p) === 'allowed'" type="button" class="btn btn--sm btn--plain" :disabled="working === p.uid" @click="change(p, '')">取消允許</button>
            <button type="button" class="btn btn--sm btn--plain" :disabled="working === p.uid" @click="change(p, 'banned')">封鎖</button>
          </template>
        </div>
      </li>
    </ul>
    <!-- 批次操作：選取多人時固定在下面 -->
    <div v-if="selecting" class="batch glass" role="region" aria-label="批次操作">
      <p class="batch-count"><b class="num">{{ picked.size }}</b> 人已選</p>
      <select v-model="batchDo" class="input select" aria-label="要做什麼">
        <option v-for="a in BATCH_ACTIONS" :key="a.value" :value="a.value">{{ a.label }}</option>
      </select>
      <select v-if="batchDo === 'banned'" v-model="batchDays" class="input select" aria-label="封鎖多久">
        <option v-for="b in BAN_LENGTHS" :key="b.days" :value="b.days">{{ b.label }}</option>
      </select>
      <button type="button" class="btn btn--sm" :disabled="!picked.size || working === 'batch'" @click="runBatch">{{ working === 'batch' ? '處理中…' : '套用' }}</button>
      <button type="button" class="btn btn--sm btn--plain" @click="stopSelecting">取消</button>
    </div>

    <AdminUserDetail :open="!!detailOf" :person="detailOf" @close="detailOf = null" @changed="onChanged" @deleted="onDeleted" />

    <p v-if="loadedAt" class="foot muted">「日期」是第一次登入的那天。名單在打開這頁時讀取，有新同學登入請按「重新整理」。</p>
    <p v-if="loadedAt" class="foot muted">「封鎖」的帳號不管是什麼身分都不能用，會馬上被登出，登入時看到封鎖說明和聯絡信箱；按「解封」就恢復。正式開放後也一樣有效。</p>
    <p v-if="loadedAt && BETA.CSE_ONLY" class="foot muted">「允許使用」讓內測被擋的人（例如其他科）個別可以用，不會多給任何權限。</p>
    <p v-if="loadedAt && BETA.CSE_ONLY" class="foot muted">「內測被擋」是內部測試期間不能用的帳號：其他科、選了「不是老師」的老師帳號，以及名單確定（{{ fmt(BETA.MEMBERS_UNTIL) }} 18:40）後才第一次登入的人。正式開放後這一格會消失。</p>
  </section>
</template>

<style scoped>
.summary {
  margin-bottom: 16px;
}
.big {
  margin: 0;
  font-size: clamp(2.5rem, 6vw, 3.5rem);
  font-weight: 800;
  line-height: 1;
}
.unit {
  margin-left: 8px;
  font-size: 1rem;
  font-weight: 700;
}
.class-chips {
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.chip:disabled {
  opacity: 0.4;
}
.tools {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: 8px;
}
.tools .input {
  flex: 1 1 auto;
  max-width: 360px;
}
.person {
  flex-wrap: nowrap;
}
.person .admin-main {
  flex: 1 1 auto;
}
.role {
  margin-left: 8px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-3);
}
.state {
  color: var(--ink);
  font-weight: 700;
}
.person .admin-actions {
  flex: none;
}
.cls {
  flex: none;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.since {
  flex: none;
  width: 7.5em;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
@media (max-width: 559.98px) {
  .since {
    display: none;
  }
  .person {
    flex-wrap: wrap;
  }
  .person .admin-actions {
    width: 100%;
    padding-left: 52px;
  }
}
.tip {
  margin: 0 0 8px;
  font-size: 0.8125rem;
}
.open-detail {
  cursor: pointer;
  border-radius: 8px;
}
.open-detail:hover .admin-title {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.pick-box {
  flex: none;
  width: 18px;
  height: 18px;
  accent-color: var(--brand);
}
.picked {
  background: var(--brand-soft);
}
.batch {
  position: sticky;
  bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin-top: 16px;
  padding: 10px 14px;
  border-radius: 20px;
}
.batch-count {
  margin-right: auto;
  font-size: 0.875rem;
}
.batch .select {
  width: auto;
  padding-block: 6px;
}
.m-app .batch {
  bottom: calc(96px + env(safe-area-inset-bottom));
}
.foot {
  margin-top: 12px;
  font-size: 0.8125rem;
}
</style>
