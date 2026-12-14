// 後台填的網址在顯示前再檢查一次：只接受 http/https，避免 javascript: 之類的網址被當成連結點下去。
// （firestore.rules 沒辦法逐筆檢查清單裡的網址，所以前台把關）
export function safeUrl(url) {
  const u = String(url ?? '').trim()
  return /^https?:\/\/[^\s]+$/i.test(u) ? u : null
}

// 站內連結（後台填 /開頭的路徑）：只接受「/ 加上不是 / 或 \ 的字」，
// 避免 //evil.com、/\evil.com 這種瀏覽器會當成外部網站的寫法。
export function safeInternalPath(path) {
  const p = String(path ?? '').trim()
  return /^\/(?![/\\])[^\s]*$/.test(p) ? p : null
}
