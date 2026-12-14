// 從學校的公開 Google 日曆（教務處 reg@tcivs.tc.edu.tw，學校官網「行事曆」頁嵌的那個）抓行事曆，
// 分類成 考試／活動／放假，存成 src/data/school-calendar.json，網站的行事曆、首頁、終端機都會用到。
//
//   npm run calendar
//
// - GitHub Actions 每次部署前都會跑一次，而且每天凌晨自動重新部署，所以網站上的學校行事曆最多晚一天
// - 抓失敗（學校日曆暫時連不到）就保留上一次的檔案，不會讓部署失敗
// - 科幹在後台手動新增的事項存在 Firestore，跟這裡的資料合併顯示；同一天同名的以後台的為準
// - 分類規則在下面的 SKIP／HOLIDAY／EXAM，學校日曆的寫法變了就改這裡
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ICS_URL = 'https://calendar.google.com/calendar/ical/reg%40tcivs.tc.edu.tw/public/basic.ics'
const OUT = fileURLToPath(new URL('../src/data/school-calendar.json', import.meta.url))

// 跟學生無關的（老師的會議、其他科的課程、行政作業），不放上網站
const SKIP =
  /教學研究會|校務會議|教師|員生社|研習|IEP|名冊|成績登錄|補考成績|[一二三]機|職場實習|返校課程|職前訓練|暑期課程|賃居|團拜|預演|小黑蚊|宣導週|友善校園週|公職人員選舉|專門職業|說明會|國際教育交流|健康檢查|疫苗|小年夜/
const HOLIDAY = /放假|紀念日|國慶日|春節|除夕|清明|端午|中秋|兒童節|勞動節|寒假開始|暑假開始|連假|補假/
const EXAM = /評量|模擬考|段考|考試|競試|作業考|補考|統一入學測驗|統測|檢定|學科測試/

// 學校日曆裡打錯的標題，抓下來時改正（學校那邊改好之後這裡留著也不影響）
const TITLE_FIXES = [
  [/^題實作及創意競賽/, '專題實作及創意競賽'] // 2026-12 同學回報：少了「專」
]
const fixTitle = (title) => TITLE_FIXES.reduce((t, [from, to]) => t.replace(from, to), title)

// 只留最近一年和未來的事項（活動紀錄要用到去年的活動）
const KEEP_DAYS_BACK = 400

function classify(title) {
  if (SKIP.test(title)) return null
  if (EXAM.test(title)) return 'exam'
  if (HOLIDAY.test(title)) return 'holiday'
  return 'activity'
}

// ICS 的日期：全天是 20261225；有時間的是 20261201T000000Z（UTC）→ 換成台灣的日期
function toTaipeiDate(value) {
  if (/^\d{8}$/.test(value)) return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
  const m = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/)
  if (!m) return null
  const [, y, mo, d, h, mi, s, z] = m
  // 沒有 Z 的是「當地時間」，Google 匯出的學校日曆就是台灣時間
  const utc = z ? Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) : Date.UTC(+y, +mo - 1, +d, +h - 8, +mi, +s)
  return new Date(utc + 8 * 3600e3).toISOString().slice(0, 10)
}

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function parseIcs(text) {
  // 長的一行會被折成好幾行（下一行開頭是空白）
  const unfolded = text.replace(/\r?\n[ \t]/g, '')
  const events = []
  for (const block of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const body = block.split('END:VEVENT')[0]
    const get = (key) => body.match(new RegExp(`^${key}(?:;[^:\\n]*)?:(.*)$`, 'm'))?.[1]?.trim() ?? ''
    const title = fixTitle(get('SUMMARY').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/gi, ' ').trim())
    const rawStart = get('DTSTART')
    const rawEnd = get('DTEND')
    if (!title || !rawStart || get('STATUS') === 'CANCELLED') continue
    const allDay = /^\d{8}$/.test(rawStart)
    const start = toTaipeiDate(rawStart)
    if (!start) continue
    // 全天事項的 DTEND 是「隔天」（不含），網站的 end 是「最後一天」（含）
    let end = rawEnd ? toTaipeiDate(rawEnd) : null
    if (end && allDay) end = addDays(end, -1)
    events.push({ uid: get('UID'), title, start, end: end && end > start ? end : null })
  }
  return events
}

async function main() {
  const res = await fetch(ICS_URL)
  if (!res.ok) throw new Error(`學校日曆回應 HTTP ${res.status}`)
  const all = parseIcs(await res.text())

  const since = addDays(new Date().toISOString().slice(0, 10), -KEEP_DAYS_BACK)
  const seen = new Set()
  const events = []
  for (const e of all) {
    if ((e.end ?? e.start) < since) continue
    const type = classify(e.title)
    if (!type) continue
    // 學校日曆偶爾同一件事登兩次（例如「期末評量」跨兩段時間），同一天同名的只留一筆
    const key = `${e.start}|${e.title}`
    if (seen.has(key)) continue
    seen.add(key)
    events.push({ id: `school-${e.start}-${events.length}`, title: e.title, type, start: e.start, ...(e.end && { end: e.end }) })
  }
  events.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title))

  const out = { source: '臺中高工教務處行事曆（Google 日曆 reg@tcivs.tc.edu.tw）', fetchedAt: new Date().toISOString(), events }
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
  const count = (t) => events.filter((e) => e.type === t).length
  console.log(`學校行事曆：${events.length} 筆（考試 ${count('exam')}、活動 ${count('activity')}、放假 ${count('holiday')}），略過 ${all.length - events.length} 筆`)
}

main().catch((err) => {
  console.warn(`⚠ 抓學校行事曆失敗：${err.message}`)
  if (existsSync(OUT)) {
    const prev = JSON.parse(readFileSync(OUT, 'utf8'))
    console.warn(`  保留上一次的資料（${prev.fetchedAt}，${prev.events.length} 筆）`)
  } else {
    writeFileSync(OUT, JSON.stringify({ source: '', fetchedAt: null, events: [] }, null, 2) + '\n')
    console.warn('  沒有上一次的資料，先寫入空的檔案')
  }
})
