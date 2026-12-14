// 資安回報（/security）。跟內部測試無關，正式開放後也一直保留。
// 回報存在 Firestore 的 securityReports，只有 admin 看得到（後台「資安回報」分頁）。
// 同一個帳號 10 分鐘只能送一則（規則用 securityReportLimits/{uid} 擋，前端只是提早提醒）。
// 沒有學校帳號的人（校外、登不進來）用 CONTACT 寄信；public/.well-known/security.txt 也寫同一個信箱。
export const SECURITY = {
  CONTACT: 'u410631@tcivs.tc.edu.tw',
  GAP_MINUTES: 10,
  MAX_TEXT: 4000
}

// 負責任揭露：回報前請先讀的原則
export const SECURITY_RULES = [
  '只測試到能證明問題存在就停，不要讀取、修改或刪除別人的資料，也不要把資料帶走。',
  '不要影響網站正常運作：不做大量請求、壓力測試或阻斷服務攻擊，也不要寄垃圾訊息。',
  '找到問題請先私下告訴我們，修好之前不要公開，也不要告訴其他同學怎麼做。',
  '只測科網（tcivs-cse.web.app）。解題系統是另一組做的，問題請直接告訴他們；學校其他系統請找學校資訊組。',
  '照這些原則回報的人，科學會不會追究，也會在修好後告訴你結果。'
]
