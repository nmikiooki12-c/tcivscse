import { siteNow } from './siteNow'

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

export function startOfDay(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export function isSameDay(a, b) {
  return startOfDay(a).getTime() === startOfDay(b).getTime()
}

// 以「日」為單位計算距離今天幾天（今天 = 0，昨天 = -1）
export function daysUntil(date, now = siteNow()) {
  const ms = startOfDay(date) - startOfDay(now)
  return Math.round(ms / 86400000)
}

// 12/24（四）
export function formatDate(date) {
  const d = new Date(date)
  return `${d.getMonth() + 1}/${d.getDate()}（${WEEKDAYS[d.getDay()]}）`
}

// 2026 年 12 月 24 日（四）
export function formatFullDate(date) {
  const d = new Date(date)
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日（${WEEKDAYS[d.getDay()]}）`
}

export function formatRange(start, end) {
  if (!end || isSameDay(start, end)) return formatDate(start)
  return `${formatDate(start)} – ${formatDate(end)}`
}

// 事件與今天的關係：用來顯示「今天」「明天」「剩 N 天」「進行中」
export function eventCountdown(event, now = siteNow()) {
  const toStart = daysUntil(event.start, now)
  const toEnd = daysUntil(event.end ?? event.start, now)
  if (toEnd < 0) return { state: 'past', days: toEnd, text: '已結束' }
  if (toStart <= 0 && toEnd >= 0 && event.end && !isSameDay(event.start, event.end)) {
    return { state: 'ongoing', days: 0, text: '進行中' }
  }
  if (toStart === 0) return { state: 'today', days: 0, text: '今天' }
  if (toStart === 1) return { state: 'soon', days: 1, text: '明天' }
  return { state: 'future', days: toStart, text: `剩 ${toStart} 天` }
}

export function eventCoversDay(event, day) {
  const d = startOfDay(day).getTime()
  const s = startOfDay(event.start).getTime()
  const e = startOfDay(event.end ?? event.start).getTime()
  return d >= s && d <= e
}

export { WEEKDAYS }

// 學年度（民國年）：8 月開始算新的一學年，例如 2026/9 和 2027/3 都是 115 學年度
export function schoolYear(date) {
  const d = new Date(date)
  return d.getFullYear() - 1911 - (d.getMonth() < 7 ? 1 : 0)
}
