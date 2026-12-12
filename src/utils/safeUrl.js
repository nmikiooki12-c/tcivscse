// 後台填的網址在顯示前再檢查一次：只接受 http/https，避免 javascript: 之類的網址被當成連結點下去。
// （firestore.rules 沒辦法逐筆檢查清單裡的網址，所以前台把關）
export function safeUrl(url) {
  const u = String(url ?? '').trim()
  return /^https?:\/\/[^\s]+$/i.test(u) ? u : null
}
