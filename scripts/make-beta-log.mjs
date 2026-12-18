// 內測更新日誌 PDF：把 CHANGELOG.md 裡內部測試期間（v0.x）的每一版整理成一份正式文件（黑白、A4、可列印）。
// 產生 docs/beta-changelog/beta-changelog.tex（LaTeX 原始檔，一起 commit），再用 XeLaTeX 編成 public/docs/beta-changelog.pdf。
// 正式上線後版本日誌頁（/changelog）只列 v1.0.0 起的版本，v0.x 改成附這份 PDF。
// 用法：npm run beta-pdf（要先裝 XeLaTeX：Ubuntu 是 texlive-xetex texlive-lang-chinese fonts-noto-cjk）。
// CHANGELOG.md 的 v0.x 有改（正式上線前最後一版）就重跑一次，PDF 和 .tex 一起 commit。
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const TEX_DIR = join(root, 'docs/beta-changelog')
const TEX = join(TEX_DIR, 'beta-changelog.tex')
const PDF_OUT = join(root, 'public/docs/beta-changelog.pdf')

// ── 讀 CHANGELOG.md（跟 src/utils/changelog.js 同一套規則）──────────────
const DIGITS = { 零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
function zhNumber(s) {
  if (/^\d+$/.test(s)) return Number(s)
  let total = 0
  let cur = 0
  for (const ch of s) {
    if (ch in DIGITS) cur = DIGITS[ch]
    else if (ch === '十') (total += (cur || 1) * 10), (cur = 0)
    else if (ch === '百') (total += (cur || 1) * 100), (cur = 0)
    else return null
  }
  return total + cur
}
const semver = (mark) => {
  const p = mark.replace(/^v/, '').split('.').map((x) => x.replace(/\D/g, '') || '0')
  while (p.length < 3) p.push('0')
  return `v${p.slice(0, 3).join('.')}`
}
const HEAD = /^##\s+(\d{4}-\d{2}-\d{2})\s*(?:（([^）]+)）)?\s*(.*)$/

function parse(text) {
  const out = []
  let cur = null
  for (const line of text.split('\n')) {
    const h = line.match(HEAD)
    if (h) {
      const [, date, mark, rest] = h
      let version = ''
      let title = rest.trim()
      if (mark && /^v?\d/.test(mark)) version = semver(mark)
      else if (mark) {
        const n = zhNumber(mark)
        if (n != null) version = `v0.${n}.0`
      } else if (title.startsWith('之前')) {
        version = 'v0.0.0'
        title = '最早的版本'
      }
      cur = { date, version, title, items: [], early: title === '最早的版本' }
      out.push(cur)
      continue
    }
    const t = line.trim()
    if (!cur || !t.startsWith('- ')) continue
    let body = t.slice(2).replace(/[，,]?\s*詳見\s*`?git log`?/, '')
    const k = body.match(/^\[(新增|改進|修正|移除)\]\s*/)
    if (k) body = body.slice(k[0].length)
    cur.items.push({ kind: k?.[1] ?? '', body })
  }
  return out.filter((r) => r.version)
}

// 同一個版本號出現兩次（舊的中文編號和新的 vX.Y.Z 撞號）時，後面那個加上 -b 區分
const all = parse(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'))
const beta = all.filter((r) => r.version.startsWith('v0.')).reverse() // 由舊到新
const seen = new Map()
for (const r of beta) {
  const n = seen.get(r.version) ?? 0
  seen.set(r.version, n + 1)
  r.label = n ? `${r.version}（${n + 1}）` : r.version
}

// ── 轉成 LaTeX ────────────────────────────────────────────────────────
const esc = (s) =>
  s
    .replace(/\s*↗/g, '')
    .replace(/⋯/g, '…')
    .replace(/⌘/g, 'Cmd')
    .replace(/[\\{}$&#^_%~]/g, (c) =>
    ({ '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', $: '\\$', '&': '\\&', '#': '\\#', '^': '\\^{}', _: '\\_{}', '%': '\\%', '~': '\\textasciitilde{}' })[c]
  )
const inline = (s) => {
  let out = ''
  let last = 0
  const re = /\*\*(.+?)\*\*|`([^`]+)`/g
  let m
  while ((m = re.exec(s))) {
    out += esc(s.slice(last, m.index))
    out += m[1] != null ? `\\textbf{${esc(m[1])}}` : `\\code{${esc(m[2])}}`
    last = re.lastIndex
  }
  return out + esc(s.slice(last))
}
const zhDate = (d) => d.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1 年 $2 月 $3 日')
const count = (k) => beta.reduce((n, r) => n + r.items.filter((i) => i.kind === k).length, 0)
const totalItems = beta.reduce((n, r) => n + r.items.length, 0)
const first = beta[0]
const last = beta[beta.length - 1]

const rows = beta
  .map((r, i) => `${i + 1} & \\code{${esc(r.label)}} & ${r.early ? '之前' : esc(r.date.slice(5).replace('-', '/'))} & ${inline(r.title || '（未訂標題）')} & ${r.items.length} \\\\`)
  .join('\n')

const sections = beta
  .map((r) => {
    const items = r.items.length
      ? `\\begin{itemize}\n${r.items.map((i) => `  \\item ${i.kind ? `\\kind{${i.kind}}` : ''}${inline(i.body)}`).join('\n')}\n\\end{itemize}`
      : '（本版無條列內容）'
    return `\\release{${esc(r.label)}}{${r.early ? `${zhDate(r.date)}以前` : zhDate(r.date)}}{${inline(r.title || '（未訂標題）')}}\n${items}`
  })
  .join('\n\n')

const tex = String.raw`% 本檔由 scripts/make-beta-log.mjs 從 CHANGELOG.md 產生，請改 CHANGELOG.md 後重跑 npm run beta-pdf，不要直接改這裡。
\documentclass[11pt,a4paper]{article}
\usepackage[a4paper,top=28mm,bottom=26mm,left=25mm,right=25mm,headsep=8mm,footskip=12mm]{geometry}
\usepackage{fontspec}
\usepackage[AutoFakeBold=2.5]{xeCJK}
\setmainfont{TeX Gyre Termes}
\setsansfont{TeX Gyre Heros}
\setmonofont{DejaVu Sans Mono}[Scale=0.84]
\setCJKmainfont{Noto Serif CJK TC}[BoldFont=Noto Serif CJK TC Bold]
\setCJKsansfont{Noto Sans CJK TC}[BoldFont=Noto Sans CJK TC Bold]
\setCJKmonofont{Noto Sans Mono CJK TC}
\xeCJKsetup{CheckSingle=true}
\usepackage{longtable,booktabs,array,enumitem,fancyhdr,lastpage,titlesec,xcolor}
\linespread{1.32}
\setlength{\parindent}{0pt}
\setlength{\parskip}{0.5em}
\newcommand{\code}[1]{\texttt{#1}}
% 類別：【新增】這種黑白標記，等寬好對齊
\newcommand{\kind}[1]{\textsf{\bfseries 【#1】}}
\newcommand{\release}[3]{%
  \par\addvspace{1.1em}\nopagebreak
  {\sffamily\bfseries\large \texttt{\normalsize #1}\quad #3\par}\nopagebreak
  {\small 發布日期：#2\par}\nopagebreak\vspace{-0.3em}\nopagebreak}
\setlist[itemize]{leftmargin=1.6em,itemsep=0.15em,topsep=0.3em,label=\textbullet}
\titleformat{\section}{\sffamily\bfseries\Large}{}{0pt}{}[{\vspace{0.2em}\titlerule[0.8pt]}]
\titlespacing*{\section}{0pt}{1.6em}{0.9em}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[L]{\small\sffamily 臺中高工資訊科學會}
\fancyhead[R]{\small\sffamily 資訊科科網　內測更新日誌}
\fancyfoot[C]{\small 第 \thepage{} 頁，共 \pageref{LastPage} 頁}
\renewcommand{\headrulewidth}{0.4pt}
\fancypagestyle{first}{\fancyhf{}\renewcommand{\headrulewidth}{0pt}\fancyfoot[C]{\small 第 \thepage{} 頁，共 \pageref{LastPage} 頁}}

\begin{document}
\thispagestyle{first}

\begin{center}
{\sffamily 臺中市立臺中高級工業職業學校　資訊科學會\par}
\vspace{1.2em}
{\sffamily\bfseries\fontsize{26}{34}\selectfont 資訊科科網\par}
\vspace{0.3em}
{\sffamily\bfseries\fontsize{20}{28}\selectfont 內部測試更新日誌\par}
\vspace{0.6em}
{\small \code{tcivs-cse.web.app}\par}
\end{center}
\vspace{1em}
\noindent\rule{\linewidth}{1.2pt}
\vspace{-0.4em}

\begin{center}
\renewcommand{\arraystretch}{1.35}
\begin{tabular}{>{\sffamily\bfseries}p{0.2\linewidth}p{0.68\linewidth}}
文件名稱 & 資訊科科網內部測試更新日誌 \\
適用版本 & \code{${first.version}} 至 \code{${last.version}}，共 ${beta.length} 版 \\
期　　間 & ${zhDate(first.date)}以前至 ${zhDate(last.date)} \\
正式版本 & \code{v1.0.0}，2026 年 12 月 21 日上午 8 時正式上線 \\
製作單位 & 台中高工資訊科學會（架設、維護、管理及開發），Claude 協作及開發 \\
\end{tabular}
\end{center}
\noindent\rule{\linewidth}{0.4pt}

\section*{壹、說明}
\begin{enumerate}[label=\arabic*、,leftmargin=2em,itemsep=0.2em]
\item 本文件整理資訊科科網正式上線（\code{v1.0.0}）前，開發及內部測試期間各版本的更新內容，作為紀錄。
\item 正式上線後，網站「版本日誌」頁只列 \code{v1.0.0} 以後的正式版本；內部測試期間的內容以本文件為準。
\item 版本號為「主版本.次版本.修正」：大改版加主版本，新增功能或修改畫面加次版本，只修正小問題加修正。
\item 每一條更新前標示類別：\kind{新增}新功能、\kind{改進}原有功能變得更好、\kind{修正}修正錯誤、\kind{移除}拿掉的功能；早期版本未標類別。
\item 各版本依發布日期由舊到新排列。本科網與解題系統（OJ）隸屬不同作者，解題系統的更新不在本文件內。
\end{enumerate}

\section*{貳、統計}
\begin{center}
\renewcommand{\arraystretch}{1.3}
\begin{tabular}{cccccc}
\toprule
\textsf{\bfseries 版本數} & \textsf{\bfseries 更新條數} & \textsf{\bfseries 新增} & \textsf{\bfseries 改進} & \textsf{\bfseries 修正} & \textsf{\bfseries 移除} \\
\midrule
${beta.length} & ${totalItems} & ${count('新增')} & ${count('改進')} & ${count('修正')} & ${count('移除')} \\
\bottomrule
\end{tabular}
\end{center}

\section*{參、版本一覽}
{\small
\renewcommand{\arraystretch}{1.25}
\begin{longtable}{@{}r>{\raggedright}p{0.16\linewidth}c>{\raggedright\arraybackslash}p{0.52\linewidth}r@{}}
\toprule
\textsf{\bfseries 序} & \textsf{\bfseries 版本} & \textsf{\bfseries 日期} & \textsf{\bfseries 標題} & \textsf{\bfseries 條數} \\
\midrule
\endhead
\bottomrule
\endfoot
${rows}
\end{longtable}}

\section*{肆、各版本更新內容}
${sections}

\vspace{2em}
\noindent\rule{\linewidth}{0.4pt}
{\small 本文件由 \code{CHANGELOG.md} 自動整理產生。原始碼：\code{github.com/nmikiooki12-c/tcivscse}\par}
\end{document}
`

mkdirSync(TEX_DIR, { recursive: true })
writeFileSync(TEX, tex)
console.log(`寫好 ${TEX}（${beta.length} 版、${totalItems} 條）`)

// 編兩次：第二次才有「共幾頁」
try {
  for (let i = 0; i < 2; i++) execFileSync('xelatex', ['-interaction=nonstopmode', '-halt-on-error', 'beta-changelog.tex'], { cwd: TEX_DIR, stdio: i ? 'inherit' : 'ignore' })
} catch (e) {
  console.error('XeLaTeX 編譯失敗，看 docs/beta-changelog/beta-changelog.log')
  process.exit(1)
}
mkdirSync(dirname(PDF_OUT), { recursive: true })
copyFileSync(join(TEX_DIR, 'beta-changelog.pdf'), PDF_OUT)
console.log(`PDF：${PDF_OUT}`)
