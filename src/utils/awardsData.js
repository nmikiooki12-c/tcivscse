// 競賽成績的資料：資料庫（content/awards）存成三張「一列一個人」的清單，比較好在後台改；
// 頁面用的是依年份分組的格式（跟 src/constants/competitions.js 一樣）。這裡負責兩種格式互換。
import { craftResults, skillResults, scienceFairResults } from '@/constants/competitions'

export const AWARD_LIMITS = { craft: 300, skills: 600, fair: 40 }

/** 名次：純數字存成數字（9），其他照寫（'優勝'、'佳作'、'即將參展'、空白） */
export function normRank(v) {
  const s = String(v ?? '').trim()
  return /^\d{1,3}$/.test(s) ? Number(s) : s
}
const num = (v) => {
  const n = Number(String(v ?? '').trim())
  return Number.isInteger(n) && n > 0 ? n : null
}
const str = (v) => String(v ?? '').trim()

/** 分組的資料 → 三張清單 */
export function flattenAwards(src = { craftResults, skillResults, scienceFairResults }) {
  return {
    craft: src.craftResults.flatMap((y) =>
      y.entries.map((e) => ({ year: y.year, venue: y.venue ?? '', category: e.category, name: e.name, rank: e.rank, teacher: e.teacher ?? '' }))
    ),
    skills: src.skillResults.flatMap((g) =>
      g.entries.map((e) => ({ edition: g.edition, year: g.year, stage: g.stage, category: e.category, name: e.name, rank: e.rank, teacher: e.teacher ?? '' }))
    ),
    fair: src.scienceFairResults.map((r) => ({ year: r.year, group: r.group ?? '', title: r.title ?? '', names: r.names ?? '', teacher: r.teacher ?? '', rank: r.rank ?? '' }))
  }
}

export const DEFAULT_AWARDS = flattenAwards()

/** 三張清單 → 頁面用的分組格式（新的在前；同一組裡照清單原本的順序） */
export function groupAwards(flat) {
  const craftRows = (flat?.craft ?? []).filter((r) => num(r.year) && str(r.name))
  const skillRows = (flat?.skills ?? []).filter((r) => num(r.edition) && str(r.name))
  const fairRows = (flat?.fair ?? []).filter((r) => num(r.year))

  const craft = []
  for (const r of craftRows) {
    const year = num(r.year)
    let g = craft.find((x) => x.year === year)
    if (!g) craft.push((g = { year, venue: str(r.venue), entries: [] }))
    if (!g.venue && str(r.venue)) g.venue = str(r.venue)
    g.entries.push({ category: str(r.category), name: str(r.name), rank: normRank(r.rank), teacher: str(r.teacher) })
  }
  craft.sort((a, b) => b.year - a.year)

  const skills = []
  for (const r of skillRows) {
    const edition = num(r.edition)
    const stage = r.stage === 'national' ? 'national' : 'regional'
    let g = skills.find((x) => x.edition === edition && x.stage === stage)
    if (!g) skills.push((g = { edition, year: num(r.year) ?? edition + 59, stage, entries: [] }))
    g.entries.push({ category: str(r.category), name: str(r.name), rank: normRank(r.rank), teacher: str(r.teacher) })
  }
  skills.sort((a, b) => b.edition - a.edition || (a.stage === 'national' ? -1 : 1))

  const fair = fairRows
    .map((r) => ({ year: num(r.year), group: str(r.group), title: str(r.title), names: str(r.names), teacher: str(r.teacher), rank: normRank(r.rank) }))
    .sort((a, b) => b.year - a.year)

  return { craftResults: craft, skillResults: skills, scienceFairResults: fair }
}
