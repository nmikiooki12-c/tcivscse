// 這一天要不要上課：週末、放假、寒暑假。首頁的「今天」、下一個上課日、終端機的 bell、課表頁都用這裡。
// 學校行事曆的寒暑假只標「開始」那一天，中間的平日沒有放假的標記，所以從「休業式」和「開學日」算出來。
import { eventCoversDay, startOfDay } from './date'

const DAY = 86400000
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const breakName = (d) => (d.getMonth() <= 2 || d.getMonth() >= 10 ? '寒假' : '暑假')

/**
 * 這一天在哪個學期或寒暑假：{ start, end, name（寒假／暑假，學期中是空的）, known（開學日是不是行事曆上寫的） }
 * 休業式隔天到下一個開學日前是寒暑假。行事曆抓不到就用
 * 8/31～1/20 上學期、1/21～2/10 寒假、2/11～6/30 下學期、7/1～8/30 暑假估。
 */
export function semesterAt(events, date) {
  const n = date
  const days = (re) => events.filter((e) => re.test(e.title)).map((e) => startOfDay(e.start)).sort((a, b) => a - b)
  const starts = days(/開學日/)
  const ends = days(/休業式/)
  const lastStart = [...starts].reverse().find((d) => d <= n)
  const lastEnd = [...ends].reverse().find((d) => addDays(d, 1) <= n)
  const nextStart = starts.find((d) => d > n)
  // 放假中：最近一次休業式在最近一次開學日之後，而且下一個開學日抓得到
  if (lastEnd && nextStart && (!lastStart || lastStart <= lastEnd) && nextStart - lastEnd < 100 * DAY) {
    return { start: addDays(lastEnd, 1), end: nextStart, name: breakName(lastEnd), known: true }
  }
  let start = lastStart
  let end = start && ends.find((d) => d >= start)
  if (start && end && n < addDays(end, 1)) return { start, end, name: '', known: true }
  const y = n.getFullYear()
  const m = n.getMonth()
  const dt = n.getDate()
  if ((m === 0 && dt > 20) || (m === 1 && dt < 11)) return { start: new Date(y, 0, 21), end: new Date(y, 1, 11), name: '寒假', known: false }
  if (m === 6 || (m === 7 && dt < 31)) return { start: new Date(y, 6, 1), end: new Date(y, 7, 31), name: '暑假', known: false }
  if (m >= 7) [start, end] = [new Date(y, 7, 31), new Date(y + 1, 0, 20)]
  else if (m === 0) [start, end] = [new Date(y - 1, 7, 31), new Date(y, 0, 20)]
  else [start, end] = [new Date(y, 1, 11), new Date(y, 5, 30)]
  return { start, end, name: '', known: false }
}

/**
 * 這天不用上課的原因；要上課就回 null。kind：break 寒暑假／weekend 週末／holiday 放假
 * 寒暑假裡排了「補行上課」的平日照常上課。
 */
export function dayOff(events, date) {
  const weekend = date.getDay() % 6 === 0
  const today = events.filter((e) => eventCoversDay(e, date))
  if (!weekend && today.some((e) => /補行上課/.test(e.title))) return null
  const s = semesterAt(events, startOfDay(date))
  if (s.name) return { kind: 'break', title: s.name, known: s.known }
  if (weekend) return { kind: 'weekend', title: '' }
  const h = today.find((e) => e.type === 'holiday')
  return h ? { kind: 'holiday', title: h.title } : null
}

/** 下一個要上課的日子：{ date, away 幾天後 }。暑假還查不到開學日就回 null，不亂猜 */
export function nextSchoolDay(events, from) {
  for (let i = 1; i <= 100; i++) {
    const date = addDays(from, i)
    const off = dayOff(events, date)
    if (!off) return { date, away: i }
    if (off.kind === 'break' && !off.known) return null
  }
  return null
}
