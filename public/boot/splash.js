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


// 預覽網址和本機可以看「別的時間」：?now=2027-01-22T10:15（台灣時間），?ny= 是元旦版的捷徑，?now=0 回到現在。
// 記在這個分頁；差幾毫秒放在 window.__nowShift，網站其他地方用 src/utils/siteNow.js 讀。正式站不會做這件事。
;(function () {
  if (!/^(tcivs-cse--[a-z0-9-]+\.web\.app|localhost|127\.0\.0\.1)$/.test(location.hostname)) return
  var NY = { 31: '2026-12-31T14:00', night: '2026-12-31T21:00', mid: '2026-12-31T23:59:48', 1: '2027-01-01T09:00', 2: '2027-01-02T09:00', 0: '2026-12-28T10:00' }
  try {
    var p = new URLSearchParams(location.search)
    var at = p.get('now') || NY[p.get('ny')]
    if (at === '0') sessionStorage.removeItem('cse-now')
    else if (at) {
      var t = Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(at) ? at : at + (at.indexOf('T') < 0 ? 'T12:00' : '') + '+08:00')
      if (t) sessionStorage.setItem('cse-now', String(t - Date.now()))
    }
    window.__nowShift = Number(sessionStorage.getItem('cse-now')) || 0
  } catch (e) {}
})()

// 元旦版（2027-01-01 到 01-03，台灣時間）：載入動畫不畫閃電，改成年份，最後一碼從 6 翻到 7。樣式在 index.html 的 .sp-ny。
// 點年份跟平常點 logo 一樣。跟聖誕版一樣用裝置時間（只影響載入動畫）
;(function () {
  var t = Date.now() + (window.__nowShift || 0)
  if (t < Date.parse('2027-01-01T00:00:00+08:00') || t >= Date.parse('2027-01-04T00:00:00+08:00')) return
  var sp = document.querySelector('#splash .sp')
  if (!sp) return
  document.documentElement.classList.add('sp-ny')
  var y = document.createElement('div')
  y.className = 'sp-year'
  y.innerHTML = '<b>2</b><i></i><b>2</b><span><span><b>6</b><b>7</b></span></span>'
  y.addEventListener('click', pokeSplash)
  sp.appendChild(y)
})()

// 聖誕版（2026-12-23 到 12-25，台灣時間）：載入動畫不畫閃電，改成首頁卡片那棵程式碼聖誕樹
// 一行一行長出來、最後星星亮起。這時候還沒有伺服器校正過的時間，用裝置時間（只影響載入動畫）。
// 預覽網址加 ?xmas=1（或同一分頁之前加過）也會看到，和 src/constants/xmas.js 一樣。
;(function () {
  var on = false
  var t = Date.now() + (window.__nowShift || 0)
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
