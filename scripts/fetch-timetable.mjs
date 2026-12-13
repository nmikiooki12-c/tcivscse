// 從學校的課表網站抓資訊科六個班的班級課表，存成 src/data/timetable.json。
// 登入的同學（看得出是哪一班的）首頁「今天」會照這份課表顯示現在／下一節上什麼。
//
//   npm run timetable
//
// 來源：https://ns.tcivs.tc.edu.tw/html2100/index_class.htm （教務處排課系統匯出的網頁，Big5 編碼）
// - 每個班一頁（例如資訊一甲是 C305101.HTM），版面是用座標排的方塊，這裡照座標還原成「星期幾第幾節上什麼」
// - GitHub Actions 每次部署前都會跑一次，每天凌晨也會自動重新部署，所以學校換課表後最多晚一天
// - 抓失敗或解析出來的東西不對勁（某班幾乎沒有課）就保留上一次的檔案，不會讓部署失敗
// - 學校的頁面格式變了，解析就要改這裡（DAY_LEFT、格子的判斷）
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const BASE = 'https://ns.tcivs.tc.edu.tw/html2100/'
const OUT = fileURLToPath(new URL('../src/data/timetable.json', import.meta.url))

// 資訊科的班級代碼：C305 ＋ 年級 ＋ 班（01 甲、02 乙）
export const CLASSES = [
  { code: 'C305101', name: '資訊一甲' },
  { code: 'C305102', name: '資訊一乙' },
  { code: 'C305201', name: '資訊二甲' },
  { code: 'C305202', name: '資訊二乙' },
  { code: 'C305301', name: '資訊三甲' },
  { code: 'C305302', name: '資訊三乙' }
]

// 星期一到星期六那幾欄的左邊位置（px）
const DAY_LEFT = [214, 299, 383, 468, 552, 646]

const clean = (t) =>
  t
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, '')
    .replace(/[　\s]+/g, ' ')
    .trim()
// 全形數字、冒號轉半形
const half = (t) => t.replace(/[０-９：]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))

// 把頁面拆成一個個有座標的方塊
function boxes(html) {
  const out = []
  const re = /<P STYLE="([^"]*)">([\s\S]*?)<\/P>/gi
  let m
  while ((m = re.exec(html))) {
    const text = clean(m[2])
    if (!text) continue
    const num = (k) => Number((m[1].match(new RegExp(k + ':([\\d.]+)px', 'i')) || [])[1] ?? NaN)
    out.push({ top: num('Top'), left: num('Left'), width: num('Width'), text })
  }
  return out
}

export function parseClassPage(html) {
  const all = boxes(html)
  const term = all.find((b) => /學年度第\s*\d\s*學期/.test(b.text))?.text.replace(/\s/g, '') ?? ''

  // 下面那張「科目名稱／時數／授課教師」總表：拿來認老師的名字
  const headY = Math.min(...all.filter((b) => b.text === '授課教師').map((b) => b.top))
  const teacherCols = all.filter((b) => b.text === '授課教師' && b.top === headY).map((b) => b.left)
  const teachers = new Set(
    all
      .filter((b) => b.top > headY + 5 && b.top < headY + 200 && teacherCols.some((x) => Math.abs(b.left - x) < 8))
      .map((b) => b.text)
  )
  const tutor = all.find((b) => b.text.startsWith('導師'))
  if (tutor) all.filter((b) => Math.abs(b.top - tutor.top) < 4 && b.left > tutor.left + 30 && b.left < tutor.left + 200).forEach((b) => teachers.add(b.text))

  // 「本表自 115 年 08 月 30 日起至 116 年 01 月 20 日止」
  const fromBox = all.find((b) => b.text === '本表自')
  let from = null
  let to = null
  if (fromBox) {
    const nums = all
      .filter((b) => Math.abs(b.top - fromBox.top) < 4 && /^\d+$/.test(half(b.text)))
      .sort((a, b) => a.left - b.left)
      .map((b) => Number(half(b.text)))
    if (nums.length >= 6) {
      const d = (y, mo, da) => `${y + 1911}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`
      from = d(nums[0], nums[1], nums[2])
      to = d(nums[3], nums[4], nums[5])
    }
  }

  // 第幾節：左邊「１節」「２節」…的位置，每一節從標籤上面一點點開始，到下一節標籤之前
  const labels = all
    .filter((b) => /^\d節$/.test(half(b.text)) && b.left < 120)
    .map((b) => ({ period: Number(half(b.text)[0]), top: b.top }))
    .sort((a, b) => a.top - b.top)
  const rowOf = (top) => {
    let hit = null
    labels.forEach((l, i) => {
      const start = l.top - 12
      const end = labels[i + 1] ? labels[i + 1].top - 12 : l.top + 60
      if (top >= start && top < end) hit = l.period
    })
    return hit
  }
  const dayOf = (left) => {
    const i = DAY_LEFT.findIndex((x) => Math.abs(left - x) < 30)
    return i < 0 ? null : i + 1 // 1＝星期一
  }

  // 課表格子裡的字（不含整列的「早讀、升旗、午休」和下面的總表）
  const cells = new Map()
  for (const b of all) {
    if (b.top >= headY - 10 || b.width > 300) continue
    const day = dayOf(b.left)
    const period = rowOf(b.top)
    if (!day || !period) continue
    const key = `${day}-${period}`
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(b)
  }

  const days = {}
  for (const [key, list] of cells) {
    const [day, period] = key.split('-').map(Number)
    list.sort((a, b) => a.top - b.top || a.left - b.left)
    const subject = []
    const who = []
    const note = []
    for (const { text } of list) {
      if (teachers.has(text)) who.push(text)
      else if (/^共計|^詳見附表$/.test(text)) continue // 選修分組的說明
      else if (/^[A-Z]$/.test(text) || /\(\d+\)$/.test(text)) note.push(text) // 組別、教室
      else subject.push(text)
    }
    let name = subject.join('')
    if (name === '分組') name = '選修（分組上課）'
    if (!name && !who.length) continue
    ;(days[day] ||= []).push({ period, subject: name || '（未填科目）', teachers: [...new Set(who)], ...(note.length ? { note: [...new Set(note)].join(' ') } : {}) })
  }
  for (const d of Object.keys(days)) days[d].sort((a, b) => a.period - b.period)
  const count = Object.values(days).reduce((n, l) => n + l.length, 0)
  return { term, from, to, days, count }
}

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return new TextDecoder('big5').decode(await res.arrayBuffer())
}

async function main() {
  const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null
  const result = { source: BASE + 'index_class.htm', fetchedAt: new Date().toISOString(), term: '', from: null, to: null, classes: {} }
  let ok = 0
  for (const c of CLASSES) {
    try {
      const page = parseClassPage(await fetchText(BASE + c.code + '.HTM'))
      // 一週少於 15 節一定是解析壞了：用上次的
      if (page.count < 15) throw new Error(`只解析出 ${page.count} 節`)
      result.term ||= page.term
      result.from ||= page.from
      result.to ||= page.to
      result.classes[c.code] = { name: c.name, days: page.days }
      ok++
      console.log(`${c.name}：${page.count} 節`)
    } catch (err) {
      console.warn(`${c.name} 抓取失敗：${err.message}`)
      if (old?.classes?.[c.code]) result.classes[c.code] = old.classes[c.code]
    }
  }
  if (!ok) {
    console.warn('課表全部抓取失敗，保留上一次的檔案')
    return
  }
  if (!result.term && old) Object.assign(result, { term: old.term, from: old.from, to: old.to })
  writeFileSync(OUT, JSON.stringify(result, null, 1) + '\n')
  console.log(`已寫入 ${OUT}（${result.term}，${result.from} 到 ${result.to}）`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    // 不讓部署失敗
    console.warn('課表抓取失敗：', err.message)
  })
}
