// 帳號封鎖／解封（後台「學生名單」，只有管理員能改；跟內部測試無關，正式開放後也一直有效）。
// 存在 Firestore 的 access/{uid}：state 是 'banned'（封鎖：不管什麼身分都不能用）、'allowed'（允許：不受內測限制）
// 或 'teacher'（管理員認證過的資訊科老師：看得到科費收支，也不受內測限制）。
// 刪掉這份文件 = 回到一般狀態。真正的限制在 firestore.rules 的 myAccess()。
// 被擋的人看到的說明頁在 src/components/BetaGate.vue（mode="blocked"），聯絡信箱用這裡的 CONTACT。
export const ACCESS_CONTACT = 'u410631@tcivs.tc.edu.tw'

/** 限時封鎖（2026-12-19）：banned 可以帶 until（到期時間），過了就當成一般狀態。跟 firestore.rules 的 accessState() 一樣 */
export function effectiveAccess(d) {
  if (!d) return ''
  const state = d.state ?? ''
  const until = d.until?.toDate?.() ?? (d.until instanceof Date ? d.until : null)
  if (state === 'banned' && until && Date.now() >= until.getTime()) return ''
  return state
}

/** 封鎖期限的選項（後台用戶詳情、批次操作） */
export const BAN_LENGTHS = [
  { days: 0, label: '永久（直到解封）' },
  { days: 1, label: '1 天' },
  { days: 3, label: '3 天' },
  { days: 7, label: '7 天' },
  { days: 30, label: '30 天' }
]
