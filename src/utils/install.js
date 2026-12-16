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
