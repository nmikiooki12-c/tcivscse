// 訂閱到手機行事曆：建置完把學校行事曆（考試、活動、放假）寫成 dist/calendar.ics。
//
//   npm run build   （package.json 的 build 會在 vite build 之後跑這支）
//
// 手機或 Google 日曆「訂閱」這個網址後，會自己定期回來抓，所以行事曆有變動（每天凌晨重新部署）手機上也會跟著變。
// 只放學校行事曆（scripts/fetch-calendar.mjs 從教務處公開 Google 日曆抓的），都是公開資料。
// 出錯只會少了這個檔案，不會讓建置失敗。
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const SRC = fileURLToPath(new URL('../src/data/school-calendar.json', import.meta.url))
const TYPE = { exam: '考試', activity: '活動', holiday: '放假' }

// iCalendar 文字要跳脫 \ ; , 和換行
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const ymd = (s) => s.replaceAll('-', '')
// 整天的事件：結束日要寫「隔天」（不含）
function nextDay(s) {
  const d = new Date(`${s}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}
// 每行最多 75 bytes，超過要折行（下一行開頭一個空白）；中文一個字 3 bytes，不能切在字的中間
function fold(line) {
  const out = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const b = Buffer.byteLength(ch)
    if (bytes + b > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ''
      bytes = 0
    }
    cur += ch
    bytes += b
  }
  out.push(cur)
  return out.join('\r\n ')
}

try {
  const { events = [], fetchedAt } = JSON.parse(readFileSync(SRC, 'utf8'))
  const stamp = new Date(fetchedAt || Date.now()).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//tcivs-cse//calendar//ZH-TW',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:台中高工行事曆（資訊科科網）',
    'X-WR-CALDESC:考試、活動、放假。資料來自臺中高工教務處行事曆，由資訊科科網整理。',
    'X-WR-TIMEZONE:Asia/Taipei',
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H'
  ]
  for (const e of events) {
    if (!e?.id || !e.title || !/^\d{4}-\d{2}-\d{2}$/.test(e.start || '')) continue
    const end = /^\d{4}-\d{2}-\d{2}$/.test(e.end || '') ? e.end : e.start
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@tcivs-cse.web.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(e.start)}`,
      `DTEND;VALUE=DATE:${ymd(nextDay(end))}`,
      `SUMMARY:${esc(e.title)}`,
      `CATEGORIES:${TYPE[e.type] || '活動'}`,
      'TRANSP:TRANSPARENT',
      'URL:https://tcivs-cse.web.app/calendar',
      'END:VEVENT'
    )
  }
  lines.push('END:VCALENDAR')
  writeFileSync(`${DIST}calendar.ics`, lines.map(fold).join('\r\n') + '\r\n')
  console.log(`calendar.ics：${events.length} 個事項`)
} catch (err) {
  console.warn('calendar.ics 沒有產生：', err.message)
}
