// 作息時間的預設內容。首頁的「現在第幾節」、「更多」頁的作息表、終端機的 bell 都會用到。
// 科幹可以在後台「網站內容」分頁改（存在 Firestore 的 content/bell），後台沒改過就用這裡的。
// 上課時間照學校課表網站（https://ns.tcivs.tc.edu.tw/html2100/index_class.htm，115 學年度第 1 學期）；
// 午餐、午休照後台原本設定的。學校改作息時，後台和這裡都要改。
// kind：class 上課、other 下課以外的長時段（午餐、午休）
export const BELL = [
  { label: '第 1 節', start: '08:00', end: '08:50', kind: 'class' },
  { label: '第 2 節', start: '09:10', end: '10:00', kind: 'class' },
  { label: '第 3 節', start: '10:10', end: '11:00', kind: 'class' },
  { label: '第 4 節', start: '11:10', end: '12:00', kind: 'class' },
  { label: '午餐', start: '12:00', end: '12:40', kind: 'other' },
  { label: '午休', start: '12:40', end: '13:00', kind: 'other' },
  { label: '第 5 節', start: '13:10', end: '14:00', kind: 'class' },
  { label: '第 6 節', start: '14:10', end: '15:00', kind: 'class' },
  { label: '第 7 節', start: '15:10', end: '16:00', kind: 'class' },
  { label: '第 8 節', start: '16:10', end: '17:00', kind: 'class', note: '輔導課，有選才要上' }
]

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

// 現在在作息表的哪裡。回傳：
//   state：break 寒暑假／weekend 週末／holiday 放假／before 還沒到校／slot 在某一節裡／gap 下課／after 放學
//   slot：目前這一段（state = slot）；next：下一段；left：這一段（或下課）還剩幾分鐘；progress：0–1
// off：今天不用上課的原因（src/utils/schoolDays.js 的 dayOff().kind），要上課就不用傳
// bell：作息表（後台改過的版本），預設用上面的 BELL
export function bellStatus(now = new Date(), { off = '', bell = BELL } = {}) {
  const list = bell.length ? bell : BELL
  if (off) return { state: off }
  if (now.getDay() % 6 === 0) return { state: 'weekend' }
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
