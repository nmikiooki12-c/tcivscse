// 今天（或下一個上課日）是不是考試日：首頁的「今天」那天不列平常的課，改寫考什麼。
// 哪天考試看行事曆（期中評量、期末評量、學業競試、模擬考）；考科和時間由科幹在後台「行事曆」按「補充」寫在備註，沒寫就只說今天考試。
// 備註一行一科，日期、年級可以自己一行（管到下一個日期為止），也可以寫在同一行：
//   1/18 高二
//   08:10-09:20 國文
//   1/19 高二 08:10-09:20 數學
import { eventCoversDay, startOfDay } from './date'

const EXAM = /評量|學業競試|模擬考/
const NOT_EXAM = /成績|截止|補考|報名|公告|名單|公布|範圍|輸入/
const GRADE = /高([一二三]+)/
const GRADE_NO = { 一: 1, 二: 2, 三: 3 }
const gradesIn = (text) => {
  const m = String(text).match(GRADE)
  return m ? [...m[1]].map((c) => GRADE_NO[c]) : null
}
const hhmm = (t) => t.padStart(5, '0')

/** 備註 → 那天、那個年級的考科：[{ label 考科, start, end, kind: 'exam' }]，照時間排。看不懂的行略過 */
export function parseExamNote(note, date, grade = 0) {
  const out = []
  let day = null // [月, 日]；整份沒寫日期就是每天都算
  let grades = null
  for (const raw of String(note || '').split(/\n|；|;/)) {
    let line = raw.trim()
    const d = line.match(/^(\d{1,2})\/(\d{1,2})(?:[（(][^）)]*[）)])?/)
    if (d) {
      day = [Number(d[1]), Number(d[2])]
      grades = null
      line = line.slice(d[0].length).trim()
    }
    const g = line.match(/^高[一二三]+/)
    if (g) {
      grades = gradesIn(g[0])
      line = line.slice(g[0].length).trim()
    }
    const t = line.match(/(\d{1,2}:\d{2})\s*[-–—~～至到]\s*(\d{1,2}:\d{2})/)
    if (!t) continue
    const label = line.replace(t[0], '').replace(/^[\s:：、,，]+|[\s、,，]+$/g, '')
    const start = hhmm(t[1])
    const end = hhmm(t[2])
    if (!label || end <= start) continue
    if (day && (day[0] !== date.getMonth() + 1 || day[1] !== date.getDate())) continue
    // 分年級寫的考程，看不出是幾年級的人（訪客、老師）不列，免得看錯
    if (grades && !grades.includes(grade)) continue
    out.push({ label, start, end, kind: 'exam' })
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

/**
 * 這天的考試：{ title, day 第幾天, days 共幾天, slots 考科 }，不是考試日就回 null。
 * 只有某個年級考的（高三模擬考、高一二學業競試），別的年級和看不出年級的人照平常上課。
 */
export function examOn(events, date, grade = 0) {
  const list = events.filter((e) => {
    if (!EXAM.test(e.title) || NOT_EXAM.test(e.title) || !eventCoversDay(e, date)) return false
    const only = gradesIn(e.title)
    return !only || only.includes(grade)
  })
  if (!list.length) return null
  const slots = list.map((e) => parseExamNote(e.note, date, grade))
  const i = Math.max(0, slots.findIndex((s) => s.length))
  const e = list[i]
  const DAY = 86400000
  const nth = (d) => Math.round((startOfDay(d) - startOfDay(e.start)) / DAY) + 1
  return { title: e.title, day: nth(date), days: nth(e.end ?? e.start), slots: slots[i] }
}
