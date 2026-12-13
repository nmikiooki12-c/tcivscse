<script setup>
// 手機上第一次來（還沒加到主畫面）時，從底部升起的「加到主畫面」說明，附示意圖。
// - 只在觸控手機、不是從主畫面打開（standalone）時出現；後台和登入頁不出現
// - Android Chrome 會給 beforeinstallprompt：直接顯示「安裝」按鈕，一鍵叫出系統的安裝視窗
// - iPhone／iPad 沒有安裝 API，只能教步驟：分享按鈕 → 加入主畫面
// - 按「之後再說」14 天內不再出現；安裝完成就永遠不出現
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

const KEY = 'cse-install-dismissed'
const SNOOZE = 14 * 24 * 60 * 60 * 1000

const route = useRoute()
const open = ref(false)
const platform = ref('android') // ios | android
let deferred = null
const canInstall = ref(false)
let timer = 0

const hiddenHere = computed(() => /^\/(admin|login)/.test(route.path))

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}
function isPhone() {
  return window.matchMedia('(hover: none) and (pointer: coarse) and (max-width: 899.98px)').matches
}
function snoozed() {
  const t = Number(localStorage.getItem(KEY) || 0)
  return t === -1 || Date.now() - t < SNOOZE
}
function detect() {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  platform.value = ios ? 'ios' : 'android'
}

function onBeforeInstall(e) {
  e.preventDefault()
  deferred = e
  canInstall.value = true
}
function onInstalled() {
  localStorage.setItem(KEY, '-1')
  open.value = false
}

async function install() {
  if (!deferred) return
  deferred.prompt()
  const { outcome } = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' }))
  deferred = null
  canInstall.value = false
  if (outcome === 'accepted') onInstalled()
}
function later() {
  localStorage.setItem(KEY, String(Date.now()))
  open.value = false
}

onMounted(() => {
  window.addEventListener('beforeinstallprompt', onBeforeInstall)
  window.addEventListener('appinstalled', onInstalled)
  if (isStandalone() || !isPhone() || snoozed()) return
  detect()
  // 等載入畫面和進場動畫結束、使用者看了一下內容再出來
  timer = setTimeout(() => {
    if (!hiddenHere.value && !isStandalone()) open.value = true
  }, 6000)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('beforeinstallprompt', onBeforeInstall)
  window.removeEventListener('appinstalled', onInstalled)
})
</script>

<template>
  <Transition name="install">
    <div v-if="open && !hiddenHere" class="install" role="dialog" aria-modal="false" aria-labelledby="install-title">
      <div class="install-head">
        <p class="install-kicker">ADD TO HOME SCREEN</p>
        <h2 id="install-title" class="install-title">把科網加到主畫面，像 App 一樣打開</h2>
        <p class="install-lead">不用下載、不佔空間；全螢幕開啟，行事曆和倒數一點就到。</p>
      </div>

      <!-- Android：瀏覽器支援就直接安裝 -->
      <div v-if="platform === 'android' && canInstall" class="install-one">
        <button type="button" class="btn install-btn" @click="install">安裝到主畫面</button>
      </div>

      <ol v-else class="install-steps">
        <template v-if="platform === 'ios'">
          <li>
            <svg class="fig" viewBox="0 0 160 96" aria-hidden="true">
              <rect class="fig-screen" x="1" y="1" width="158" height="94" />
              <line class="fig-thin" x1="1" y1="66" x2="159" y2="66" />
              <path class="fig-ico" d="M22 82l5-5 5 5M27 77v0" />
              <path class="fig-ico" d="M46 77l5 5-5 5" transform="translate(0 -5)" />
              <g class="fig-hi">
                <circle cx="80" cy="80" r="12" />
              </g>
              <g class="fig-ico">
                <path d="M74 78v8h12v-8" />
                <path d="M80 82V71M76 74.5l4-4 4 4" />
              </g>
              <rect class="fig-ico" x="104" y="75" width="10" height="10" />
              <rect class="fig-ico" x="130" y="76" width="9" height="9" />
              <rect class="fig-ico" x="133" y="73" width="9" height="9" />
            </svg>
            <div class="step-text">
              <span class="step-n">1</span>
              <span>點 Safari 下方（或網址列旁）的<b>分享</b>按鈕</span>
            </div>
          </li>
          <li>
            <svg class="fig" viewBox="0 0 160 96" aria-hidden="true">
              <rect class="fig-screen" x="1" y="1" width="158" height="94" />
              <line class="fig-thin" x1="12" y1="24" x2="148" y2="24" />
              <line class="fig-thin" x1="12" y1="48" x2="148" y2="48" />
              <line class="fig-thin" x1="12" y1="72" x2="148" y2="72" />
              <rect class="fig-bar" x="18" y="12" width="56" height="5" />
              <rect class="fig-hi-row" x="6" y="27" width="148" height="18" />
              <text class="fig-text" x="18" y="40">加入主畫面</text>
              <g class="fig-ico">
                <rect x="132" y="30" width="12" height="12" />
                <path d="M138 33v6M135 36h6" />
              </g>
              <rect class="fig-bar" x="18" y="58" width="44" height="5" />
              <rect class="fig-bar" x="18" y="82" width="62" height="5" />
            </svg>
            <div class="step-text">
              <span class="step-n">2</span>
              <span>往下滑，選<b>「加入主畫面」</b>，再按右上角<b>新增</b></span>
            </div>
          </li>
        </template>
        <template v-else>
          <li>
            <svg class="fig" viewBox="0 0 160 96" aria-hidden="true">
              <rect class="fig-screen" x="1" y="1" width="158" height="94" />
              <line class="fig-thin" x1="1" y1="28" x2="159" y2="28" />
              <rect class="fig-url" x="12" y="8" width="112" height="13" />
              <g class="fig-hi">
                <circle cx="144" cy="14.5" r="10" />
              </g>
              <g class="fig-dot">
                <circle cx="144" cy="9" r="1.8" />
                <circle cx="144" cy="14.5" r="1.8" />
                <circle cx="144" cy="20" r="1.8" />
              </g>
              <rect class="fig-bar" x="12" y="42" width="90" height="6" />
              <rect class="fig-bar" x="12" y="56" width="120" height="6" />
              <rect class="fig-bar" x="12" y="70" width="70" height="6" />
            </svg>
            <div class="step-text">
              <span class="step-n">1</span>
              <span>點 Chrome 右上角的<b>選單</b>（三個點）</span>
            </div>
          </li>
          <li>
            <svg class="fig" viewBox="0 0 160 96" aria-hidden="true">
              <rect class="fig-screen" x="1" y="1" width="158" height="94" />
              <line class="fig-thin" x1="12" y1="24" x2="148" y2="24" />
              <line class="fig-thin" x1="12" y1="48" x2="148" y2="48" />
              <line class="fig-thin" x1="12" y1="72" x2="148" y2="72" />
              <rect class="fig-bar" x="18" y="12" width="52" height="5" />
              <rect class="fig-hi-row" x="6" y="27" width="148" height="18" />
              <text class="fig-text" x="18" y="40">加到主畫面</text>
              <g class="fig-ico">
                <rect x="131" y="29" width="10" height="14" />
                <path d="M141 36h6M144 33v6" />
              </g>
              <rect class="fig-bar" x="18" y="58" width="40" height="5" />
              <rect class="fig-bar" x="18" y="82" width="64" height="5" />
            </svg>
            <div class="step-text">
              <span class="step-n">2</span>
              <span>選<b>「加到主畫面」</b>或<b>「安裝應用程式」</b>，再按<b>安裝</b></span>
            </div>
          </li>
        </template>
      </ol>

      <div class="install-foot">
        <button type="button" class="install-later" @click="later">之後再說</button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.install {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1150;
  padding: 20px var(--gutter) calc(16px + env(safe-area-inset-bottom));
  background: var(--bg);
  border-top: 3px solid var(--ink);
  box-shadow: 0 -24px 60px -30px rgb(0 0 0 / 0.45);
  max-height: 88svh;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.install-kicker {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  letter-spacing: 0.1em;
  color: var(--ink-3);
}
.install-title {
  margin-top: 4px;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.35;
}
.install-lead {
  margin-top: 6px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.install-one {
  margin-top: 16px;
}
.install-btn {
  width: 100%;
  min-height: 48px;
}
.install-steps {
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.install-steps li {
  display: grid;
  gap: 8px;
  align-content: start;
}
.fig {
  display: block;
  width: 100%;
  height: auto;
}
.fig-screen {
  fill: var(--surface);
  stroke: var(--line-strong);
  stroke-width: 1.5;
}
.fig-thin {
  stroke: var(--line);
  stroke-width: 1;
}
.fig-ico,
.fig-ico * {
  fill: none;
  stroke: var(--ink);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.fig-dot circle {
  fill: var(--ink);
}
.fig-bar {
  fill: var(--line-strong);
}
.fig-url {
  fill: var(--line);
}
.fig-text {
  font-size: 10px;
  font-weight: 700;
  fill: var(--ink);
  font-family: var(--font-sans);
}
/* 要點的地方：紫色光圈＝「在這裡」（跟游標同一個意思） */
.fig-hi circle {
  fill: color-mix(in srgb, var(--brand) 16%, transparent);
  stroke: var(--brand);
  stroke-width: 2;
  animation: fig-pulse 1.6s var(--ease-out) infinite;
  transform-box: fill-box;
  transform-origin: center;
}
.fig-hi-row {
  fill: color-mix(in srgb, var(--brand) 12%, transparent);
  stroke: var(--brand);
  stroke-width: 1.5;
}
@keyframes fig-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.18); }
}
.step-text {
  display: flex;
  gap: 8px;
  font-size: 0.8125rem;
  line-height: 1.5;
}
.step-text b {
  font-weight: 800;
}
.step-n {
  flex: none;
  font-family: var(--font-mono);
  font-weight: 700;
  color: var(--ink-3);
}
.install-foot {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}
.install-later {
  min-height: 44px;
  padding: 0 16px;
  border: 0;
  background: none;
  font-size: 0.875rem;
  color: var(--ink-3);
}

.install-enter-active,
.install-leave-active {
  transition: transform var(--dur-3) var(--ease-out), opacity var(--dur-2) var(--ease-out);
}
.install-enter-from,
.install-leave-to {
  transform: translateY(100%);
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .install-enter-active,
  .install-leave-active {
    transition: opacity var(--dur-1);
  }
  .install-enter-from,
  .install-leave-to {
    transform: none;
  }
  .fig-hi circle {
    animation: none;
  }
}
</style>
