// 「最後上線」怎麼寫：後台的在線名單、學生名單、用戶詳情共用
export const ONLINE_MS = 3 * 60000 // 網頁每 2 分鐘回報一次，3 分鐘內有回報就算在線上

export const isOnline = (d, now = Date.now()) => !!d && now - d.getTime() < ONLINE_MS

const pad = (n) => String(n).padStart(2, '0')
const day0 = (t) => new Date(t).setHours(0, 0, 0, 0)
export function seenText(d, now = Date.now()) {
  if (!d) return '還沒有紀錄'
  if (isOnline(d, now)) return '現在在線'
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const days = Math.round((day0(now) - day0(d)) / 86400000)
  if (days <= 0) return `今天 ${time}`
  if (days === 1) return `昨天 ${time}`
  const year = d.getFullYear() === new Date(now).getFullYear() ? '' : `${d.getFullYear()}/`
  return `${year}${d.getMonth() + 1}/${d.getDate()} ${time}`
}
