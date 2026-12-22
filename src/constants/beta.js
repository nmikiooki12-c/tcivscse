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
// Firebase Hosting 的預覽頻道網址長這樣：tcivs-cse--pr12-xxxx.web.app（正式站是 tcivs-cse.web.app）
export const isPreviewHost = () => typeof location !== 'undefined' && /^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname)

const REAL_OPEN_AT = new Date('2026-12-21T08:00:00+08:00')
// 預覽站模擬正式上線：網址加 ?launch=10 → 等待頁從 10 秒開始倒數，時間到就跟正式上線一樣開放。
// 記在這個分頁（sessionStorage），每次加 ?launch 都會清掉這台裝置的歡迎畫面、新手教學、更新小卡紀錄，重新跑一次。
const SIM_KEY = 'cse-launch-sim'
const SIM_DAY_KEY = 'cse-launch-sim-day'
if (isPreviewHost()) {
  const q = new URLSearchParams(location.search)
  const n = q.get('launch')
  if (n !== null) {
    sessionStorage.setItem(SIM_KEY, String(Date.now() + (Number(n) > 0 ? Number(n) : 10) * 1000))
    // ?day=3：模擬開放後第 3 天（歡迎畫面只在建立帳號後播）；沒加就是開放當天
    sessionStorage.setItem(SIM_DAY_KEY, String(Math.max(1, Number(q.get('day')) || 1)))
    q.delete('day')
    sessionStorage.removeItem('cse-beta-preview')
    for (const k of ['cse-welcome', 'cse-tour', 'cse-seen-version']) localStorage.removeItem(k)
    // 把 ?launch 從網址拿掉，時間到重新整理時才不會又從頭倒數
    q.delete('launch')
    history.replaceState(history.state, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash)
  }
}
/** 正在模擬正式上線的話，回傳模擬的開放時間 */
export function launchSim() {
  if (!isPreviewHost()) return null
  const v = sessionStorage.getItem(SIM_KEY)
  return v ? new Date(Number(v)) : null
}

/** 模擬上線時模擬的是開放後第幾天（1 = 開放當天） */
export function launchSimDay() {
  return launchSim() ? Number(sessionStorage.getItem(SIM_DAY_KEY)) || 1 : 1
}

// 校正時鐘：有人的電腦／手機時間不準，到點時會比伺服器早或晚開。等待頁打開時跟網站伺服器對一次時間（syncClock），
// 差多少記在這個分頁（sessionStorage），重新整理後也照用。到點判斷一律用 nowMs()，不直接用 Date.now()。
const CLOCK_KEY = 'cse-clock-offset'
const readOffset = () => {
  try {
    return Number(sessionStorage.getItem(CLOCK_KEY)) || 0
  } catch {
    return 0
  }
}
let offset = typeof sessionStorage !== 'undefined' ? readOffset() : 0
/** 校正過的現在時間（毫秒）；預覽站模擬上線時用這台裝置的時間 */
export function nowMs() {
  return launchSim() ? Date.now() : Date.now() + offset
}
/** 跟網站伺服器對時間（回應標頭的 Date，誤差約 1 秒內）；連不到就維持原本 */
export async function syncClock() {
  try {
    const t0 = Date.now()
    const res = await fetch(`/?clock=${t0}`, { method: 'HEAD', cache: 'no-store' })
    const date = res.headers.get('date')
    if (!date) return
    const t1 = Date.now()
    offset = new Date(date).getTime() + 500 + (t1 - t0) / 2 - t1
    sessionStorage.setItem(CLOCK_KEY, String(Math.round(offset)))
  } catch {
    /* 離線或被擋就用裝置時間 */
  }
}
/** 正式開放了沒（用校正過的時間） */
export const isOpen = () => nowMs() >= BETA.OPEN_AT.getTime()
// 開放後前兩天（到 12-23 08:00）：每台裝置第一次打開都播「你好」歡迎畫面；之後只有建立帳號後才播（WelcomeScreen.vue）
export const WELCOME_ALL_MS = 2 * 24 * 3600 * 1000
/** 還在「每個人第一次打開都播歡迎畫面」的前兩天嗎 */
export const welcomeForAll = () => isOpen() && launchSimDay() < 3 && nowMs() < BETA.OPEN_AT.getTime() + WELCOME_ALL_MS

export const BETA = {
  ENABLED: true,
  // 到 OPEN_AT 之前只開放資訊科；時間到自動變成 false
  get CSE_ONLY() {
    return nowMs() < this.OPEN_AT.getTime()
  },
  MEMBERS_UNTIL: new Date('2026-12-14T18:40:00+08:00'),
  CONTACT: 'u410631@tcivs.tc.edu.tw',
  START: new Date('2026-12-14T08:00:00+08:00'),
  END: new Date('2026-12-16T16:00:00+08:00'),
  AFTER_END: 'closed',
  // 正式開放的時間：等待頁倒數到這裡，時間到網站自動對所有人開放（firestore.rules 的 cseOnly() 要一樣）
  get OPEN_AT() {
    return launchSim() || REAL_OPEN_AT
  }
}

/** 'before' | 'during' | 'after' | 'off' */
export function betaPhase(now = new Date(nowMs())) {
  if (!BETA.ENABLED) return 'off'
  // 本機開發和 PR 預覽網址（tcivs-cse--pr…web.app，7 天後失效）：預設不擋；網址有 ?beta=... 時照那個顯示（測試用）
  if (import.meta.env.DEV || isPreviewHost()) {
    const sim = launchSim()
    if (sim) return now < sim ? 'after' : 'off'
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
