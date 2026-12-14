// 「減少動態效果」：系統設定有開，或自己在「我的帳號」打開（這台裝置，localStorage 'cse-motion' = 'reduce'）。
// 自己打開時 <html data-motion="reduce">（index.html 一開始就會設），base.css 把動畫和轉場都關掉。
const KEY = 'cse-motion'
const root = typeof document !== 'undefined' ? document.documentElement : null

export const motionReducedBySite = () => {
  try {
    return localStorage.getItem(KEY) === 'reduce'
  } catch {
    return false
  }
}

export const reducedMotion = () =>
  motionReducedBySite() || (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)

export function setReducedMotion(on) {
  try {
    if (on) localStorage.setItem(KEY, 'reduce')
    else localStorage.removeItem(KEY)
  } catch {
    /* 存不了就只影響這次 */
  }
  if (root) {
    if (on) root.dataset.motion = 'reduce'
    else delete root.dataset.motion
  }
}
