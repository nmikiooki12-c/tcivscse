<script setup>
import { useRoute } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { links } from '@/constants/links'
import { useSettings } from '@/stores/content'
import { useAuth, signIn, signOut } from '@/stores/auth'
import { SCHOOL_DOMAIN } from '@/constants/school'

const route = useRoute()
const { state, isAvailable, isSignedIn, isOfficer } = useAuth()
const { settings } = useSettings()

const ROLE_LABEL = { student: '學生', officer: '科幹', admin: '管理員' }
</script>

<template>
  <main class="page">
    <PageHero title="更多">
      <!-- 帳號 -->
      <div class="account">
        <div class="account-text">
          <template v-if="isSignedIn">
            <p class="account-name">{{ state.user.displayName }}</p>
            <p class="account-sub">{{ state.user.email }}<template v-if="state.role">・{{ ROLE_LABEL[state.role] }}</template></p>
          </template>
          <template v-else>
            <p class="account-name">尚未登入</p>
            <p class="account-sub">
              {{ isAvailable ? `用 @${SCHOOL_DOMAIN} 學校帳號登入，可以看校內公告` : '登入功能尚未設定（缺少 Firebase 設定）' }}
            </p>
          </template>
        </div>
        <button v-if="isSignedIn" class="hero-btn account-btn" @click="signOut">登出</button>
        <button v-else class="account-btn account-btn--primary" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
          {{ state.busy ? '登入中…' : '登入' }}
        </button>
      </div>
    </PageHero>

    <div class="sheet">
    <p v-if="route.query.denied" class="notice denied" role="alert">
      <AppIcon name="lock" :size="18" />
      <span>後台只有科幹和管理員可以進入{{ isSignedIn ? '，你的帳號目前沒有權限。' : '，請先用有權限的帳號登入。' }}</span>
    </p>
    <p v-if="state.error" class="notice denied" role="alert">
      <AppIcon name="lock" :size="18" />
      <span>{{ state.error }}</span>
    </p>

    <RouterLink v-if="isOfficer" to="/admin" class="row admin-link">
      <span>後台管理</span>
      <AppIcon name="chevron-right" :size="18" class="row-end" />
    </RouterLink>

    <div class="split">
    <div>
    <section v-reveal class="section">
      <div class="section-head"><h2 class="section-title">課表</h2></div>
      <ul class="rows">
        <li v-for="l in links.timetable" :key="l.label">
          <a :href="l.url" target="_blank" rel="noopener" class="row">
            <span>{{ l.label }}</span><AppIcon name="external" :size="16" class="row-end" />
          </a>
        </li>
      </ul>
    </section>

    <section v-reveal="80" class="section">
      <div class="section-head"><h2 class="section-title">常用連結</h2></div>
      <ul class="rows">
        <li v-for="l in links.common" :key="l.label">
          <a :href="l.url" target="_blank" rel="noopener" class="row">
            <span>{{ l.label }}</span><AppIcon name="external" :size="16" class="row-end" />
          </a>
        </li>
        <li v-if="settings.igUrl">
          <a :href="settings.igUrl" target="_blank" rel="noopener" class="row">
            <span>科學會 Instagram</span><AppIcon name="external" :size="16" class="row-end" />
          </a>
        </li>
      </ul>
    </section>

    </div>
    <div>
    <section v-reveal="120" class="section">
      <div class="section-head"><h2 class="section-title">新生專區</h2></div>
      <div class="prose">
        <p><strong>剛進資訊科？先做這三件事：</strong></p>
        <ol>
          <li>加入班級群組，科內公告會先在這裡和 IG 發布</li>
          <li>用學校 Google 帳號登入本站，才看得到校內公告</li>
          <li>把本站加到手機主畫面，打開就像 App 一樣</li>
        </ol>
        <p class="muted small">（內容為暫定，第五階段補齊）</p>
      </div>
    </section>

    <section v-reveal="200" class="section">
      <div class="section-head"><h2 class="section-title">科系簡介</h2></div>
      <div class="prose">
        <p>資訊科學習程式設計、電腦硬體、網路與數位電路，培養軟硬體整合能力，畢業後可升讀資訊、電機相關科系或就業。</p>
        <p class="muted small">（內容為暫定，第五階段補齊）</p>
      </div>
    </section>
    </div>
    </div>
    </div>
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
  margin-top: 14px;
}
.account-text {
  flex: 1;
  min-width: 0;
}
.account-name {
  font-size: 1.0625rem;
  font-weight: 700;
}
.account-sub {
  font-size: 0.8125rem;
  color: var(--on-hero-2);
}
.account-btn {
  flex: none;
  padding: 0 16px;
  height: 36px;
  border: 0;
  border-radius: 999px;
  font-weight: 700;
}
.account-btn--primary {
  background: #fff;
  color: var(--night);
}
.account-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.small {
  font-size: 0.8125rem;
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 13px 0;
  min-height: 48px;
}
.row:active {
  opacity: 0.6;
}
.row-end {
  margin-left: auto;
  color: var(--ink-3);
  transition: transform 0.3s var(--ease-out), color 0.2s;
}
a.row {
  transition: color 0.2s, padding 0.3s var(--ease-out);
}
@media (hover: hover) {
  a.row:hover {
    color: var(--brand);
    padding-left: 8px;
  }
  a.row:hover .row-end {
    color: var(--brand);
    transform: translate(2px, -2px);
  }
}
.admin-link {
  color: var(--brand);
  font-weight: 700;
  border-bottom: 1px solid var(--line);
}

.split > div > .section:first-child {
  margin-top: 0;
}

.prose {
  padding-top: 12px;
  display: grid;
  gap: 8px;
}
.prose ol {
  margin: 0;
  padding-left: 1.3em;
}
</style>
