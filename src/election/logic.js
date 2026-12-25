// 科學會選舉：不碰畫面也不碰資料庫的部分（階段、日期、票數檢查、統計）。
// 真正的限制在 firestore.rules 的 elections/{eid}，這裡算出來的只決定畫面顯示什麼。
import { CLASS_CHOICES, schoolYear } from '@/utils/studentClass'

const TW = 8 * 3600000
/** 台灣時間的某年某月某日幾點 */
export const tw = (y, m, d, h = 0, min = 0) => new Date(Date.UTC(y, m - 1, d, h, min) - TW)
const parts = (date) => {
  const t = new Date(date.getTime() + TW)
  return { m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: '日一二三四五六'[t.getUTCDay()], h: t.getUTCHours(), min: t.getUTCMinutes(), day: Math.floor((date.getTime() + TW) / 86400000) }
}
export const md = (date) => ((p) => `${p.m}/${p.d}`)(parts(date))
export const mdw = (date) => ((p) => `${p.m}/${p.d}（${p.w}）`)(parts(date))
export const hm = (date) => ((p) => `${String(p.h).padStart(2, '0')}:${String(p.min).padStart(2, '0')}`)(parts(date))
export const stamp = (date) => (date ? `${md(date)} ${hm(date)}` : '')
/** 從 now 到 date 還有幾天（照台灣的日期算，同一天是 0） */
export const daysTo = (date, now) => parts(date).day - parts(now).day
/** 截止時間存成「隔天 0 點」，寫給人看的是最後一天 */
export const lastDay = (date) => new Date(date.getTime() - 1)

/** 現在該顯示哪一級的選舉：115 學年度選的是 116 級 */
export const currentElection = (now) => String(schoolYear(now) + 1)

/** 還沒開始設定時帶進後台的日期（使用者 2026-12-25 說的：4/1–4/16 登記、4/17 公布名單、4/23 班會投票） */
export function defaultElection(eid) {
  const y = Number(eid) + 1911
  return {
    applyFrom: tw(y, 4, 1),
    applyTo: tw(y, 4, 17),
    listDay: tw(y, 4, 17),
    voteDay: tw(y, 4, 23),
    reportFrom: tw(y, 4, 23, 8),
    reportTo: tw(y, 4, 24),
    entries: [String((Number(eid) - 1) % 10)],
    classes: ['C305101', 'C305102', 'C305201', 'C305202'],
    audience: 'school',
    pairs: 0,
    yesno: false,
    briefOut: false,
    listOut: false,
    resultOut: false
  }
}

/** 'soon' 還沒開放登記｜'apply' 登記中｜'review' 審核中｜'list' 候選人公布了｜'vote' 投票日，還沒開票｜'result' 開票結果 */
export function stageOf(e, now) {
  if (e.resultOut) return 'result'
  if (e.listOut) return now >= e.voteDay ? 'vote' : 'list'
  if (now < e.applyFrom) return 'soon'
  return now < e.applyTo ? 'apply' : 'review'
}
export const isReporting = (e, now) => e.listOut && !e.resultOut && now >= e.reportFrom && now < e.reportTo

const inDays = (n) => (n <= 0 ? '今天' : n === 1 ? '明天' : `還有 ${n} 天`)
/** 最上面那一句：現在到哪裡了 */
export function headline(e, now) {
  switch (stageOf(e, now)) {
    case 'soon':
      return `${mdw(e.applyFrom)}開放登記參選，${inDays(daysTo(e.applyFrom, now))}`
    case 'apply': {
      const n = daysTo(lastDay(e.applyTo), now)
      return n <= 0 ? '登記參選今天截止' : `登記參選到 ${mdw(lastDay(e.applyTo))}，還有 ${n} 天`
    }
    case 'review':
      return `登記截止了，預計 ${mdw(e.listDay)}公布候選人`
    case 'list': {
      const n = daysTo(e.voteDay, now)
      return `${mdw(e.voteDay)}班會投票，${inDays(n)}`
    }
    case 'vote':
      return daysTo(e.voteDay, now) === 0 ? '今天班會投票，核對完就開票' : '票數核對中，核對完就開票'
    default:
      return '開票結果'
  }
}
/** 五個時間點；state：'past' | 'now' | 'next' */
export function schedule(e, now) {
  const order = { soon: 0, apply: 1, review: 2, list: 3, vote: 3, result: 4 }[stageOf(e, now)]
  return [
    { key: 'brief', date: e.briefOut ? '已公布' : `${md(e.applyFrom)} 前`, what: '選舉簡章' },
    { key: 'apply', date: `${md(e.applyFrom)}–${md(lastDay(e.applyTo))}`, what: '登記參選' },
    { key: 'list', date: md(e.listDay), what: '公布候選人' },
    { key: 'vote', date: md(e.voteDay), what: `班會投票，${e.classes.length} 個班` },
    { key: 'result', date: e.resultOut ? '已公布' : '核對後', what: '開票結果' }
  ].map((s, i) => ({ ...s, state: i === order ? 'now' : i < order ? 'past' : 'next' }))
}

export const className = (code) => CLASS_CHOICES.find((c) => c.code === code)?.name ?? code
export const shortClass = (code) => className(code).replace('資訊', '')
export const ACCOUNT = /^u[0-9]10[67][0-9]{2}$/
/** 這個帳號（@ 前面那段）能不能參選 */
export const canRun = (acct, e) => ACCOUNT.test(acct || '') && e.entries.includes(acct[1])
/** '5' → 115 學年度入學 → 現在是幾年級 */
export const entryLabel = (digit, eid) => {
  const grade = ((Number(eid) - 1 - Number(digit)) % 10 + 10) % 10
  return ['一年級', '二年級', '三年級'][grade] ?? `u${digit} 開頭`
}

// ---------- 票數 ----------
/** 黑板上要數的欄位：一組一欄；只有一組又選「同意／不同意」時是兩欄 */
export const options = (e) => (e.yesno ? ['同意', '不同意'] : Array.from({ length: e.pairs }, (_, i) => `${i + 1} 號`))
export const sum = (list) => list.reduce((n, v) => n + (Number(v) || 0), 0)
const isCount = (v) => Number.isInteger(v) && v >= 0
/** 回報的數字哪裡不對；都對就是空字串 */
export function countProblem(c, n) {
  if (!isCount(c.size) || c.size < 1) return '填全班人數'
  if (c.size > 60) return '全班人數最多 60 人'
  if (!isCount(c.cast)) return '填投票人數'
  if (c.cast > c.size) return `投票人數比全班多 ${c.cast - c.size} 人`
  if (c.votes.length !== n || !c.votes.every(isCount)) return '每一組的票數都要填，沒有就填 0'
  if (!isCount(c.invalid)) return '填廢票，沒有就填 0'
  const diff = c.cast - sum(c.votes) - c.invalid
  if (diff > 0) return `還少 ${diff} 票，跟黑板再對一次`
  if (diff < 0) return `多了 ${-diff} 票，跟黑板再對一次`
  return ''
}
/** 各班的數字加總 */
export function totals(e, byClass) {
  const rows = e.classes.map((cls) => ({ cls, ...(byClass[cls] ?? null), has: !!byClass[cls] }))
  const got = rows.filter((r) => r.has)
  const votes = options(e).map((_, i) => sum(got.map((r) => r.votes[i])))
  const size = sum(got.map((r) => r.size))
  const cast = sum(got.map((r) => r.cast))
  const top = Math.max(0, ...votes)
  const leaders = top ? votes.flatMap((v, i) => (v === top ? [i] : [])) : []
  return { rows, votes, size, cast, invalid: sum(got.map((r) => r.invalid)), valid: sum(votes), turnout: size ? cast / size : 0, leaders, tie: leaders.length > 1, done: got.length, all: e.classes.length }
}
export const percent = (n, of) => (of ? `${Math.round((n / of) * 1000) / 10}%` : '0%')

/** 登記到哪一步（給本人和後台看的同一句） */
export function pairState(p) {
  if (!p) return null
  if (p.status === 'out') return { key: 'out', text: '沒有列入候選人' }
  if (p.status === 'fix') return { key: 'fix', text: '要補件' }
  if (!p.vice) return { key: 'wait', text: '還沒有搭檔' }
  if (!p.viceOk) return { key: 'wait', text: `等 ${p.vice} 登入同意` }
  if (p.status === 'ok') return { key: 'ok', text: '審核通過' }
  return { key: 'new', text: '等科學會審核' }
}
