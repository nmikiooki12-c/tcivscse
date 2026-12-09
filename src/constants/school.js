// 學校 Google Workspace 網域。firestore.rules 裡也寫了一份，改的時候兩邊要一起改。
export const SCHOOL_DOMAIN = 'tcivs.tc.edu.tw'

export function isSchoolEmail(email) {
  return typeof email === 'string' && email.toLowerCase().endsWith('@' + SCHOOL_DOMAIN)
}
