// 載入動畫開始時間＋點 logo 的彩蛋（要放在 #splash 後面同步執行）。原本是 index.html 的 inline script。
// 記下載入動畫真正開始的時間：src/utils/splash.js 等整段動畫跑完才收起來
window.__splashStart = performance.now()
// （載入時點 logo 會發生一點事。src/App.vue）
document.querySelector('#splash .sp-mark').addEventListener('click', function () {
  if (window.__snakeEgg) return
  window.__snakeEgg = true
  this.classList.add('sp-poke')
  window.dispatchEvent(new Event('snake-egg'))
})

