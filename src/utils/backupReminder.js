// 備份提醒：管理員在後台「備份」分頁下載備份時，把時間記在這台裝置（localStorage）。
// 超過 REMIND_DAYS 天沒備份（或這台裝置從來沒備份過），後台最上面會提醒一下。
// 不用另外設定任何東西；每週自動備份（GitHub）是選用的，見 HANDOVER.md「備份」。
import { ref } from 'vue'

const KEY = 'cse-last-backup'
export const REMIND_DAYS = 14

function read() {
  try {
    const t = Date.parse(localStorage.getItem(KEY) || '')
    return Number.isNaN(t) ? null : t
  } catch {
    return null
  }
}

/** 上次在這台裝置備份的時間（毫秒），沒有就是 null */
export const lastBackup = ref(read())

export function markBackedUp() {
  const now = new Date()
  lastBackup.value = now.getTime()
  try {
    localStorage.setItem(KEY, now.toISOString())
  } catch {}
}

/** 距離上次備份幾天（沒備份過是 null） */
export function daysSinceBackup() {
  return lastBackup.value === null ? null : Math.floor((Date.now() - lastBackup.value) / 86400000)
}
