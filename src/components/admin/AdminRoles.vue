<script setup>
// 權限頁（只有 admin 看得到；規則也只允許 admin 列出使用者、改別人的 role）
import { ref, computed, inject, onMounted } from 'vue'
import { useAuth } from '@/stores/auth'
import { findUserByEmail, listStaff, listAdminNotes, setUserRole, errorMessage } from '@/stores/admin'
import { SCHOOL_DOMAIN } from '@/constants/school'
import { permsText } from '@/constants/perms'
import AdminUserDetail from './AdminUserDetail.vue'

const notify = inject('notify')
const { state } = useAuth()

const ROLES = [
  { value: 'student', label: '學生', hint: '可以看校內公告' },
  { value: 'officer', label: '科幹', hint: '可以進後台編輯內容；管理員可以限制每位科幹能改哪些分頁' },
  { value: 'admin', label: '管理員', hint: '科幹的權限，加上設定其他人的權限' }
]
const roleLabel = (r) => ROLES.find((x) => x.value === r)?.label ?? r

const email = ref('')
const searching = ref(false)
const results = ref(null) // null = 還沒搜尋
const searchError = ref('')

async function search() {
  const q = email.value.trim()
  if (!q) return
  searching.value = true
  searchError.value = ''
  try {
    results.value = await findUserByEmail(q.includes('@') ? q : `${q}@${SCHOOL_DOMAIN}`)
  } catch (err) {
    searchError.value = errorMessage(err)
    results.value = null
  } finally {
    searching.value = false
  }
}

const staff = ref([])
const staffLoading = ref(true)
async function loadStaff() {
  try {
    const [list, notes] = await Promise.all([listStaff(), listAdminNotes()])
    staff.value = list.map((u) => ({ ...u, adminNote: notes[u.uid] ?? '' }))
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    staffLoading.value = false
  }
}
onMounted(loadStaff)

// 管理員只有一位很危險：那個人畢業（學校帳號停用）或帳號出問題，就沒有人能再開權限。
const admins = computed(() => staff.value.filter((u) => u.role === 'admin'))

const saving = ref('')
// 用戶詳情：分頁權限、備註、封鎖都在這裡改
const detailOf = ref(null)
function onChanged(patch) {
  const { uid, access: _a, ...rest } = patch
  staff.value = staff.value.map((u) => (u.uid === uid ? { ...u, ...rest } : u))
  if (detailOf.value?.uid === uid) detailOf.value = { ...detailOf.value, ...rest }
  if (rest.role) loadStaff()
}
async function changeRole(user, role) {
  if (role === user.role) return
  const ok = confirm(`把 ${user.displayName || user.email} 從「${roleLabel(user.role)}」改成「${roleLabel(role)}」？`)
  if (!ok) return
  saving.value = user.uid
  try {
    await setUserRole(user.uid, role, user.email)
    user.role = role
    notify(`已把 ${user.displayName || user.email} 改成${roleLabel(role)}`)
    await loadStaff()
  } catch (err) {
    notify(errorMessage(err))
  } finally {
    saving.value = ''
  }
}
</script>

<template>
  <section aria-label="權限管理">
    <ul class="role-legend list notice">
      <li v-for="r in ROLES" :key="r.value"><strong>{{ r.label }}</strong>：{{ r.hint }}</li>
    </ul>

    <form class="search" role="search" @submit.prevent="search">
      <label class="field grow">
        <span class="field-label">用 email 找使用者</span>
        <input v-model="email" class="input" type="search" :placeholder="`學號或完整 email，例如 s1234567@${SCHOOL_DOMAIN}`" />
        <span class="field-hint">對方要先登入過一次本站，才找得到</span>
      </label>
      <button :aria-busy="searching" class="btn" :disabled="searching || !email.trim()">{{ searching ? '搜尋中…' : '搜尋' }}</button>
    </form>

    <p v-if="searchError" class="form-error" role="alert">{{ searchError }}</p>
    <template v-if="results">
      <p v-if="!results.length" class="empty">找不到這個 email。請確認拼字，或請對方先登入一次。</p>
      <ul v-else class="admin-list results">
        <li v-for="u in results" :key="u.uid" class="admin-item">
          <div class="admin-main">
            <p class="admin-title">{{ u.displayName }}</p>
            <p class="admin-meta">{{ u.email }}</p>
          </div>
          <p v-if="u.uid === state.user?.uid" class="muted self">這是你自己，不能改自己的權限</p>
          <div v-else class="role-pick" role="group" :aria-label="`${u.email} 的權限`">
            <button
              v-for="r in ROLES"
              :key="r.value"
              type="button"
              class="role-btn"
              :aria-pressed="u.role === r.value"
              :disabled="saving === u.uid"
              @click="changeRole(u, r.value)"
            >
              {{ r.label }}
            </button>
          </div>
        </li>
      </ul>
    </template>

    <h2 class="section-title staff-title">目前的科幹和管理員</h2>
    <div v-if="!staffLoading && admins.length < 2" class="admin-warn" role="status">
      <p class="admin-warn-title">目前只有 {{ admins.length }} 位管理員</p>
      <p class="muted">
        建議至少兩位，其中一位最好是老師：學生畢業後學校帳號會停用，到時如果沒有其他管理員，就沒有人能幫下一屆科幹開權限。
        請對方先用學校帳號登入一次本站，再用上面的搜尋把他設成「管理員」。
      </p>
    </div>
    <p v-else-if="!staffLoading" class="muted admin-count">管理員 {{ admins.length }} 位：{{ admins.map((u) => u.displayName || u.email).join('、') }}</p>
    <p v-if="staffLoading" class="empty">載入中…</p>
    <ul v-else class="admin-list">
      <li v-for="u in staff" :key="u.uid" class="admin-item">
        <div class="admin-main">
          <p class="admin-title">{{ u.displayName }}<span v-if="u.uid === state.user?.uid" class="you">你</span></p>
          <p class="admin-meta">
            <span>{{ u.email }}</span>
            <span v-if="u.role === 'officer'" class="perms">可改：{{ permsText(u.perms) }}</span>
            <span v-if="u.adminNote">備註：{{ u.adminNote }}</span>
          </p>
        </div>
        <span class="tag">{{ roleLabel(u.role) }}</span>
        <button v-if="u.uid !== state.user?.uid" type="button" class="btn btn--ghost btn--sm" @click="detailOf = u">{{ u.role === 'officer' ? '分頁權限' : '詳細' }}</button>
        <button
          v-if="u.uid !== state.user?.uid"
          class="btn btn--plain btn--sm"
          :disabled="saving === u.uid"
          @click="changeRole(u, 'student')"
        >
          改回學生
        </button>
      </li>
    </ul>
    <AdminUserDetail :open="!!detailOf" :person="detailOf" @close="detailOf = null" @changed="onChanged" @deleted="detailOf = null; loadStaff()" />
  </section>
</template>

<style scoped>
.role-legend {
  display: grid;
  gap: 4px;
  margin-top: 28px;
}
.search {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
  margin: 24px 0 12px;
}
.search .btn {
  margin-top: 28px;
}
.grow {
  flex: 1 1 320px;
}
.results {
  margin-bottom: 8px;
}
.self {
  font-size: 0.875rem;
}
.role-pick {
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  background: var(--surface-2);
}
.role-btn {
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-size: 0.875rem;
  color: var(--ink-2);
  transition: background 0.2s, color 0.2s;
}
.role-btn[aria-pressed='true'] {
  background: var(--brand-fill);
  color: var(--on-brand);
  font-weight: 700;
}
.staff-title {
  margin: 40px 0 8px;
}
/* 只有一位管理員：粗線開頭的提醒（不用卡片框） */
.admin-warn {
  margin: 8px 0 16px;
  padding: 12px 0;
  border-block: 1px solid var(--line);
}
.admin-warn-title {
  font-weight: 800;
}
.admin-count {
  margin: 4px 0 12px;
  font-size: 0.875rem;
}
.perms {
  color: var(--ink-2);
}
.you {
  margin-left: 8px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand-ink);
  font-size: 0.75rem;
}
</style>
