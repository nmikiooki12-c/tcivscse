<script setup>
import { useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { links, settings } from '@/data/mock'
import { useAuth, signIn, signOut } from '@/stores/auth'
import { SCHOOL_DOMAIN } from '@/constants/school'

const route = useRoute()
const { state, isAvailable, isSignedIn, isOfficer } = useAuth()

const ROLE_LABEL = { student: '學生', officer: '科幹', admin: '管理員' }
</script>

<template>
  <main class="page">
    <h1 class="page-title">更多</h1>

    <p v-if="route.query.denied" class="notice denied" role="alert">
      <AppIcon name="lock" :size="18" />
      <span>後台只有科幹和管理員可以進入{{ isSignedIn ? '，你的帳號目前沒有權限。' : '，請先用有權限的帳號登入。' }}</span>
    </p>
    <p v-if="state.error" class="notice denied" role="alert">
      <AppIcon name="lock" :size="18" />
      <span>{{ state.error }}</span>
    </p>

    <!-- 帳號 -->
    <section class="card account">
      <span class="account-icon"><AppIcon name="user" /></span>
      <div class="account-text">
        <template v-if="isSignedIn">
          <p class="account-name">{{ state.user.displayName }}</p>
          <p class="muted small">{{ state.user.email }}<template v-if="state.role">・{{ ROLE_LABEL[state.role] }}</template></p>
        </template>
        <template v-else>
          <p class="account-name">尚未登入</p>
          <p class="muted small">
            {{ isAvailable ? `用 @${SCHOOL_DOMAIN} 學校帳號登入，可以看校內公告` : '登入功能尚未設定（缺少 Firebase 設定）' }}
          </p>
        </template>
      </div>
      <button v-if="isSignedIn" class="btn btn--ghost" @click="signOut">登出</button>
      <button v-else class="btn" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
        {{ state.busy ? '登入中…' : '登入' }}
      </button>
    </section>

    <RouterLink v-if="isOfficer" to="/admin" class="card row admin-link">
      <AppIcon name="settings" />
      <span>後台管理</span>
      <AppIcon name="chevron-right" :size="20" class="row-end" />
    </RouterLink>

    <section class="section">
      <h2 class="section-title">課表</h2>
      <ul class="list card group">
        <li v-for="l in links.timetable" :key="l.label">
          <a :href="l.url" target="_blank" rel="noopener" class="row">
            <span>{{ l.label }}</span><AppIcon name="external" :size="18" class="row-end" />
          </a>
        </li>
      </ul>
    </section>

    <section class="section">
      <h2 class="section-title">常用連結</h2>
      <ul class="list card group">
        <li v-for="l in links.common" :key="l.label">
          <a :href="l.url" target="_blank" rel="noopener" class="row">
            <span>{{ l.label }}</span><AppIcon name="external" :size="18" class="row-end" />
          </a>
        </li>
        <li>
          <a :href="settings.igUrl" target="_blank" rel="noopener" class="row">
            <span>科學會 Instagram</span><AppIcon name="external" :size="18" class="row-end" />
          </a>
        </li>
      </ul>
    </section>

    <section class="section">
      <h2 class="section-title">新生專區</h2>
      <div class="card prose">
        <p><strong>剛進資訊科？先看這三件事：</strong></p>
        <ol>
          <li>加入班級群組，科內公告會先在這裡和 IG 發布</li>
          <li>用學校 Google 帳號登入本站，才看得到校內公告</li>
          <li>把本站加到手機主畫面，打開就像 App 一樣</li>
        </ol>
        <p class="muted small">（內容為暫定，第五階段補齊）</p>
      </div>
    </section>

    <section class="section">
      <h2 class="section-title">科系簡介</h2>
      <div class="card prose">
        <p>資訊科學習程式設計、電腦硬體、網路與數位電路，培養軟硬體整合能力，畢業後可升讀資訊、電機相關科系或就業。</p>
        <p class="muted small">（內容為暫定，第五階段補齊）</p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.denied {
  margin-bottom: 12px;
}

.account {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  margin-top: 8px;
}
.account-icon {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--surface-2);
  color: var(--ink-2);
  flex: none;
}
.account-text {
  flex: 1;
  min-width: 0;
}
.account-name {
  font-weight: 700;
}
.small {
  font-size: 0.8125rem;
}

.group {
  overflow: hidden;
  margin-top: 10px;
}
.group li + li {
  border-top: 1px solid var(--line);
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  min-height: 48px;
}
.row:hover {
  background: var(--surface-2);
}
.row-end {
  margin-left: auto;
  color: var(--ink-3);
}
.admin-link {
  margin-top: 10px;
  color: var(--brand);
  font-weight: 700;
}

.prose {
  margin-top: 10px;
  padding: 14px 16px;
  display: grid;
  gap: 8px;
}
.prose ol {
  margin: 0;
  padding-left: 1.3em;
}
</style>
