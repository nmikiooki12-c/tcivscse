// 內部測試（2026-12-14 08:00 到 12-16 16:00，台灣時間）。
// - 開始前：網站只顯示「等待中」和倒數
// - 測試期間：要用學校帳號登入才能用，最上面有「內部測試中」和「回報問題」
// - 結束後：AFTER_END 決定（'closed' 回到等待頁、'open' 正式開放，不用登入也看得到）
// - 管理員（role = admin）不受影響；本機開發（npm run dev）也不受影響，要在本機看效果就在網址加 ?beta=before／during／after
// 正式開放時把 ENABLED 改成 false（或 AFTER_END 改成 'open'），push 到 main。
// CSE_ONLY：內測只開放資訊科（2026-12-14）。學生帳號要是資訊科甲／乙班（u□106xx、u□107xx），
// 老師／職員格式的帳號要選了是哪位老師（選「不是老師」的會被登出），科幹和管理員不受影響。
// 其他帳號登入後馬上登出，已經登入的下次開網站也會被登出。firestore.rules 的 cseOnly() 要一起改。
// MEMBERS_UNTIL：內測名單在這個時間凍結（2026-12-14 18:40），之後才第一次登入的帳號（沒有 users 文件或 createdAt 比這晚）不能用。
// 被擋的人畫面會顯示 CONTACT 聯絡資訊。firestore.rules 的 betaMembersUntil() 要一樣。
// 正式開放（2026-12-21 08:00，OPEN_AT）到了就自動開：betaPhase 回傳 'off'、CSE_ONLY 變成 false，
// firestore.rules 的 cseOnly() 也用同一個時間（request.time）自動變成 false，不用再改程式。
export const BETA = {
  ENABLED: true,
  // 到 OPEN_AT 之前只開放資訊科；時間到自動變成 false
  get CSE_ONLY() {
    return Date.now() < this.OPEN_AT.getTime()
  },
  MEMBERS_UNTIL: new Date('2026-12-14T18:40:00+08:00'),
  CONTACT: 'u410631@tcivs.tc.edu.tw',
  START: new Date('2026-12-14T08:00:00+08:00'),
  END: new Date('2026-12-16T16:00:00+08:00'),
  AFTER_END: 'closed',
  // 正式開放的時間：等待頁倒數到這裡，時間到網站自動對所有人開放（firestore.rules 的 cseOnly() 要一樣）
  OPEN_AT: new Date('2026-12-21T08:00:00+08:00')
}

// Firebase Hosting 的預覽頻道網址長這樣：tcivs-cse--pr12-xxxx.web.app（正式站是 tcivs-cse.web.app）
const isPreviewHost = () => typeof location !== 'undefined' && /^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname)

/** 'before' | 'during' | 'after' | 'off' */
export function betaPhase(now = new Date()) {
  if (!BETA.ENABLED) return 'off'
  // 本機開發和 PR 預覽網址（tcivs-cse--pr…web.app，7 天後失效）：預設不擋；網址有 ?beta=... 時照那個顯示（測試用）
  if (import.meta.env.DEV || isPreviewHost()) {
    // 換頁後網址的 ?beta 會不見，所以記在這個分頁裡（sessionStorage）；?beta=off 取消
    let q = new URLSearchParams(window.location.search).get('beta')
    if (q) sessionStorage.setItem('cse-beta-preview', q)
    else q = sessionStorage.getItem('cse-beta-preview')
    return ['before', 'during', 'after'].includes(q) ? q : 'off'
  }
  if (now >= BETA.OPEN_AT) return 'off'
  if (now < BETA.START) return 'before'
  if (now < BETA.END) return 'during'
  return BETA.AFTER_END === 'open' ? 'off' : 'after'
}
