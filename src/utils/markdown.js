// 共學筆記的 Markdown 轉譯。安全原則：先把整段文字做 HTML escape，再只套用固定幾種安全標籤，
// 所以使用者輸入「不可能」產生 <script>、事件屬性或其他 HTML（XSS 由設計保證，不靠黑名單）。
// 連結網址一律過 safeUrl（只接受 http/https）。不引入外部套件：這台沒 Node 無法更新 package-lock，
// 而且自己寫 escape-first 比「marked + DOMPurify」更可控、更不會因為設定漏洞被繞過。
//
// 支援的語法（學生寫筆記夠用的子集）：
//   # ## ### 標題、**粗體**、*斜體* / _斜體_、`行內程式碼`、```程式碼區塊```、
//   > 引用、- / * / + 清單、1. 編號清單、--- 分隔線、[文字](網址) 連結、段落。
import { safeUrl } from './safeUrl'

/** 把 HTML 的特殊字元換成實體，之後只有本檔產生的標籤會是真正的 HTML */
export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// 行內語法。先把「行內程式碼」「連結」抽成佔位符（內容已轉成安全 HTML），
// 其餘文字整段 escape 後再套粗體／斜體，最後把佔位符放回去。
// 佔位符用 \u0000…\u0000：escape 不會動到它，粗體／斜體的正規式也不會誤比對。
function inline(raw) {
  const tokens = []
  const hold = (html) => `\u0000${tokens.push(html) - 1}\u0000`

  let s = String(raw ?? '')
  // `行內程式碼`：裡面的內容不再做任何其他處理
  s = s.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code>${escapeHtml(code)}</code>`))
  // [文字](網址)：網址過 safeUrl；不安全就整段留著（之後被 escape 成純文字）
  // 長度設上限：很長的一行全是「[」時不會跑很久
  s = s.replace(/\[([^\]\n]{1,200})\]\(([^)\s]{1,500})\)/g, (m, label, url) => {
    const safe = safeUrl(url)
    return safe
      ? hold(`<a href="${escapeHtml(safe)}" target="_blank" rel="noopener nofollow ugc">${escapeHtml(label)}</a>`)
      : m
  })
  // 其餘文字一律 escape（使用者的 < > & 等都變成純文字）
  s = escapeHtml(s)
  // 在「已經安全」的文字上套粗體、斜體
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*/g, '$1<em>$2</em>')
  s = s.replace(/(^|[^\w])_(?!\s)([^_\n]+?)_(?!\w)/g, '$1<em>$2</em>')
  // 放回佔位符
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)] ?? '')
}

/**
 * 把 Markdown 轉成「安全的」HTML 字串，可直接用 v-html 顯示。
 * 回傳的字串只會含本檔產生的標籤，使用者文字都經過 escape。
 */
export function renderMarkdown(src) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n')
  const out = []
  let para = []
  const flushPara = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`)
    para = []
  }

  let i = 0
  while (i < lines.length) {
    const line = lines[i]

    // 程式碼區塊 ```
    if (/^\s*```/.test(line)) {
      flushPara()
      const code = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++])
      i++ // 跳過結尾的 ```
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
      continue
    }

    // 標題 #（# → h2、## → h3、### → h4，配合設計系統的字級）
    const h = line.match(/^(#{1,3})\s+(.+?)\s*#*$/)
    if (h) {
      flushPara()
      const level = h[1].length + 1
      out.push(`<h${level}>${inline(h[2])}</h${level}>`)
      i++
      continue
    }

    // 分隔線 --- *** ___
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushPara()
      out.push('<hr>')
      i++
      continue
    }

    // 引用 >
    if (/^\s*>\s?/.test(line)) {
      flushPara()
      const quote = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ''))
      out.push(`<blockquote>${inline(quote.join(' '))}</blockquote>`)
      continue
    }

    // 清單：- * + 或 1.
    const ul = /^\s*[-*+]\s+/
    const ol = /^\s*\d+\.\s+/
    if (ul.test(line) || ol.test(line)) {
      flushPara()
      const ordered = ol.test(line)
      const re = ordered ? ol : ul
      const items = []
      while (i < lines.length && re.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(re, ''))}</li>`)
      const tag = ordered ? 'ol' : 'ul'
      out.push(`<${tag}>${items.join('')}</${tag}>`)
      continue
    }

    // 空行 = 段落分隔
    if (!line.trim()) {
      flushPara()
      i++
      continue
    }

    // 其餘累積成一段
    para.push(line.trim())
    i++
  }
  flushPara()
  return out.join('\n')
}

/** 取純文字摘要（列表預覽用）：去掉 markdown 符號，截到 n 個字 */
export function markdownExcerpt(src, n = 120) {
  const text = String(src ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]\n]{0,200}\]\([^)\n]{0,500}\)/g, ' ')
    .replace(/\[([^\]\n]{1,200})\]\([^)\n]{0,500}\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > n ? text.slice(0, n).trimEnd() + '…' : text
}
