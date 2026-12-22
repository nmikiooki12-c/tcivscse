// 載入畫面：index.html 裡的 #splash 在 JS 下載期間就會顯示，
// 等 Vue 掛載好、而且動畫跑完之後才收起來。
import { reducedMotion } from '@/utils/motion'

let resolveReady
const ready = new Promise((r) => (resolveReady = r))

/** 等載入畫面收起來（首頁的倒數數字等它結束才開始跑） */
export function splashDone() {
  return ready
}

export function hideSplash() {
  const el = document.getElementById('splash')
  const root = document.documentElement
  if (!el || root.classList.contains('sp-skip')) {
    el?.remove()
    root.classList.remove('is-loading')
    resolveReady()
    return
  }

  const reduced = reducedMotion()
  // 讓整段動畫跑完（方塊彈出、logo 描邊 → 填滿、名字浮上來），從動畫真正開始的時間算起。
  // 當天第一次是完整版，之後是快速版（index.html 依 localStorage 的 cse-splash-day 決定）。
  // 時間要和 index.html 裡 #splash 的動畫一致；「減少動態效果」就不等。
  const quick = root.classList.contains('sp-quick')
  const SPLASH_MS = quick ? 650 : 1600
  try {
    localStorage.setItem('cse-splash-day', new Date().toDateString())
  } catch {
    /* 無痕模式存不了就算了 */
  }
  const start = window.__splashStart ?? 0
  const wait = reduced ? 0 : Math.max(0, SPLASH_MS - (performance.now() - start))

  setTimeout(() => {
    el.classList.add('done')
    // 布幕往上收的同時，頁面開始進場
    setTimeout(() => {
      root.classList.remove('is-loading')
      resolveReady()
    }, reduced ? 0 : 250)
    setTimeout(() => el.remove(), 1100)
  }, wait)
}
