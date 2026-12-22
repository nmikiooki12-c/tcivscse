<script setup>
// 內部測試的「門」：開始前顯示等待中＋倒數；結束後顯示已結束；測試期間沒登入的人要先登入。
// 管理員不會看到這個（App.vue 判斷）。設定在 src/constants/beta.js。
// blocked：帳號被擋下來的說明頁（管理員封鎖 banned、內測不開放 other／late），正式開放後封鎖也用這頁。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import LogoMark from '@/components/LogoMark.vue'
import { BETA, nowMs, syncClock } from '@/constants/beta'
import { reducedMotion } from '@/utils/motion'
import { SCHOOL_DOMAIN } from '@/constants/school'
import { useAuth, signIn, signOut, clearBlocked } from '@/stores/auth'
import { ACCESS_CONTACT } from '@/constants/access'
import { formatFullDate } from '@/utils/date'
import { useControl } from '@/stores/content'

const props = defineProps({ mode: { type: String, required: true } }) // 'before' | 'after' | 'signin' | 'blocked' | 'maintenance'
const { control } = useControl()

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

// 時間用校正過的（nowMs，跟網站伺服器對過），裝置時間不準也會在同一刻開放
const now = ref(nowMs())
let timer
onMounted(async () => {
  timer = setInterval(() => (now.value = nowMs()), 250)
  if (props.mode === 'before' || props.mode === 'after') {
    await syncClock()
    now.value = nowMs()
  }
})
onBeforeUnmount(() => clearInterval(timer))

const pad = (n) => String(n).padStart(2, '0')
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const range = `${formatFullDate(BETA.START)} ${hm(BETA.START)} 到 ${formatFullDate(BETA.END)} ${hm(BETA.END)}`

// 倒數：開始前倒數到內測開始，結束後倒數到正式開放
const target = computed(() => (props.mode === 'after' ? BETA.OPEN_AT : BETA.START))
// 開放時間一律用台灣時間顯示（不管看的人電腦設什麼時區）
const tw = Object.fromEntries(
  new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(BETA.OPEN_AT)
    .map((p) => [p.type, p.value])
)
const openText = `${tw.month} 月 ${tw.day} 日`
const openWhen = `${tw.month}/${tw.day}（${tw.weekday.replace('週', '')}）早上 ${+tw.hour}:${tw.minute}`
const left = computed(() => {
  const s = Math.max(0, Math.floor((target.value.getTime() - now.value) / 1000))
  return { d: Math.floor(s / 86400), h: pad(Math.floor((s % 86400) / 3600)), m: pad(Math.floor((s % 3600) / 60)), s: pad(s % 60), done: s === 0 }
})
// 時間到：卡片淡出（opening），再對一次時間，確定伺服器也到點了（多等 1.5 秒，資料庫規則才一定開了）才重新整理，
// App.vue 就換成正式開放的畫面（版本日誌、新手教學版本也一起更新）。重新整理後不播載入動畫，直接接歡迎畫面（index.html 看 cse-opening）。
// 保險：同一個分頁連續重新整理 3 次還是回到這頁（時間怪怪的），就停下來改顯示「進入科網」按鈕，不會一直跳。
const tick = computed(() => left.value)
const opening = ref(false)
const stuck = ref(false)
let openTimer
function enter() {
  try {
    sessionStorage.setItem('cse-opening', '1')
  } catch {}
  window.location.reload()
}
async function startOpening() {
  opening.value = true
  await syncClock()
  now.value = nowMs()
  const remain = target.value.getTime() - nowMs()
  if (remain > 2000) return (opening.value = false) // 伺服器還沒到點：繼續倒數，到 0 會再來一次
  openTimer = setTimeout(() => {
    let n = 0
    try {
      n = Number(sessionStorage.getItem('cse-opening-n')) || 0
      sessionStorage.setItem('cse-opening-n', String(n + 1))
    } catch {}
    if (n >= 3) {
      opening.value = false
      stuck.value = true
      return
    }
    enter()
  }, Math.max(remain + 1500, reducedMotion() ? 0 : 700))
}
watch(
  () => left.value.done,
  (done) => {
    if (done && !opening.value && !stuck.value && (props.mode === 'before' || props.mode === 'after')) startOpening()
  },
  { immediate: true }
)
onBeforeUnmount(() => clearTimeout(openTimer))
// 倒數拆成一格一格（天／時／分／秒），每格一片玻璃；天數是 0 就不顯示那格
const countUnits = computed(() => {
  const t = tick.value
  return [
    ...(t.d ? [{ l: '天', v: t.d }] : []),
    { l: '時', v: t.h },
    { l: '分', v: t.m },
    { l: '秒', v: t.s }
  ]
})
</script>

<template>
  <main class="gate" :class="[`gate--${mode}`, { 'gate--opening': opening }]">
    <div class="gate-inner glass">
      <!-- 等待中的小動畫：標誌輕輕跳一下，圓點晚一拍跟上，2.8 秒一輪 -->
      <span v-if="mode === 'before' || mode === 'after' || mode === 'maintenance'" class="gate-logo gate-logo--wait" aria-hidden="true">
        <svg viewBox="176 176 648 670" width="72" height="75" fill="currentColor" stroke="currentColor" stroke-width="9.56" stroke-linejoin="round" focusable="false">
          <g class="wait-body"><g transform="matrix(0.871502,0,0,0.871502,91.765511,81.455014)"><path d="M482.803,715.272C482.803,715.272 521.611,568.825 484.099,557.776C473.404,554.626 444.341,555.536 423.409,554.655C312.982,550.008 414.368,364.385 478.326,356.452C206.318,517.568 223.046,262.215 440.649,120.27C416.806,154.134 381.258,245.016 420.712,284.775C440.966,305.185 534.486,284.212 557.809,278.434C695.143,244.415 669.953,249.373 573.07,336.829C485.946,415.476 554.875,454.982 619.482,460.4C646.62,462.676 670.617,499.111 657.234,531.336C623.127,613.461 482.803,715.272 482.803,715.272Z"/></g></g>
          <ellipse class="wait-shadow" cx="527.5" cy="830" rx="44" ry="8" stroke="none" />
          <g class="wait-dot"><g transform="matrix(0.871502,0,0,0.871502,87.93938,78.91511)"><circle cx="504.39" cy="807.194" r="35.964"/></g></g>
        </svg>
      </span>
      <span v-else class="gate-logo"><LogoMark :size="56" /></span>
      <p class="gate-kicker num">{{ mode === 'blocked' ? blockedInfo.kicker : mode === 'after' || mode === 'maintenance' ? '台中高工資訊科・科網' : '台中高工資訊科・科網 內部測試' }}</p>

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
          <button :aria-busy="state.busy" class="btn" :disabled="!isAvailable || state.busy" @click="switchAccount">
            {{ state.busy ? '登入中…' : '換一個帳號登入' }}
          </button>
          <button class="linkish" type="button" @click="clearBlocked">我知道了</button>
        </div>
      </template>

      <template v-else-if="mode === 'before'">
        <h1 class="gate-title">等待中…</h1>
        <p class="gate-lead">內部測試 <b>{{ range }}</b>。時間到就會自動打開，測試期間要用學校帳號登入。</p>
        <div class="gate-count num" aria-live="off">
          <span v-for="u in countUnits" :key="u.l" class="cd glass">
            <Transition name="tick"><b :key="u.v">{{ u.v }}</b></Transition>
            <small>{{ u.l }}</small>
          </span>
        </div>
      </template>

      <template v-else-if="mode === 'maintenance'">
        <h1 class="gate-title">網站維護中</h1>
        <p class="gate-lead">{{ control.maintenanceNote || '科網正在維護，很快就回來。' }}</p>
      </template>

      <template v-else-if="mode === 'after'">
        <h1 class="gate-title">{{ openText }}<br />正式開放</h1>
        <p class="gate-lead">內部測試結束了，謝謝大家幫忙。<b>{{ openWhen }}</b> 打開這個網址就能用。</p>
        <div v-if="!tick.done || opening" class="gate-count num" aria-live="off">
          <span v-for="u in countUnits" :key="u.l" class="cd glass">
            <Transition name="tick"><b :key="u.v">{{ u.v }}</b></Transition>
            <small>{{ u.l }}</small>
          </span>
        </div>
        <p v-if="stuck" class="gate-lead">已經開放了。</p>
        <button v-if="stuck" class="btn" type="button" @click="enter">進入科網</button>
      </template>

      <template v-else>
        <h1 class="gate-title">內部測試中</h1>
        <p class="gate-lead">測試期間（{{ range }}）要先用 @{{ SCHOOL_DOMAIN }} 學校帳號登入，登入之後所有功能都可以用。發現問題，按最上面的「回報問題」。</p>
        <p v-if="state.error" class="gate-error" role="alert">{{ state.error }}</p>
        <button :aria-busy="state.busy" class="btn" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
          {{ state.busy ? '登入中…' : '用學校 Google 帳號登入' }}
        </button>
      </template>

      <!-- 管理員從這裡登入（登入後如果是管理員就不會再看到這頁） -->
      <p v-if="mode === 'before' || mode === 'after' || mode === 'maintenance'" class="gate-admin">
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
/* 到點開放：卡片和背後的光一起淡出、微微縮小，接著重新整理進歡迎畫面（背景同色，看起來是同一個畫面在換） */
.gate-inner {
  transition: opacity 0.6s var(--ease-out), transform 0.6s var(--ease-out), filter 0.6s var(--ease-out);
}
.gate::before,
.gate::after {
  transition: opacity 0.6s ease;
}
.gate--opening .gate-inner {
  opacity: 0;
  transform: scale(0.96);
  filter: blur(6px);
}
.gate--opening::before,
.gate--opening::after {
  opacity: 0;
}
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
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 640px;
  padding: clamp(24px, 5vw, 44px);
  border-radius: 32px;
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
/* 玻璃後面要有東西才看得出是玻璃：兩團很淡的品牌紫光，慢慢飄 */
.gate {
  position: relative;
  overflow: hidden;
}
.gate::before,
.gate::after {
  content: '';
  position: absolute;
  z-index: 0;
  width: 60vmax;
  height: 60vmax;
  border-radius: 50%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--brand) 22%, transparent), transparent);
  pointer-events: none;
  animation: drift 18s ease-in-out infinite alternate;
}
.gate::before {
  top: -25vmax;
  left: -20vmax;
}
.gate::after {
  right: -25vmax;
  bottom: -30vmax;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--brand) 12%, transparent), transparent);
  animation-delay: -9s;
}
@keyframes drift {
  to {
    transform: translate(6vmax, 4vmax) scale(1.08);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gate::before,
  .gate::after {
    animation: none;
  }
}
.gate-logo {
  display: inline-block;
  color: var(--logo-ink);
}
/* 手機版：logo 跟載入畫面一樣不要底色方塊，只有 logo 本身；登入按鈕拉滿整行 */
.m-app .gate-logo :deep(svg) {
  width: 64px;
  height: 64px;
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
  gap: 10px;
  margin-top: 28px;
  font-variant-numeric: tabular-nums;
}
/* 每格一片玻璃，數字換的時候舊的往上淡出、新的從下面浮上來 */
.cd {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: center;
  min-width: 84px;
  height: 96px;
  padding: 0 12px;
  overflow: hidden;
  border-radius: 24px;
}
.cd b {
  grid-area: 1 / 1;
  font-size: 2.75rem;
  font-weight: 800;
  letter-spacing: -0.04em;
  line-height: 1;
}
.cd small {
  margin-top: 6px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.tick-enter-active,
.tick-leave-active {
  transition: transform 360ms var(--ease-out), opacity 240ms ease;
}
.tick-enter-from {
  opacity: 0;
  transform: translateY(14px);
}
.tick-leave-to {
  opacity: 0;
  transform: translateY(-14px);
}
.m-app .cd {
  flex: 1;
  min-width: 0;
  height: 84px;
}
.m-app .cd b {
  font-size: 2.25rem;
}
@media (prefers-reduced-motion: reduce) {
  .tick-enter-from,
  .tick-leave-to {
    transform: none;
  }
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
/* 等待動畫（只動 transform／opacity）：停 1 秒 → 主體先蹲一下再往上跳 → 落地回彈；
   圓點晚一拍跟上（keyframe 往後挪 5%），落地時壓扁一點；影子在跳起時縮小變淡。 */
.gate-logo--wait svg {
  display: block;
  overflow: visible;
}
.wait-dot,
.wait-body,
.wait-shadow {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  animation: 2.8s infinite both;
}
.wait-body {
  animation-name: wait-body;
}
.wait-dot {
  animation-name: wait-dot;
}
.wait-shadow {
  transform-origin: 50% 50%;
  opacity: 0.16;
  animation-name: wait-shadow;
}
@keyframes wait-body {
  0%, 36% { transform: translateY(0) scale(1); animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1); }
  42% { transform: translateY(0) scale(1.03, 0.95); animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1); }
  56% { transform: translateY(-14%) scale(0.99, 1.02); animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.5); }
  68% { transform: translateY(0) scale(1.02, 0.97); animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1); }
  80%, 100% { transform: translateY(0) scale(1); }
}
@keyframes wait-dot {
  0%, 41% { transform: translateY(0) scale(1); animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1); }
  47% { transform: translateY(0) scale(1.1, 0.88); animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1); }
  61% { transform: translateY(-120%) scale(0.95, 1.06); animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.5); }
  73% { transform: translateY(0) scale(1.12, 0.86); animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1); }
  85%, 100% { transform: translateY(0) scale(1); }
}
@keyframes wait-shadow {
  0%, 44% { transform: scaleX(1); opacity: 0.16; animation-timing-function: cubic-bezier(0.2, 0.8, 0.3, 1); }
  60% { transform: scaleX(0.6); opacity: 0.06; animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.5); }
  73%, 100% { transform: scaleX(1); opacity: 0.16; }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gate-inner,
  .wait-dot,
  .wait-body,
  .wait-shadow {
    animation: none;
  }
}
/* 筆電（視窗矮）：整張卡片一個畫面放得下，不用捲 */
@media (min-width: 900px) and (max-height: 780px) {
  .gate {
    padding-top: 20px;
    padding-bottom: 20px;
  }
  .gate-inner {
    padding: 28px 40px;
  }
  .gate-logo :deep(svg) {
    width: 44px;
    height: 44px;
  }
  .gate-kicker {
    margin-top: 12px;
  }
  .gate-title {
    font-size: clamp(2.25rem, 8.5vh, 4.5rem);
  }
  .gate-count {
    margin-top: 18px;
  }
  .cd {
    height: 80px;
  }
}
</style>
