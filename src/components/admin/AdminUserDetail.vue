<script setup>
// 用戶詳情（後台「學生名單」點一個人、「權限」點一位科幹打開；只有管理員）。
// 一次看完這個人的資料，並在同一個地方改身分、科幹能改的分頁、封鎖（可以限時）、備註，或清除帳號資料。
// 真正的限制都在 firestore.rules：管理員不能動自己、perms 只能是分頁代碼、until 只能配封鎖。
import { computed, inject, reactive, ref, watch } from 'vue'
import EditorDialog from './EditorDialog.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { useAuth } from '@/stores/auth'
import { getUserDetail, setUserRole, setUserPerms, setAdminNote, setAccess, clearAccess, deleteUserData, errorMessage } from '@/stores/admin'
import { PERMS, PERM_KEYS, permsText } from '@/constants/perms'
import { BAN_LENGTHS, effectiveAccess } from '@/constants/access'
import { isStaffEmail } from '@/utils/studentClass'
import { EGGS } from '@/eggs'

const props = defineProps({
  open: { type: Boolean, default: false },
  person: { type: Object, default: null } // { uid, email, displayName, photo, googlePhoto, role, cls, who, noAccount }
})
const emit = defineEmits(['close', 'changed', 'deleted'])
const notify = inject('notify')
const { state: authState } = useAuth()

const ROLES = [
  { value: 'student', label: '學生' },
  { value: 'officer', label: '科幹' },
  { value: 'admin', label: '管理員' }
]
const roleName = (r) => ROLES.find((x) => x.value === r)?.label ?? r

const detail = ref(null)
const loading = ref(false)
const busy = ref(false)
const role = ref('student')
const form = reactive({ allPerms: true, perms: [], note: '', banDays: 0 })
const isSelf = computed(() => props.person?.uid === authState.user?.uid)
const access = computed(() => effectiveAccess(detail.value?.access))
const until = computed(() => (access.value === 'banned' ? detail.value?.access?.until : null))

watch(
  () => [props.open, props.person?.uid],
  async ([open]) => {
    if (!open || !props.person) return
    detail.value = null
    role.value = props.person.role || 'student'
    loading.value = true
    try {
      const d = await getUserDetail(props.person.uid)
      detail.value = d
      form.allPerms = d.perms === null
      form.perms = d.perms ?? [...PERM_KEYS]
      form.note = d.adminNote
      form.banDays = 0
    } catch (err) {
      notify(errorMessage(err))
    } finally {
      loading.value = false
    }
  },
  { immediate: true }
)

// 彩蛋進度：EGGS 的順序，解鎖的排前面
const eggList = computed(() => {
  const got = detail.value?.eggs
  if (!got) return []
  return EGGS.map((e) => ({ ...e, at: got[e.id] ?? null, done: e.id in got })).sort((a, b) => b.done - a.done)
})
const eggCount = computed(() => eggList.value.filter((e) => e.done).length)
const fmtDay = (d) => (d ? `${d.getMonth() + 1}/${d.getDate()}` : '')

const pad = (n) => String(n).padStart(2, '0')
const fmt = (d) => (d ? `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '—')
function ago(d) {
  if (!d) return '還沒有紀錄'
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 60) return `${Math.max(m, 1)} 分鐘前`
  if (m < 1440) return `${Math.round(m / 60)} 小時前`
  return `${Math.round(m / 1440)} 天前`
}
const stateText = computed(() => {
  if (access.value === 'banned') return until.value ? `封鎖到 ${fmt(until.value)}` : '封鎖中（直到解封）'
  if (access.value === 'allowed') return '允許使用（不受內測限制）'
  if (access.value === 'teacher') return '認證過的資訊科老師'
  return '一般'
})

async function run(fn, done) {
  busy.value = true
  try {
    await fn()
    notify(done)
    return true
  } catch (err) {
    notify(errorMessage(err))
    return false
  } finally {
    busy.value = false
  }
}

async function changeRole(next) {
  const p = props.person
  if (next === role.value || isSelf.value || p.noAccount) return
  if (!confirm(`把 ${p.displayName || p.email} 從「${roleName(role.value)}」改成「${roleName(next)}」？`)) return
  if (await run(() => setUserRole(p.uid, next, p.email), `已改成${roleName(next)}`)) {
    role.value = next
    emit('changed', { uid: p.uid, role: next })
  }
}

function togglePerm(key) {
  form.perms = form.perms.includes(key) ? form.perms.filter((k) => k !== key) : [...form.perms, key]
}
async function savePerms() {
  const p = props.person
  const perms = form.allPerms ? null : PERM_KEYS.filter((k) => form.perms.includes(k))
  if (await run(() => setUserPerms(p.uid, perms, p.email, permsText(perms)), '分頁權限已儲存')) {
    detail.value = { ...detail.value, perms }
    emit('changed', { uid: p.uid, perms })
  }
}

async function saveNote() {
  const p = props.person
  if (await run(() => setAdminNote(p.uid, form.note, p.email), '備註已儲存')) {
    detail.value = { ...detail.value, adminNote: form.note.trim() }
    emit('changed', { uid: p.uid, adminNote: form.note.trim() })
  }
}

async function setState(next) {
  const p = props.person
  const name = p.displayName || p.email
  let end = null
  if (next === 'banned') {
    const len = BAN_LENGTHS.find((b) => b.days === Number(form.banDays))
    if (len?.days) end = new Date(Date.now() + len.days * 86400000)
    if (!confirm(`封鎖 ${name}（${p.email}）${end ? `到 ${fmt(end)}` : '，直到你解封'}？\n封鎖後他會馬上被登出，不能再登入。`)) return
  }
  if (next === 'teacher' && !confirm(`認證 ${name} 是資訊科老師？\n認證後他看得到科費收支。`)) return
  const msg = next === 'banned' ? `已封鎖 ${name}` : next === 'allowed' ? `已允許 ${name} 使用` : next === 'teacher' ? `已認證 ${name} 是資訊科老師` : `已恢復 ${name} 的一般狀態`
  const ok = await run(() => (next ? setAccess(p.uid, p.email, next, '', end) : clearAccess(p.uid, p.email)), msg)
  if (ok) {
    const acc = next ? { state: next, until: end, at: new Date() } : null
    detail.value = { ...detail.value, access: acc }
    emit('changed', { uid: p.uid, access: acc })
  }
}

async function wipe() {
  const p = props.person
  const name = p.displayName || p.email
  if (!confirm(`清除 ${name}（${p.email}）的帳號資料？\n會刪掉他的名字、頭像、班級、設定、彩蛋紀錄，刪了無法復原。建議先到「備份」下載一份。`)) return
  if (!confirm('再確認一次：真的要清除嗎？\n他的學校帳號不受影響，之後再登入會變回新的學生帳號。他送過的回報和留言不會刪。')) return
  if (await run(() => deleteUserData(p.uid, p.email), `已清除 ${name} 的帳號資料`)) emit('deleted', p.uid)
}
</script>

<template>
  <EditorDialog :open="open" :title="person ? person.displayName || person.email : '用戶'" :busy="busy" @close="emit('close')">
    <template v-if="person">
      <!-- 先講結論：這個人是誰、現在的狀態 -->
      <div class="who">
        <UserAvatar :photo="person.photo" :google-photo="person.googlePhoto" :name="person.displayName" :size="48" />
        <div class="who-main">
          <p class="who-name">{{ person.displayName || person.email.split('@')[0] }}<span class="who-role">{{ roleName(role) }}</span></p>
          <p class="muted who-mail">{{ person.email }}<template v-if="person.cls">・{{ person.cls }}<template v-if="person.who"> {{ person.who }}</template></template></p>
        </div>
      </div>

      <p v-if="loading" class="empty">讀取中…</p>
      <template v-else-if="detail">
        <dl class="facts">
          <div><dt>帳號狀態</dt><dd :class="{ strong: access }">{{ stateText }}</dd></div>
          <div><dt>最後上線</dt><dd>{{ ago(detail.lastSeen) }}</dd></div>
          <div><dt>第一次登入</dt><dd class="num">{{ fmt(detail.createdAt) }}</dd></div>
          <div><dt>同意條款</dt><dd class="num">{{ fmt(detail.termsAt) }}</dd></div>
          <div><dt>功能回報</dt><dd class="num">{{ detail.reports ?? '—' }} 則</dd></div>
          <div><dt>資安回報</dt><dd class="num">{{ detail.security ?? '—' }} 則</dd></div>
        </dl>

        <!-- 彩蛋進度：一眼看出解了幾個，下面列出每一個 -->
        <section v-if="eggList.length" class="block eggs">
          <h3 class="block-title">彩蛋進度<span class="egg-count num">{{ eggCount }} / {{ EGGS.length }}</span></h3>
          <span class="egg-bar" aria-hidden="true"><span :style="{ width: `${(eggCount / EGGS.length) * 100}%` }" /></span>
          <ul class="egg-list">
            <li v-for="e in eggList" :key="e.id" :class="{ done: e.done }">
              <span class="egg-name">{{ e.name }}</span>
              <span class="egg-at num">{{ e.done ? fmtDay(e.at) || '已解鎖' : '還沒' }}</span>
            </li>
          </ul>
        </section>
        <p v-else-if="detail.eggs === null" class="muted small">讀不到彩蛋紀錄。</p>
        <p v-if="person.noAccount" class="muted small">這個人還沒有帳號資料（沒同意條款或被內測擋下），只能改帳號狀態。</p>
        <p v-if="isSelf" class="muted small">這是你自己：不能改自己的身分、狀態，也不能清除自己。</p>

        <template v-if="!isSelf">
          <!-- 身分 -->
          <section v-if="!person.noAccount" class="block">
            <h3 class="block-title">身分</h3>
            <div class="seg" role="group" aria-label="身分">
              <button v-for="r in ROLES" :key="r.value" type="button" :aria-pressed="role === r.value" :disabled="busy" @click="changeRole(r.value)">{{ r.label }}</button>
            </div>
          </section>

          <!-- 科幹能改的分頁 -->
          <section v-if="role === 'officer'" class="block">
            <h3 class="block-title">能改的後台分頁</h3>
            <p class="muted small">現在：{{ permsText(detail.perms) }}</p>
            <div class="radio-row">
              <label class="check"><input v-model="form.allPerms" type="radio" :value="true" /> 全部分頁</label>
              <label class="check"><input v-model="form.allPerms" type="radio" :value="false" /> 只開放勾選的</label>
            </div>
            <div v-if="!form.allPerms" class="chips perm-chips" role="group" aria-label="勾選能改的分頁">
              <button v-for="p in PERMS" :key="p.key" type="button" class="chip" :aria-pressed="form.perms.includes(p.key)" @click="togglePerm(p.key)">{{ p.label }}</button>
            </div>
            <button type="button" class="btn btn--sm" :disabled="busy" @click="savePerms">儲存分頁權限</button>
          </section>

          <!-- 帳號狀態 -->
          <section class="block">
            <h3 class="block-title">帳號狀態</h3>
            <div v-if="access === 'banned'" class="row">
              <button type="button" class="btn btn--sm btn--ghost" :disabled="busy" @click="setState('')">解封</button>
            </div>
            <template v-else>
              <div class="row">
                <select v-model="form.banDays" class="input select" aria-label="封鎖多久">
                  <option v-for="b in BAN_LENGTHS" :key="b.days" :value="b.days">封鎖 {{ b.label }}</option>
                </select>
                <button type="button" class="btn btn--sm btn--plain" :disabled="busy" @click="setState('banned')">封鎖</button>
              </div>
              <div class="row">
                <button v-if="isStaffEmail(person.email) && access !== 'teacher'" type="button" class="btn btn--sm btn--ghost" :disabled="busy" @click="setState('teacher')">認證老師</button>
                <button v-if="!access" type="button" class="btn btn--sm btn--ghost" :disabled="busy" @click="setState('allowed')">允許使用</button>
                <button v-if="access" type="button" class="btn btn--sm btn--plain" :disabled="busy" @click="setState('')">恢復一般狀態</button>
              </div>
            </template>
          </section>

          <!-- 備註 -->
          <section v-if="!person.noAccount" class="block">
            <h3 class="block-title">管理員備註</h3>
            <textarea v-model="form.note" class="input" rows="2" maxlength="300" placeholder="只有管理員看得到，例如：負責 IG、115 學年度卸任" />
            <button type="button" class="btn btn--sm btn--plain" :disabled="busy || form.note.trim() === detail.adminNote" @click="saveNote">儲存備註</button>
          </section>

          <!-- 清除帳號資料：放最後、分開 -->
          <section v-if="!person.noAccount" class="block danger">
            <h3 class="block-title">清除帳號資料</h3>
            <p class="muted small">畢業或不再使用的帳號：刪掉名字、頭像、班級、設定和彩蛋紀錄。學校帳號不受影響，回報和留言會留著。</p>
            <button type="button" class="btn btn--sm btn--plain" :disabled="busy" @click="wipe">清除這個帳號的資料</button>
          </section>
        </template>
      </template>
    </template>
    <template #actions>
      <button type="button" class="btn btn--plain" :disabled="busy" @click="emit('close')">關閉</button>
    </template>
  </EditorDialog>
</template>

<style scoped>
.who {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
}
.who-main {
  min-width: 0;
}
.who-name {
  font-size: 1.125rem;
  font-weight: 800;
}
.who-role {
  margin-left: 8px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-3);
}
.who-mail {
  font-size: 0.875rem;
  word-break: break-all;
}
.facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0 0 8px;
  border-top: 1px solid var(--line);
}
.facts div {
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.facts dt {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.facts dd {
  margin: 2px 0 0;
  font-weight: 600;
}
.facts dd.strong {
  font-weight: 800;
}
.small {
  font-size: 0.8125rem;
}
.block {
  display: grid;
  gap: 10px;
  justify-items: start;
  margin-top: 20px;
  padding-top: 14px;
  border-top: 2px solid var(--ink);
}
.block-title {
  font-size: 0.9375rem;
  font-weight: 800;
}
.block textarea {
  width: 100%;
}
.eggs {
  justify-items: stretch;
}
.egg-count {
  margin-left: 8px;
  font-weight: 700;
  color: var(--ink-2);
}
.egg-bar {
  display: block;
  height: 4px;
  border-radius: 2px;
  background: var(--line);
  overflow: hidden;
}
.egg-bar span {
  display: block;
  height: 100%;
  background: var(--ink);
}
.egg-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.egg-list li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid var(--line);
  font-size: 0.875rem;
  color: var(--ink-3);
}
.egg-list li.done {
  color: var(--ink);
  font-weight: 700;
}
.egg-at {
  font-weight: 400;
  color: var(--ink-3);
}
.danger {
  border-top-color: var(--line-strong);
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.select {
  width: auto;
  padding-block: 6px;
}
.perm-chips {
  flex-wrap: wrap;
}
.seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--surface-2);
}
.seg button {
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-size: 0.875rem;
  color: var(--ink-2);
  transition: background var(--dur-1, 0.2s), color var(--dur-1, 0.2s);
}
.seg button[aria-pressed='true'] {
  background: var(--brand);
  color: var(--on-brand, #fff);
  font-weight: 700;
}
</style>
