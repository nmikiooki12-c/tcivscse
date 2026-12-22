// 載入動畫的狀態（放在 <body> 最前面同步執行）。原本是 index.html 的 inline script。
document.documentElement.classList.add('is-loading')
// 等待頁到點開放後重新整理進來：不播載入動畫，直接接歡迎畫面（src/components/BetaGate.vue）
try {
  if (sessionStorage.getItem('cse-opening')) {
    sessionStorage.removeItem('cse-opening')
    document.documentElement.classList.add('sp-skip')
  }
} catch (e) {}
// 今天已經看過完整的載入動畫就跑快速版（src/utils/splash.js 記日期）
try {
  if (localStorage.getItem('cse-splash-day') === new Date().toDateString()) {
    document.documentElement.classList.add('sp-quick')
  }
} catch (e) {}

