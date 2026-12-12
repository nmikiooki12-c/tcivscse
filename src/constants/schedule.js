// 作息時間的預設內容。首頁的「現在第幾節」、「更多」頁的作息表、終端機的 bell 都會用到。
// 科幹可以在後台「網站內容」分頁改（存在 Firestore 的 content/bell），後台沒改過就用這裡的。
// ⚠ 目前是示範時間，請對照學校公布的作息表在後台修改。
// kind：class 上課、break 下課以外的長時段（早自習、午餐、午休、打掃）
export const BELL = [
  { label: '早自習', start: '07:30', end: '08:00', kind: 'other' },
  { label: '第 1 節', start: '08:10', end: '09:00', kind: 'class' },
  { label: '第 2 節', start: '09:10', end: '10:00', kind: 'class' },
  { label: '第 3 節', start: '10:10', end: '11:00', kind: 'class' },
  { label: '第 4 節', start: '11:10', end: '12:00', kind: 'class' },
  { label: '午餐', start: '12:00', end: '12:30', kind: 'other' },
  { label: '午休', start: '12:30', end: '13:05', kind: 'other' },
  { label: '第 5 節', start: '13:15', end: '14:05', kind: 'class' },
  { label: '第 6 節', start: '14:15', end: '15:05', kind: 'class' },
  { label: '第 7 節', start: '15:15', end: '16:05', kind: 'class' },
  { label: '打掃', start: '16:05', end: '16:20', kind: 'other' },
  { label: '第 8 節', start: '16:30', end: '17:20', kind: 'class', note: '輔導課，有選才要上' }
]

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

// 現在在作息表的哪裡。回傳：
//   state：weekend 週末／holiday 放假／before 還沒到校／slot 在某一節裡／gap 下課／after 放學
//   slot：目前這一段（state = slot）；next：下一段；left：這一段（或下課）還剩幾分鐘；progress：0–1
// bell：作息表（後台改過的版本），預設用上面的 BELL
export function bellStatus(now = new Date(), { isHoliday = false, bell = BELL } = {}) {
  const list = bell.length ? bell : BELL
  const day = now.getDay()
  if (day === 0 || day === 6) return { state: 'weekend' }
  if (isHoliday) return { state: 'holiday' }
  const t = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60
  const first = list[0]
  if (t < toMin(first.start)) return { state: 'before', next: first, left: Math.ceil(toMin(first.start) - t) }
  for (let i = 0; i < list.length; i++) {
    const s = list[i]
    const a = toMin(s.start)
    const b = toMin(s.end)
    if (t >= a && t < b) {
      return { state: 'slot', slot: s, next: list[i + 1] ?? null, left: Math.ceil(b - t), progress: (t - a) / (b - a) }
    }
    const n = list[i + 1]
    if (n && t >= b && t < toMin(n.start)) {
      const gapLen = toMin(n.start) - b
      return { state: 'gap', next: n, left: Math.ceil(toMin(n.start) - t), progress: (t - b) / gapLen }
    }
  }
  return { state: 'after' }
}
