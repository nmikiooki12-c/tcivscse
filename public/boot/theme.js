// 黑底／白底：在任何東西畫出來之前就決定（同步載入，放在 <head> 最前面）。
// 原本是 index.html 的 inline script，為了 CSP（script-src 'self'）搬到這裡。
;(function () {
  var saved = null
  try {
    saved = localStorage.getItem('theme')
  } catch (e) {}
  // PR 預覽網址可以加 ?theme=dark／?theme=light 直接看黑底／白底（不記下來；正式站沒有）
  var q = /^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname) && new URLSearchParams(location.search).get('theme')
  if (q === 'dark' || q === 'light') saved = q
  var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#121214' : '#ffffff')
  // 「我的帳號」裡打開的「減少動態效果」（src/utils/motion.js）
  try {
    if (localStorage.getItem('cse-motion') === 'reduce') document.documentElement.dataset.motion = 'reduce'
  } catch (e) {}
})()

