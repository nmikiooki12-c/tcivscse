<script setup>
// 科幹登入頁（/login）。網站上暫時不放登入入口，一般同學不需要登入；
// 科幹要編輯內容時直接打開 /admin，沒登入會被帶到這裡。
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import { useAuth, signIn, signOut } from '@/stores/auth'
import { SCHOOL_DOMAIN } from '@/constants/school'

const route = useRoute()
const router = useRouter()
const { state, isAvailable, isSignedIn, isOfficer } = useAuth()

// 登入成功、而且是科幹以上，就回到原本要去的頁面（預設後台）
watch(
  isOfficer,
  (ok) => {
    // 登入後回到原本要去的頁面；只接受站內路徑（/ 開頭、不是 // 開頭），避免被帶去別的網站
    const next = route.query.next
    const safe = typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : '/admin'
    if (ok) router.replace(safe)
  },
  { immediate: true }
)
</script>

<template>
  <main class="page">
    <PageHero title="科幹登入" eyebrow="台中高工資訊科／後台">
      <p class="hero-lead">只有科幹和管理員需要登入。用 @{{ SCHOOL_DOMAIN }} 學校帳號。</p>
    </PageHero>
    <div class="sheet">
      <section class="section login">
        <div class="section-head"><h2 class="section-title">{{ isSignedIn ? '已登入' : '登入' }}</h2></div>
        <template v-if="isSignedIn">
          <p class="who">{{ state.user.displayName }}<span class="muted">・{{ state.user.email }}</span></p>
          <p v-if="!isOfficer && state.role" class="notice">這個帳號沒有後台權限。需要的話請管理員在後台「權限」分頁幫你設定。</p>
          <div class="actions">
            <button class="btn btn--plain" @click="signOut">登出</button>
          </div>
        </template>
        <template v-else>
          <p v-if="!isAvailable" class="notice">登入功能尚未設定（缺少 Firebase 設定）。</p>
          <p v-if="state.error" class="notice" role="alert">{{ state.error }}</p>
          <div class="actions">
            <button class="btn" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
              {{ state.busy ? '登入中…' : '用 Google 登入' }}
            </button>
          </div>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.login {
  max-width: 560px;
}
.who {
  margin-top: 16px;
  font-weight: 700;
}
.who .muted {
  font-weight: 400;
}
.notice {
  margin-top: 14px;
}
.actions {
  margin-top: 20px;
}
</style>
