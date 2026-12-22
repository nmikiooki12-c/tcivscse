// 匯出 CSV（後台「數據」）：加 BOM，Excel 打開中文不會亂碼。
// columns：[{ key, label, get?(row) }]
export function toCsv(rows, columns) {
  const cell = (v) => {
    if (v === null || v === undefined) return ''
    if (v instanceof Date) v = formatDateTime(v)
    let s = String(v)
    // 避免試算表把 = + - @ 開頭的內容當公式執行
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const head = columns.map((c) => cell(c.label)).join(',')
  const body = rows.map((r) => columns.map((c) => cell(c.get ? c.get(r) : r[c.key])).join(','))
  return '\ufeff' + [head, ...body].join('\r\n')
}

export function downloadCsv(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const pad = (n) => String(n).padStart(2, '0')
export function formatDateTime(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const todayStamp = () => {
  const d = new Date()
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}
