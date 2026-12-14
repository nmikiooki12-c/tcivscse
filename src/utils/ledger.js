// 科費帳本的純函式（不碰 Firebase）：前台、後台和 scripts/import-fees.mjs 共用。
export const formatMoney = (n) => `$${Math.abs(n).toLocaleString('en-US')}`
export const signedMoney = (n) => `${n < 0 ? '−' : ''}${formatMoney(n)}`

const toInt = (v) => {
  const t = String(v ?? '').replace(/[,\s$＄元]/g, '').replace(/^[−–]/, '-')
  if (t === '' || t === '-') return 0
  return /^-?\d+$/.test(t) ? Number(t) : NaN
}

/**
 * 解析從試算表複製（Tab 分隔）或 CSV 的帳本。
 * 認得的欄位：用途（或項目）、餘額、收入、支出、結算；第一列要是標題。
 * 回傳 { rows: [{ title, kind, amount }], opening, closing, problems: [字串] }
 */
export function parseLedger(text) {
  let lines = String(text ?? '').replace(/\r/g, '').split('\n').filter((l) => l.trim())
  // 試算表上面可能有大標題列：從有「收入」「支出」的那一列開始算
  const headAt = lines.findIndex((l) => l.includes('收入') && l.includes('支出'))
  if (headAt > 0) lines = lines.slice(headAt)
  const problems = []
  if (!lines.length) return { rows: [], opening: 0, closing: null, problems: ['沒有貼上任何內容'] }
  const sep = lines[0].includes('\t') ? '\t' : ','
  const split = (l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''))
  const head = split(lines[0])
  const col = (...names) => head.findIndex((h) => names.some((n) => h.includes(n)))
  const iTitle = col('用途', '項目', '說明')
  const iOpen = col('餘額')
  const iIn = col('收入')
  const iOut = col('支出')
  const iEnd = col('結算', '結餘')
  if (iTitle < 0 || iIn < 0 || iOut < 0) {
    return { rows: [], opening: 0, closing: null, problems: ['第一列要有「用途」「收入」「支出」這幾個標題，請連標題一起複製'] }
  }
  const rows = []
  let opening = 0
  let run = null
  let closing = null
  lines.slice(1).forEach((line, i) => {
    const c = split(line)
    const n = i + 2
    const title = (c[iTitle] ?? '').slice(0, 100)
    const inc = toInt(c[iIn])
    const out = toInt(c[iOut])
    const end = iEnd >= 0 ? toInt(c[iEnd]) : NaN
    if (!title && !inc && !out) return
    if (Number.isNaN(inc) || Number.isNaN(out) || inc < 0 || out < 0) {
      problems.push(`第 ${n} 列「${title || '（沒有用途）'}」的金額看不懂，要是整數`)
      return
    }
    if (!title) problems.push(`第 ${n} 列沒有用途，先寫成「未填用途」`)
    if (run === null) {
      opening = iOpen >= 0 ? toInt(c[iOpen]) : 0
      if (Number.isNaN(opening)) {
        problems.push(`第 ${n} 列的餘額看不懂，上期結餘先當 0`)
        opening = 0
      }
      run = opening
    }
    const name = title || '未填用途'
    if (inc) rows.push({ title: name, kind: 'income', amount: inc })
    if (out) rows.push({ title: name, kind: 'expense', amount: out })
    run += inc - out
    if (!Number.isNaN(end)) {
      if (end !== run) problems.push(`第 ${n} 列「${name}」試算表寫結算 ${signedMoney(end)}，照前面加減應該是 ${signedMoney(run)}`)
      closing = end
    }
  })
  if (!rows.length && !problems.length) problems.push('沒有找到任何一筆收入或支出')
  return { rows, opening, closing, problems }
}
