// 從學校帳號看出是資訊科哪一班。只看帳號開頭，規則是科學會提供的（2026-12，115 學年度）：
//   u31 → 高三、u41 → 高二、u51 → 高一
//   接著兩碼 06 → 甲班、07 → 乙班
// 例如 u4106… 是資訊二甲。後面其他幾碼的意思還沒確認，這裡不看。
// ⚠ 開頭兩碼看起來跟入學年有關，換學年（8 月）時年級會變，到時候要更新 GRADE_PREFIX。
// 看不出來（老師、其他科、格式不同）就回傳 null，首頁照一般作息顯示。
export const GRADE_PREFIX = { u31: 3, u41: 2, u51: 1 }
export const SECTION_CODE = { '06': { name: '甲', no: 1 }, '07': { name: '乙', no: 2 } }
const GRADE_NAME = { 1: '一', 2: '二', 3: '三' }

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
  return CLASS_CHOICES.find((c) => c.code === classCode) ?? studentClassOf(email)
}

export function studentClassOf(email) {
  const local = String(email || '').toLowerCase().split('@')[0]
  const grade = GRADE_PREFIX[local.slice(0, 3)]
  const section = SECTION_CODE[local.slice(3, 5)]
  if (!grade || !section) return null
  return {
    grade,
    section: section.name,
    name: `資訊${GRADE_NAME[grade]}${section.name}`,
    // 學校課表網站的班級代碼：C305＋年級＋班（01 甲、02 乙）
    code: `C305${grade}0${section.no}`
  }
}
