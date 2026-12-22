// 從學校帳號看出是資訊科哪一班、幾號。規則是科學會提供的（2026-12 確認）：
//   學生帳號 u 開頭，接著兩碼是入學年：31 → 113 學年度入學、41 → 114、51 → 115（第一碼 + 110）
//   再接著兩碼是班：06 → 甲班、07 → 乙班；最後兩碼是座號
// 例如 u410612 是 114 學年度入學的資訊科甲班 12 號，115 學年度是資訊二甲。
// 年級用「現在的學年度 − 入學年 + 1」算（8 月起算新學年），換學年不用改程式。
// 看不出來（其他科、格式不同）就回傳 null，首頁照一般作息顯示。
// 不是「u＋數字」開頭的學校帳號是老師／職員（見 isStaffEmail），第一次登入會問是哪位老師。
export const SECTION_CODE = { '06': { name: '甲', no: 1 }, '07': { name: '乙', no: 2 } }
const GRADE_NAME = { 1: '一', 2: '二', 3: '三' }

/** 現在的學年度（民國年；8 月起是新學年） */
export function schoolYear(now = new Date()) {
  return now.getFullYear() - 1911 - (now.getMonth() < 7 ? 1 : 0)
}

/** 帳號的入學年（民國年）。31 → 113；十年一輪，取最接近現在的那一個 */
export function entryYearOf(prefix, now = new Date()) {
  const d = Number(String(prefix)[0])
  if (!Number.isInteger(d)) return null
  const year = schoolYear(now)
  let y = 110 + d
  while (y > year) y -= 10
  while (year - y >= 10) y += 10
  return y
}

// 自己在「我的帳號」選的班級（users/{uid}.classCode，規則只接受這幾個）：帳號看不出來或看錯時用
export const CLASS_CHOICES = [3, 2, 1].flatMap((grade) =>
  Object.values(SECTION_CODE).map((s) => ({
    grade,
    section: s.name,
    name: `資訊${GRADE_NAME[grade]}${s.name}`,
    code: `C305${grade}0${s.no}`
  }))
)

/** 先看自己選的班級，沒選就從帳號看 */
export function classOfUser(email, classCode) {
  const fromEmail = studentClassOf(email)
  // 只有資訊科學生帳號能自己選班（留級、轉班時用）；其他科學生選了也不算，免得收到資訊科班級的通知
  // （規則也只讓資訊科學生帳號改 classCode）
  const picked = isCseStudentEmail(email) ? CLASS_CHOICES.find((c) => c.code === classCode) : null
  if (!picked) return fromEmail
  return fromEmail && fromEmail.code === picked.code ? fromEmail : { ...picked, seat: fromEmail?.seat ?? null }
}

/** 學校帳號是不是老師／職員的格式（不是 u＋數字開頭）。規則用同一個條件（firestore.rules 的 isStaff） */
export function isStaffEmail(email) {
  const local = String(email || '').toLowerCase().split('@')[0]
  return !!local && !/^u[0-9]/.test(local)
}

/** 資訊科學生帳號（u＋入學年兩碼＋06 甲／07 乙＋座號）。規則用同一個條件（firestore.rules 的 isCseStudent） */
export function isCseStudentEmail(email) {
  return /^u[0-9]10[67][0-9]{2}@/.test(String(email || '').toLowerCase())
}

export function studentClassOf(email, now = new Date()) {
  const local = String(email || '').toLowerCase().split('@')[0]
  const m = local.match(/^u([0-9])1(0[67])([0-9]{2})/)
  if (!m) return null
  const entry = entryYearOf(m[1], now)
  const grade = entry == null ? 0 : schoolYear(now) - entry + 1
  const section = SECTION_CODE[m[2]]
  if (!GRADE_NAME[grade] || !section) return null
  const seat = Number(m[3]) || null
  return {
    grade,
    section: section.name,
    name: `資訊${GRADE_NAME[grade]}${section.name}`,
    seat,
    entryYear: entry,
    // 學校課表網站的班級代碼：C305＋年級＋班（01 甲、02 乙）
    code: `C305${grade}0${section.no}`
  }
}
