// 載入畫面：index.html 裡的 #splash 在 JS 下載期間就會顯示，
// 等 Vue 掛載好再收起來。同一個分頁第二次以後不再刻意停留。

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

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const seen = sessionStorage.getItem('splash-seen')
  sessionStorage.setItem('splash-seen', '1')
  // 第一次進站至少讓動畫跑完一輪
  const minShow = reduced || seen ? 0 : 1300
  const wait = Math.max(0, minShow - performance.now())

  setTimeout(() => {
    el.classList.add('done')
    // 布幕往上收的同時，頁面開始進場
    setTimeout(() => {
      root.classList.remove('is-loading')
      resolveReady()
    }, reduced ? 0 : 250)
    setTimeout(() => el.remove(), 1000)
  }, wait)
}
