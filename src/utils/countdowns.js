// 首頁倒數：每個人自己選要倒數哪些事（最多 4 個，第一個是最大的主角）。
// 選擇存成短字串（存在 users/{uid}.prefs.countdowns，沒登入就存在這台裝置）：
//   'exam'                    統測（後台設定的日期，沒設定就用學校行事曆的「統一入學測驗」）
//   'ev:<標題>'               行事曆上的事：用標題找「還沒結束的那一次」，學校行事曆每天重抓、id 會變，所以不用 id
//   'c:<YYYY-MM-DD>:<名字>'   自己加的日子
import { daysUntil, eventCountdown, startOfDay } from '@/utils/date'
import { EVENT_TYPES } from '@/constants/types'

export const COUNTDOWN_MAX = 4
export const COUNTDOWN_KEY_MAX = 80
export const CUSTOM_TITLE_MAX = 20
export const DEFAULT_COUNTDOWNS = ['exam']

export const customKey = (date, title) => {
  const d = startOfDay(date)
  const ymd = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
  return `c:${ymd}:${title.trim().slice(0, CUSTOM_TITLE_MAX)}`
}

function parseCustom(key) {
  const m = key.match(/^c:(\d{4})-(\d{2})-(\d{2}):(.+)$/)
  if (!m) return null
  return { title: m[4], date: new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) }
}

/** 留下看得懂、不重複的選擇，最多 COUNTDOWN_MAX 個 */
export function cleanKeys(list) {
  const out = []
  for (const k of Array.isArray(list) ? list : []) {
    if (typeof k !== 'string' || k.length > COUNTDOWN_KEY_MAX || out.includes(k)) continue
    if (k === 'exam' || /^ev:.+/.test(k) || parseCustom(k)) out.push(k)
    if (out.length >= COUNTDOWN_MAX) break
  }
  return out
}

/**
 * 把選擇變成要顯示的倒數。
 * 回傳 [{ key, title, date, days, text, state, tone, kind, missing }]
 *   state：future / soon / today / ongoing / past / unknown（行事曆上找不到、統測沒設定）
 */
export function resolveCountdowns(keys, { examDate, events = [], now = new Date() }) {
  return cleanKeys(keys).map((key) => {
    if (key === 'exam') {
      const year = examDate ? examDate.getFullYear() : ''
      return fromDate(key, `${year ? year + ' ' : ''}統測`, examDate, { tone: 'exam', kind: 'exam', now, short: '統測' })
    }
    if (key.startsWith('ev:')) {
      const title = key.slice(3)
      const ev = events
        .filter((e) => e.title === title && eventCountdown(e, now).state !== 'past')
        .sort((a, b) => a.start - b.start)[0]
      if (!ev) return { key, title, short: title, date: null, days: null, text: '已結束或不在行事曆上', state: 'unknown', tone: '', kind: 'event', missing: true }
      const c = eventCountdown(ev, now)
      return { key, title, short: title, date: ev.start, end: ev.end, days: c.days, text: c.text, state: c.state, tone: EVENT_TYPES[ev.type]?.tone ?? '', kind: 'event' }
    }
    const c = parseCustom(key)
    return fromDate(key, c.title, c.date, { tone: '', kind: 'custom', now, short: c.title })
  })
}

function fromDate(key, title, date, { tone, kind, now, short }) {
  if (!date) return { key, title, short, date: null, days: null, text: '還沒有日期', state: 'unknown', tone, kind, missing: true }
  const days = daysUntil(date, now)
  const state = days < 0 ? 'past' : days === 0 ? 'today' : days === 1 ? 'soon' : 'future'
  const text = days < 0 ? '已經過了' : days === 0 ? '今天' : days === 1 ? '明天' : `剩 ${days} 天`
  return { key, title, short, date, days, text, state, tone, kind }
}

/**
 * 可以選的倒數：統測、行事曆上接下來半年的考試／放假／活動（同名的只列最近一次）。
 * 回傳 [{ key, title, date, tone, group }]
 */
export function countdownChoices({ examDate, events = [], now = new Date(), withinDays = 200 }) {
  const out = [{ key: 'exam', title: '統測', date: examDate, tone: 'exam', group: '常用' }]
  const seen = new Set()
  const GROUP = { exam: '考試', holiday: '放假', activity: '活動' }
  ;[...events]
    .filter((e) => {
      const c = eventCountdown(e, now)
      return c.state !== 'past' && daysUntil(e.start, now) <= withinDays
    })
    .sort((a, b) => a.start - b.start)
    .forEach((e) => {
      const key = `ev:${e.title}`
      if (key.length > COUNTDOWN_KEY_MAX || seen.has(key) || /統一入學測驗/.test(e.title)) return
      seen.add(key)
      out.push({ key, title: e.title, date: e.start, tone: EVENT_TYPES[e.type]?.tone ?? '', group: GROUP[e.type] ?? '其他' })
    })
  return out
}
