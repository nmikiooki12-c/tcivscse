// PR 預覽網址（tcivs-cse--xxx.web.app）不給搜尋引擎收錄。原本是 index.html 的 inline script。
if (/^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname)) {
  var m = document.createElement('meta')
  m.name = 'robots'
  m.content = 'noindex'
  document.head.appendChild(m)
}

