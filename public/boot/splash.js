// 載入動畫開始時間＋點 logo 的彩蛋（要放在 #splash 後面同步執行）。原本是 index.html 的 inline script。
// 記下載入動畫真正開始的時間：src/utils/splash.js 等整段動畫跑完才收起來
window.__splashStart = performance.now()
// （載入時點 logo 會發生一點事。src/App.vue）
function pokeSplash() {
  if (window.__snakeEgg) return
  window.__snakeEgg = true
  this.classList.add('sp-poke')
  window.dispatchEvent(new Event('snake-egg'))
}
document.querySelector('#splash .sp-mark').addEventListener('click', pokeSplash)


// 聖誕版（2026-12-23 到 12-25，台灣時間）：載入動畫不畫閃電，改成首頁卡片那棵程式碼聖誕樹
// 一行一行長出來、最後星星亮起。這時候還沒有伺服器校正過的時間，用裝置時間（只影響載入動畫）。
// 預覽網址加 ?xmas=1（或同一分頁之前加過）也會看到，和 src/constants/xmas.js 一樣。
;(function () {
  var on = false
  var t = Date.now()
  if (t >= Date.parse('2026-12-23T00:00:00+08:00') && t < Date.parse('2026-12-26T00:00:00+08:00')) on = true
  if (/^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname)) {
    try {
      var q = new URLSearchParams(location.search).get('xmas')
      if (q === '0') on = false
      else if (q || sessionStorage.getItem('cse-xmas-preview')) on = true
    } catch (e) {}
  }
  if (!on) return
  var sp = document.querySelector('#splash .sp')
  if (!sp) return
  document.documentElement.classList.add('sp-xmas')
  var tree = document.createElement('div')
  tree.className = 'sp-tree'
  var rows = ['★', '{ }', '<li>', 'const', 'if (true)', 'while (merry)', 'return gifts;', '||']
  rows.forEach(function (r, i) {
    var s = document.createElement('span')
    s.textContent = r
    s.className = i === 0 ? 'star' : i === rows.length - 1 ? 'trunk' : 'line'
    s.style.setProperty('--i', i === 0 ? rows.length : i)
    tree.appendChild(s)
  })
  // 聖誕版看不到 logo，點聖誕樹跟平常點 logo 一樣
  tree.addEventListener('click', pokeSplash)
  sp.appendChild(tree)
  // 背景輕輕下雪：位置、大小、速度每片不同（固定的數列，不用亂數，每次看起來一樣）
  var snow = document.createElement('div')
  snow.className = 'sp-snow'
  for (var k = 0; k < 22; k++) {
    var f = document.createElement('i')
    f.style.left = ((k * 37) % 100) + '%'
    f.style.setProperty('--s', 3 + ((k * 7) % 5) + 'px')
    f.style.setProperty('--d', 2.6 + ((k * 13) % 10) / 5 + 's')
    f.style.setProperty('--w', -0.2 - ((k * 11) % 10) / 4 + 's')
    snow.appendChild(f)
  }
  sp.parentNode.insertBefore(snow, sp)
})()
