// 加到主畫面：Android Chrome 會給 beforeinstallprompt（可以直接叫出系統的安裝視窗），iPhone 只能教步驟。
// 要在 main.js 一開始就載入，不然事件可能在元件掛上去之前就發生、接不到。
// 用在新手教學最後一頁（TourGuide.vue）和還沒加到主畫面時一直在的提示列（InstallBar.vue）。
import { ref } from 'vue'

export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}
export const installed = ref(typeof window !== 'undefined' && isStandalone())
export const canInstall = ref(false)
let deferred = null

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e
    canInstall.value = true
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    canInstall.value = false
    installed.value = true
  })
}

/** Android：叫出系統的安裝視窗。回傳 true = 裝好了 */
export async function promptInstall() {
  if (!deferred) return false
  deferred.prompt()
  const { outcome } = await deferred.userChoice.catch(() => ({ outcome: 'dismissed' }))
  deferred = null
  canInstall.value = false
  if (outcome === 'accepted') installed.value = true
  return outcome === 'accepted'
}

// 這台裝置能不能安裝、要怎麼裝（2026-12-18）：
//   prompt：瀏覽器給了安裝視窗（Android Chrome、電腦的 Chrome／Edge），按一下直接裝
//   ios：iPhone／iPad，只能教「分享 → 加入主畫面」
//   android：Android 但沒有安裝視窗（例如三星瀏覽器、已經按過取消），教右上選單
//   mac-safari：Mac 的 Safari，教「檔案 → 加入 Dock」
//   null：裝不了（Firefox 電腦版等）就不提
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)
const isAndroid = /Android/.test(ua)
const isMacSafari = !isIOS && /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|Firefox/.test(ua)
export function installMode() {
  if (installed.value) return null
  if (canInstall.value) return 'prompt'
  if (isIOS) return 'ios'
  if (isAndroid) return 'android'
  if (isMacSafari) return 'mac-safari'
  return null
}
export const INSTALL_STEPS = {
  ios: '用 Safari 打開，按下面的分享 →「加入主畫面」→「加入」。',
  android: '用 Chrome 打開，右上角選單 →「加到主畫面」或「安裝應用程式」。',
  'mac-safari': '選單列「檔案」→「加入 Dock」，之後從 Dock 一點就開。'
}

/** 按「安裝」：能直接裝就叫出安裝視窗；不能就把步驟展開在底部提示裡（InstallBar 聽 cse-install-help） */
export async function startInstall() {
  if (canInstall.value && (await promptInstall())) return
  if (!installed.value) window.dispatchEvent(new Event('cse-install-help'))
}
