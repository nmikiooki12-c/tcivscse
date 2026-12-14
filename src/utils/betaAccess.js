// 內測期間誰能用（src/constants/beta.js 的 CSE_ONLY、MEMBERS_UNTIL）。真正的限制在 firestore.rules 的 isSchool()，
// 這裡用同樣的條件決定要不要把人登出（stores/auth.js），以及後台學生名單的「內測被擋」（AdminStudents.vue）。
import { BETA } from '@/constants/beta'
import { isCseStudentEmail, isStaffEmail } from '@/utils/studentClass'

export const BLOCK_REASON = { other: '不是資訊科', late: '名單確定後才登入' }

const toDate = (t) => (t instanceof Date ? t : t && typeof t.toDate === 'function' ? t.toDate() : null)

/**
 * data 是 users/{uid} 文件（沒有就傳 null）。
 * 回傳 false = 可以用；'other' = 不是資訊科（含老師帳號選了「不是老師」）；'late' = 名單凍結後才第一次登入的學生
 */
export function betaBlock(email, data) {
  if (!BETA.CSE_ONLY) return false
  const role = data?.role
  if (role === 'officer' || role === 'admin') return false
  // 老師／職員格式的帳號（不是 u＋數字開頭）不受名單凍結影響，之後才註冊的老師也能用；選了「不是老師」的擋
  if (isStaffEmail(email)) return data?.teacher === 'none' ? 'other' : false
  if (isCseStudentEmail(email)) {
    const created = toDate(data?.createdAt)
    return created && created < BETA.MEMBERS_UNTIL ? false : 'late'
  }
  return 'other'
}
