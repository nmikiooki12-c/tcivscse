<script setup>
// 內部測試的「門」：開始前顯示等待中＋倒數；結束後顯示已結束；測試期間沒登入的人要先登入。
// 管理員不會看到這個（App.vue 判斷）。設定在 src/constants/beta.js。
// blocked：帳號被擋下來的說明頁（管理員封鎖 banned、內測不開放 other／late），正式開放後封鎖也用這頁。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import LogoMark from '@/components/LogoMark.vue'
import { BETA } from '@/constants/beta'
import { SCHOOL_DOMAIN } from '@/constants/school'
import { useAuth, signIn, signOut, clearBlocked } from '@/stores/auth'
import { ACCESS_CONTACT } from '@/constants/access'
import { formatFullDate } from '@/utils/date'

const props = defineProps({ mode: { type: String, required: true } }) // 'before' | 'after' | 'signin' | 'blocked'

const { state, isAvailable, isSignedIn } = useAuth()

// 被擋下來的說明：封鎖是管理員決定的（正式開放後也有效）；other／late 是內部測試的限制，正式開放後就能用
const blockedInfo = computed(() => {
  const b = state.blocked || { reason: 'banned', email: '' }
  if (b.reason === 'banned') {
    return {
      kicker: '台中高工資訊科・科網',
      title: '這個帳號已被封鎖',
      lead: '網站管理員停用了這個帳號，現在不能登入、也不能使用科網。',
      next: '如果覺得是誤會，或想知道原因，請寫信給管理員。',
      contact: ACCESS_CONTACT,
      email: b.email
    }
  }
  return {
    kicker: '台中高工資訊科・科網 內部測試',
    title: '這個帳號還不能使用',
    lead:
      b.reason === 'late'
        ? '內部測試的名單已經確定，這個帳號是之後才登入的，要等正式開放才能使用。'
        : '內部測試只開放資訊科，這個帳號不是資訊科的，要等正式開放才能使用。',
    next: '帳號沒有問題，正式開放時科學會會公告。有問題請寫信聯絡。',
    contact: BETA.CONTACT,
    email: b.email
  }
})
function switchAccount() {
  clearBlocked()
  signIn()
}

const now = ref(Date.now())
let timer
onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 1000)))
onBeforeUnmount(() => clearInterval(timer))

const pad = (n) => String(n).padStart(2, '0')
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const range = `${formatFullDate(BETA.START)} ${hm(BETA.START)} 到 ${formatFullDate(BETA.END)} ${hm(BETA.END)}`

// 倒數到開始
const left = computed(() => {
  const s = Math.max(0, Math.floor((BETA.START.getTime() - now.value) / 1000))
  return { d: Math.floor(s / 86400), h: pad(Math.floor((s % 86400) / 3600)), m: pad(Math.floor((s % 3600) / 60)), s: pad(s % 60), done: s === 0 }
})
// 時間到了就重新整理一次，讓 App.vue 換成測試期間的畫面
const reloaded = ref(false)
const tick = computed(() => {
  if (props.mode === 'before' && left.value.done && !reloaded.value) {
    reloaded.value = true
    setTimeout(() => window.location.reload(), 800)
  }
  return left.value
})
</script>

<template>
  <main class="gate" :class="`gate--${mode}`">
    <div class="gate-inner">
      <span class="gate-logo"><LogoMark :size="56" /></span>
      <p class="gate-kicker num">{{ mode === 'blocked' ? blockedInfo.kicker : '台中高工資訊科・科網 內部測試' }}</p>

      <template v-if="mode === 'blocked'">
        <h1 class="gate-title">{{ blockedInfo.title }}</h1>
        <p class="gate-lead">{{ blockedInfo.lead }}</p>
        <ul class="gate-facts">
          <li v-if="blockedInfo.email"><span>帳號</span><b class="num">{{ blockedInfo.email }}</b></li>
          <li>
            <span>聯絡</span>
            <a class="num" :href="`mailto:${blockedInfo.contact}?subject=${encodeURIComponent('科網帳號：' + (blockedInfo.email || ''))}`">{{ blockedInfo.contact }}</a>
          </li>
        </ul>
        <p class="gate-next">{{ blockedInfo.next }}</p>
        <div class="gate-actions">
          <button class="btn" :disabled="!isAvailable || state.busy" @click="switchAccount">
            {{ state.busy ? '登入中…' : '換一個帳號登入' }}
          </button>
          <button class="linkish" type="button" @click="clearBlocked">我知道了</button>
        </div>
      </template>

      <template v-else-if="mode === 'before'">
        <h1 class="gate-title">等待中…</h1>
        <p class="gate-lead">內部測試 <b>{{ range }}</b>。時間到就會自動打開，測試期間要用學校帳號登入。</p>
        <p class="gate-count num" aria-live="off">
          <template v-if="tick.d"><b>{{ tick.d }}</b><small>天</small></template>
          <b>{{ tick.h }}</b><small>時</small><b>{{ tick.m }}</b><small>分</small><b>{{ tick.s }}</b><small>秒</small>
        </p>
      </template>

      <template v-else-if="mode === 'after'">
        <h1 class="gate-title">內部測試結束了</h1>
        <p class="gate-lead">謝謝大家幫忙測試！回報的問題修好之後就會正式開放，請等科學會公告。</p>
      </template>

      <template v-else>
        <h1 class="gate-title">內部測試中</h1>
        <p class="gate-lead">測試期間（{{ range }}）要先用 @{{ SCHOOL_DOMAIN }} 學校帳號登入，登入之後所有功能都可以用。發現問題，按最上面的「回報問題」。</p>
        <p v-if="state.error" class="gate-error" role="alert">{{ state.error }}</p>
        <button class="btn" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
          {{ state.busy ? '登入中…' : '用學校 Google 帳號登入' }}
        </button>
      </template>

      <!-- 管理員從這裡登入（登入後如果是管理員就不會再看到這頁） -->
      <p v-if="mode === 'before' || mode === 'after'" class="gate-admin">
        <template v-if="isSignedIn">
          已登入 {{ state.user.email }}，這個帳號不是管理員。<button class="linkish" type="button" @click="signOut">登出</button>
        </template>
        <template v-else>
          管理員？<button class="linkish" type="button" :disabled="!isAvailable || state.busy" @click="signIn">登入</button>
        </template>
      </p>
    </div>
  </main>
</template>

<style scoped>
.gate {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 48px var(--gutter);
  background: var(--bg);
  color: var(--ink);
}
.gate-inner {
  width: 100%;
  max-width: 640px;
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
.gate-logo {
  display: inline-block;
  color: var(--logo-ink);
}
/* 手機版：logo 放進跟載入畫面一樣的黑色方塊，登入按鈕拉滿整行 */
.m-app .gate-logo {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border-radius: 22px;
  background: var(--ink);
  color: var(--bg);
}
.m-app .gate-logo :deep(svg) {
  width: 40px;
  height: 40px;
}
.m-app .gate-inner > .btn,
.m-app .gate-actions > .btn {
  width: 100%;
  min-height: 52px;
  font-size: 1rem;
}
.m-app .gate-actions {
  flex-direction: column;
}
.gate-kicker {
  margin-top: 20px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: var(--ink-3);
}
.gate-title {
  margin-top: 8px;
  font-size: clamp(2.5rem, 8vw, 4.5rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.02em;
}
.gate-lead {
  margin-top: 14px;
  color: var(--ink-2);
  font-size: 1.0625rem;
}
.gate-lead b {
  color: var(--ink);
}
.gate-count {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 6px;
  margin-top: 28px;
  padding-top: 18px;
  border-top: 2px solid var(--ink);
  font-variant-numeric: tabular-nums;
}
.gate-count b {
  font-size: clamp(2.75rem, 10vw, 5rem);
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
}
.gate-count small {
  margin-right: 10px;
  font-size: 1rem;
  color: var(--ink-3);
}
.gate .btn {
  margin-top: 24px;
}
.gate-error {
  margin-top: 14px;
  padding-left: 12px;
  border-left: 2px solid var(--line-strong);
  color: var(--ink-2);
}
.gate-facts {
  margin-top: 28px;
  border-top: 2px solid var(--ink);
  list-style: none;
  padding: 0;
}
.gate-facts li {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  align-items: baseline;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.gate-facts span {
  min-width: 3em;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.gate-facts b,
.gate-facts a {
  font-weight: 700;
  color: var(--ink);
  word-break: break-all;
}
.gate-facts a {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.gate-next {
  margin-top: 14px;
  color: var(--ink-2);
}
.gate-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
}
.gate-actions .linkish {
  margin: 24px 0 0;
}
.gate-admin {
  margin-top: 48px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  font-size: 0.875rem;
  color: var(--ink-3);
}
.linkish {
  margin-left: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gate-inner {
    animation: none;
  }
}
</style>
