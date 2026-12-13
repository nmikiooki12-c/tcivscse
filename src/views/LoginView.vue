<script setup>
// 登入／我的帳號（/login）。右上角的「登入」連到這裡，只收 @tcivs.tc.edu.tw 學校帳號，
// 第一次登入的人身分是「學生」（users/{uid}.role，規則禁止自己改）。
// 登入後：看得出班級的同學，首頁「今天」會照自己班的課表；科幹可以進後台。
// 後台沒登入時也會帶到這裡（網址有 ?next=），登入成功而且是科幹就回到原本要去的頁面。
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import { useAuth, signIn, signOut } from '@/stores/auth'
import { SCHOOL_DOMAIN } from '@/constants/school'
import { studentClassOf } from '@/utils/studentClass'

const route = useRoute()
const router = useRouter()
const { state, isAvailable, isSignedIn, isOfficer } = useAuth()

const ROLE_NAME = { student: '學生', officer: '科幹', admin: '管理員' }
const myClass = computed(() => studentClassOf(state.user?.email))

// 從後台被帶過來的（有 ?next=）：登入成功、而且是科幹以上，就回到原本要去的頁面
watch(
  isOfficer,
  (ok) => {
    const next = route.query.next
    // 只接受站內路徑（/ 開頭、不是 // 開頭），避免被帶去別的網站
    if (ok && typeof next === 'string' && /^\/(?![/\\])/.test(next)) router.replace(next)
  },
  { immediate: true }
)
</script>

<template>
  <main class="page">
    <PageHero :title="isSignedIn ? '我的帳號' : '登入'">
      <p class="hero-lead">
        用 @{{ SCHOOL_DOMAIN }} 學校帳號登入。登入後首頁會照<strong>你們班的課表</strong>顯示現在上什麼，解題系統也是同一個帳號。
      </p>
    </PageHero>
    <div class="sheet">
      <section class="section login">
        <div class="section-head"><h2 class="section-title">{{ isSignedIn ? '已登入' : '用學校帳號登入' }}</h2></div>
        <template v-if="isSignedIn">
          <ul class="entries entries--ruled facts">
            <li class="entry">
              <span class="fact-label">帳號</span>
              <span>{{ state.user.displayName }}<span class="muted">・{{ state.user.email }}</span></span>
            </li>
            <li class="entry">
              <span class="fact-label">班級</span>
              <span v-if="myClass">{{ myClass.name }}<span class="muted">・首頁「今天」會照這班的課表</span></span>
              <span v-else class="muted">從帳號看不出是資訊科哪一班，首頁照一般作息顯示</span>
            </li>
            <li class="entry">
              <span class="fact-label">身分</span>
              <span>{{ ROLE_NAME[state.role] || '讀取中…' }}</span>
            </li>
          </ul>
          <div class="actions">
            <RouterLink v-if="isOfficer" to="/admin" class="btn">進後台</RouterLink>
            <RouterLink to="/sig" class="btn btn--plain">去共學社群</RouterLink>
            <button class="btn btn--plain" @click="signOut">登出</button>
          </div>
          <p v-if="route.query.next && state.role && !isOfficer" class="notice">這個帳號沒有後台權限。需要的話請管理員在後台「權限」分頁幫你設定。</p>
        </template>
        <template v-else>
          <p v-if="!isAvailable" class="notice">登入功能尚未設定（缺少 Firebase 設定）。</p>
          <p v-if="state.error" class="notice" role="alert">{{ state.error }}</p>
          <div class="actions">
            <button class="btn" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
              {{ state.busy ? '登入中…' : '用學校 Google 帳號登入' }}
            </button>
          </div>
          <ul class="points">
            <li>只收 @{{ SCHOOL_DOMAIN }} 的帳號，其他帳號會被自動登出</li>
            <li>不登入也可以看網站；登入只是讓首頁照你們班的課表，以後共學社群也會用到</li>
            <li>會跳出 Google 的小視窗，被擋住的話請允許這個網站開啟彈出視窗</li>
          </ul>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.login {
  max-width: 640px;
}
.facts {
  margin-top: 8px;
}
.facts .entry {
  display: grid;
  grid-template-columns: 4em minmax(0, 1fr);
  gap: 12px;
  align-items: baseline;
}
.fact-label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}
.muted {
  color: var(--ink-3);
  font-weight: 400;
}
.notice {
  margin-top: 14px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}
.points {
  margin-top: 24px;
  padding-left: 1.2em;
  color: var(--ink-2);
  font-size: 0.9375rem;
  display: grid;
  gap: 4px;
}
</style>
