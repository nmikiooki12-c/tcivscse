<script setup>
// 學生名單（只有 admin 看得到；規則也只允許 admin 列出所有使用者）。
// 列出登入過本站的人：先看總數和各班人數，點班級篩選，也可以用名字或 email 找。
import { computed, inject, onMounted, ref } from 'vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { listAllUsers, listBetaBlocked, errorMessage } from '@/stores/admin'
import { classOfUser, isStaffEmail } from '@/utils/studentClass'
import { betaBlock, BLOCK_REASON } from '@/utils/betaAccess'
import { BETA } from '@/constants/beta'

const notify = inject('notify')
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
const blockedOnly = ref([])

async function load() {
  loading.value = true
  try {
    const [list, tried] = await Promise.all([listAllUsers(), BETA.CSE_ONLY ? listBetaBlocked() : []])
    const triedAt = Object.fromEntries(tried.map((t) => [t.uid, t.at]))
    people.value = list.map((u) => ({ ...u, ...describe(u), block: betaBlock(u.email, u), triedAt: triedAt[u.uid] ?? null }))
    const known = new Set(list.map((u) => u.uid))
    blockedOnly.value = tried
      .filter((t) => !known.has(t.uid))
      .map((t) => ({
        uid: t.uid,
        email: t.email,
        displayName: t.email.split('@')[0],
        photo: '',
        role: 'student',
        createdAt: null,
        ...describe(t),
        block: t.reason,
        triedAt: t.at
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
const blockedList = computed(() => [...people.value.filter((p) => p.block), ...blockedOnly.value])

const cls = ref('') // '' = 全部
const keyword = ref('')
const shown = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  const rank = (c) => (c === OTHER ? 99 : c === TEACHER ? 50 : CLASS_ORDER.indexOf(c))
  const base = cls.value === BLOCKED ? blockedList.value : people.value
  return base
    .filter((p) => !cls.value || cls.value === BLOCKED || p.cls === cls.value)
    .filter((p) => !k || p.email.toLowerCase().includes(k) || p.displayName.toLowerCase().includes(k))
    .sort((a, b) => rank(a.cls) - rank(b.cls) || a.email.localeCompare(b.email))
})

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
    </div>

    <div class="tools">
      <input v-model="keyword" class="input" type="search" placeholder="用名字或 email 找" aria-label="用名字或 email 找" />
      <button type="button" class="btn btn--sm btn--plain" :disabled="loading" @click="load">{{ loading ? '讀取中…' : '重新整理' }}</button>
    </div>

    <p v-if="!loading && !shown.length" class="empty">{{ people.length ? '沒有符合的人' : '還沒有人登入過' }}</p>
    <ul v-else class="admin-list">
      <li v-for="p in shown" :key="p.uid" class="admin-item person">
        <UserAvatar :photo="p.photo" :name="p.displayName" :size="36" />
        <div class="admin-main">
          <p class="admin-title">{{ p.displayName }}<span v-if="p.role !== 'student'" class="role">{{ ROLE_NAME[p.role] }}</span></p>
          <p class="admin-meta">
            <span>{{ p.email }}</span>
            <span v-if="p.block">{{ BLOCK_REASON[p.block] }}<template v-if="p.triedAt">・{{ fmt(p.triedAt) }} 試過登入</template></span>
          </p>
        </div>
        <span class="cls">{{ p.cls === TEACHER ? p.who : p.cls }}<template v-if="p.who && p.cls !== TEACHER"> {{ p.who }}</template></span>
        <span class="since num" :title="'第一次登入'">{{ fmt(p.createdAt) }}</span>
      </li>
    </ul>
    <p v-if="loadedAt" class="foot muted">「日期」是第一次登入的那天。名單在打開這頁時讀取，有新同學登入請按「重新整理」。</p>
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
.cls {
  flex: none;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.since {
  flex: none;
  width: 6.5em;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
@media (max-width: 559.98px) {
  .since {
    display: none;
  }
}
.foot {
  margin-top: 12px;
  font-size: 0.8125rem;
}
</style>
