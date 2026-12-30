// 考試日：首頁的「今天」把有考試的那幾節換成考科，沒排考的節次照常上課（學校考程上寫的）。
// 哪天考試看行事曆（期中評量、期末評量、學業競試、模擬考）；考科和時間先看後台「行事曆」按「補充」寫的備註，
// 沒寫就用 src/constants/examPlans.js。都沒有就只說今天考試。
// 一行一科，日期、年級可以自己一行（管到下一個日期為止），也可以寫在同一行；寫「課輔停課」那天就不列課輔：
//   1/18 高二
//   08:00-08:50 英語文
//   1/19 高二 10:10-11:00 電子學
import { EXAM_PLANS } from '../constants/examPlans'
import { eventCoversDay } from './date'

const EXAM = /評量|學業競試|模擬考/
const NOT_EXAM = /成績|截止|補考|報名|公告|名單|公布|範圍|輸入/
const GRADE_NO = { 一: 1, 二: 2, 三: 3 }
const gradesIn = (text) => {
  const m = String(text).match(/高([一二三]+)/)
  return m ? [...m[1]].map((c) => GRADE_NO[c]) : null
}
const hhmm = (t) => t.padStart(5, '0')
const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** 備註 → 那天、那個年級的考科：[{ subject, start, end }]，照時間排。看不懂的行略過 */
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
    const subject = line.replace(t[0], '').replace(/^[\s:：、,，]+|[\s、,，]+$/g, '')
    const start = hhmm(t[1])
    const end = hhmm(t[2])
    if (!subject || end <= start) continue
    if (day && (day[0] !== date.getMonth() + 1 || day[1] !== date.getDate())) continue
    if (grades && !grades.includes(grade)) continue
    out.push({ subject, start, end })
  }
  return out.sort((a, b) => a.start.localeCompare(b.start))
}

/**
 * 這天的考試：{ title, slots 考科, noTutor 課輔停課 }，不是考試日就回 null。
 * 只有某個年級考的（高三模擬考、高一二學業競試），別的年級和看不出年級的人（訪客、老師）照平常上課。
 */
export function examOn(events, date, grade = 0) {
  const list = events.filter((e) => {
    if (!EXAM.test(e.title) || NOT_EXAM.test(e.title) || !eventCoversDay(e, date)) return false
    const only = gradesIn(e.title)
    return !only || only.includes(grade)
  })
  if (!list.length) return null
  const title = list[0].title
  const day = ymd(date)
  const notes = [...list.map((e) => e.note), ...EXAM_PLANS.filter((p) => day >= p.from && day <= p.to).map((p) => p.note)]
  for (const note of notes) {
    const slots = parseExamNote(note, date, grade)
    if (slots.length) return { title, slots, noTutor: /課輔.*停課/.test(note) }
  }
  return { title, slots: [], noTutor: false }
}

/** 第幾節（'第 3 節' → 3），不是上課的時段回 0 */
export const periodNo = (slot) => slot?.no ?? Number((slot?.label || '').match(/第\s*(\d+)\s*節/)?.[1] || 0)

/** 作息表換上考試：和考試時間重疊的那幾節拿掉，放進考試那一段（連考兩節就是「第 3–4 節」） */
export function bellWithExam(bell, exams) {
  const hit = (s, x) => periodNo(s) && s.start < x.end && s.end > x.start
  const kept = bell.filter((s) => !exams.some((x) => hit(s, x)))
  const added = exams.map((x) => {
    const nos = bell.filter((s) => hit(s, x)).map(periodNo)
    const name = nos.length > 1 ? `${nos[0]}–${nos[nos.length - 1]}` : `${nos[0] ?? ''}`
    return { label: name ? `第 ${name} 節` : x.subject, no: nos[0] ?? 0, name: name || x.subject, covers: nos, start: x.start, end: x.end, kind: 'class', exam: x.subject }
  })
  return [...kept, ...added].sort((a, b) => a.start.localeCompare(b.start))
}
