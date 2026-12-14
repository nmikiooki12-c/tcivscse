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
  if (!el) {
    root.classList.remove('is-loading')
    resolveReady()
    return
  }

  const reduced = reducedMotion()
  // 每次都讓整段動畫跑完（logo 描邊 → 填滿 → 科名升起 → 數到 100），從動畫真正開始的時間算起。
  // 時間要和 index.html 裡 #splash 的動畫一致；「減少動態效果」就不等。
  const SPLASH_MS = 2300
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
