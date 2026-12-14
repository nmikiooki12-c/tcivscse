// 老師的課表：從資訊科六個班的班級課表（src/data/timetable.json）反過來整理出「這位老師在資訊科班級的課」。
// 學校課表網站的老師課表從部署的機器抓不到，所以只有資訊科六個班的課；在別科上的課不會出現。
import { defaultTeachers } from '@/constants/teachers'

/** 第一次登入要選的老師名單：資訊科老師（教師團隊）在前，其他在資訊科班級上課的老師在後 */
export function teacherChoices(timetable) {
  const dept = defaultTeachers.map((t) => t.name)
  const others = new Map() // 名字 → 教哪幾班
  for (const c of Object.values(timetable?.classes ?? {})) {
    for (const list of Object.values(c.days ?? {})) {
      for (const l of list) {
        for (const name of l.teachers ?? []) {
          if (!others.has(name)) others.set(name, new Set())
          others.get(name).add(c.name)
        }
      }
    }
  }
  const classesOf = (name) => [...(others.get(name) ?? [])].sort()
  return {
    dept: dept.map((name) => ({ name, classes: classesOf(name) })),
    others: [...others.keys()]
      .filter((name) => !dept.includes(name))
      .sort((a, b) => a.localeCompare(b, 'zh-Hant'))
      .map((name) => ({ name, classes: classesOf(name) }))
  }
}

/** 所有可以選的名字（給畫面檢查用；規則只檢查長度） */
export function allTeacherNames(timetable) {
  const { dept, others } = teacherChoices(timetable)
  return [...dept, ...others].map((t) => t.name)
}

/**
 * 某位老師一週的課：{ 1: [{ period, subject, teachers: [班級名…], note }], … }（1 = 星期一）
 * 同一節在兩個班（合班）會合成一筆，teachers 放班級名，畫面跟學生的課表共用同一種列。
 */
export function teacherWeek(timetable, name) {
  const days = {}
  if (!name) return days
  for (const c of Object.values(timetable?.classes ?? {})) {
    for (const [day, list] of Object.entries(c.days ?? {})) {
      for (const l of list) {
        if (!(l.teachers ?? []).includes(name)) continue
        const arr = (days[day] ??= [])
        const same = arr.find((x) => x.period === l.period && x.subject === l.subject)
        if (same) same.teachers.push(c.name)
        else arr.push({ period: l.period, subject: l.subject, teachers: [c.name], note: l.note || '' })
      }
    }
  }
  for (const arr of Object.values(days)) {
    arr.sort((a, b) => a.period - b.period)
    arr.forEach((x) => x.teachers.sort())
  }
  return days
}
