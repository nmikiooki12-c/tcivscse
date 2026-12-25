// 細分科幹權限（2026-12-19）：管理員在後台替每位科幹勾選能改哪些分頁，存在 users/{uid}.perms。
// 沒有 perms 欄位 = 全部都能改（以前的科幹照舊）；管理員一律全部。
// 真正的限制在 firestore.rules 的 can()，代碼兩邊要一致。
export const PERMS = [
  { key: 'announcements', label: '公告' },
  { key: 'events', label: '行事曆' },
  { key: 'activities', label: '活動紀錄' },
  { key: 'officers', label: '科幹資料' },
  { key: 'teachers', label: '老師' },
  { key: 'content', label: '網站內容' },
  { key: 'sig', label: '共學社群' },
  { key: 'awards', label: '競賽成績' },
  { key: 'fees', label: '科費收支' },
  { key: 'reports', label: '問題回報' },
  { key: 'election', label: '選舉' }
]
export const PERM_KEYS = PERMS.map((p) => p.key)
export const permLabel = (k) => PERMS.find((p) => p.key === k)?.label ?? k

/** perms 的說明：null（沒設）＝全部 */
export function permsText(perms) {
  if (!Array.isArray(perms)) return '全部分頁'
  if (!perms.length) return '不能改任何分頁'
  if (perms.length === PERMS.length) return '全部分頁'
  return perms.map(permLabel).join('、')
}
