// 學期回顧（2026-12-30）的資料：從行事曆、課表、彩蛋紀錄、最高分算出每一頁要說什麼。這裡只算，不讀也不寫資料庫。
// - 「上課天數」是學校上課的天數，不是這個人的出席，文字不能寫成「你上了幾天課」
// - 只用網站本來就有的資料；沒有的那一頁就不出現（訪客、老師、還沒找到彩蛋、沒玩過遊戲）
import { eventCoversDay, schoolYear, startOfDay } from '../utils/date'
import { dayOff, semesterAt } from '../utils/schoolDays'
import { examOn } from '../utils/examDay'

const DAY = 86400000
const OPEN_HOUR = 12 // 休業式那天中午：最後一科考完了
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** 現在該回顧哪個學期：學期中是這學期，寒暑假是剛結束的那個 */
export function recapTerm(events, now) {
  const here = semesterAt(events, now)
  const s = here.name ? semesterAt(events, plus(here.start, -1)) : here
  const next = semesterAt(events, plus(s.end, 1))
  const no = s.start.getMonth() >= 7 ? 1 : 2
  const year = schoolYear(s.start)
  return {
    key: `${year}-${no}`,
    label: `${year} 學年度${no === 1 ? '上' : '下'}學期`,
    start: s.start,
    end: s.end,
    opensAt: new Date(startOfDay(s.end).getTime() + OPEN_HOUR * 3600e3),
    closesAt: next.name ? next.end : plus(s.end, 21) // 放到下學期開學前一天
  }
}
export const recapOpen = (term, now) => now >= term.opensAt && now < term.closesAt

/** 這學期每一個上課日（考試、運動會也算，學校都有開） */
export function schoolDaysOf(events, term) {
  const out = []
  for (let d = startOfDay(term.start); d <= term.end; d = plus(d, 1)) if (!dayOff(events, d)) out.push(d)
  return out
}

const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`
const near = (a, b) => (b - a > DAY / 2 ? `${md(a)}–${a.getMonth() === b.getMonth() ? b.getDate() : md(b)}` : md(a))

/** 考試：哪幾天、段考幾次 */
export function examsOf(events, days, grade = 0) {
  const at = []
  const names = new Map() // 名稱 → 第一天、最後一天的位置
  days.forEach((d, i) => {
    const x = examOn(events, d, grade)
    if (!x) return
    at.push(i)
    if (names.has(x.title)) names.get(x.title).last = i
    else names.set(x.title, { first: i, last: i })
  })
  const list = [...names].map(([title, v]) => {
    const n = title.match(/第\s*(\d+)\s*次/)?.[1]
    const kind = /模擬考/.test(title) ? 'mock' : /競試/.test(title) ? 'contest' : 'term'
    const text = kind === 'mock' ? `第 ${n ?? 1} 次模擬考` : kind === 'contest' ? '學業競試' : /期末/.test(title) ? '期末考' : `第 ${n ?? 1} 次段考`
    return { ...v, kind, text }
  })
  return { at, list, term: list.filter((x) => x.kind === 'term').length }
}

// 會記得的那幾天。有寫年級的只給那個年級看
const BIG = [/運動會/, /科集會/, /科?網.*上線/, /啦啦隊比賽|拔河|創意歌曲/, /校外教學/]
export function bigDaysOf(events, days, grade = 0) {
  const GRADE = { 一: 1, 二: 2, 三: 3 }
  const out = []
  BIG.forEach((re, rank) => {
    for (const e of events) {
      if (e.type === 'exam' || !re.test(e.title)) continue
      const g = e.title.match(/高([一二三])/)?.[1]
      if (g && GRADE[g] !== grade) continue
      const at = days.map((d, i) => (eventCoversDay(e, d) ? i : -1)).filter((i) => i >= 0)
      if (!at.length || out.some((x) => x.first === at[0])) continue
      out.push({ first: at[0], last: at[at.length - 1], text: /上線/.test(e.title) ? '科網上線' : e.title.replace(/^高[一二三]/, '').replace(/^班際|^全校/, ''), rank })
    }
  })
  return out
}

/**
 * 課表上最多節的那一科（老師是最多節的那一班）：整學期幾節、一週幾節、哪幾天會上到。
 * week：{ 1: [{ period, subject, teachers }], … }；考試日不算。課輔、班會、社團、選修這些不是一個科目，不列。
 */
const NOT_SUBJECT = /課輔|班會|社團|週會|彈性|選修|自習/
export function topSubject(week, days, examAt, byClass = false) {
  if (!week) return null
  const skip = new Set(examAt)
  const map = new Map()
  days.forEach((d, i) => {
    if (skip.has(i)) return
    for (const l of week[d.getDay()] ?? []) {
      if (!byClass && NOT_SUBJECT.test(l.subject)) continue
      for (const name of byClass ? l.teachers : [l.subject.replace(/（.*?）|\(.*?\)/g, '').trim() || l.subject]) {
        if (!map.has(name)) map.set(name, { name, total: 0, at: new Set() })
        const m = map.get(name)
        m.total++
        m.at.add(i)
      }
    }
  })
  const best = [...map.values()].sort((a, b) => b.total - a.total)[0]
  if (!best) return null
  let weekly = 0
  for (const list of Object.values(week)) for (const l of list) if (byClass ? l.teachers.includes(best.name) : l.subject.startsWith(best.name)) weekly++
  return { name: best.name, total: best.total, weekly, at: [...best.at], byClass }
}

/** 這學期找到的彩蛋，照時間排。found：{ id: ISO 時間 } */
export function eggsOf(found, term) {
  return Object.entries(found)
    .map(([id, at]) => ({ id, at: new Date(at) }))
    .filter((e) => e.at >= term.start && e.at < term.closesAt)
    .sort((a, b) => a.at - b.at)
}

/** 考試那一頁下面那句話 */
export function examLine(exams, total) {
  const mock = exams.list.filter((x) => x.kind === 'mock').length
  const contest = exams.list.some((x) => x.kind === 'contest')
  const extra = [mock && `${mock} 次模擬考`, contest && '1 次學業競試'].filter(Boolean)
  return `${exams.term} 次段考${extra.length ? `、${extra.join('、')}` : ''}，平均每 ${Math.round(total / exams.at.length)} 天就有 1 天在考試。`
}
export { md, near }
