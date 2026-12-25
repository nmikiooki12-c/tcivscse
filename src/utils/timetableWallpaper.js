// 課表桌布：把一週課表畫成一張跟這支手機螢幕一樣大的圖，當鎖定畫面。
// 上面三成留白給時鐘、最下面留白給手電筒和相機；連著上的同一門課畫成一整塊，一眼看得出哪天有長的實習課。
// 圖只在自己的裝置上畫，不會傳出去。
const NAMES = ['', '一', '二', '三', '四', '五', '六']
const FONT = "'Space Grotesk', 'Taipei Sans TC', 'PingFang TC', 'Microsoft JhengHei UI', sans-serif"

export const WALL_STYLES = [
  { id: 'dark', label: '黑底', bg: '#101013', ink: '#f2f2f4', sub: 'rgba(255,255,255,0.5)', cell: 'rgba(255,255,255,0.08)', lab: '#8b3dff', labInk: '#ffffff', labSub: 'rgba(255,255,255,0.72)' },
  { id: 'light', label: '白底', bg: '#f3f2f5', ink: '#1a1a1f', sub: 'rgba(26,26,31,0.55)', cell: '#ffffff', lab: '#8b3dff', labInk: '#ffffff', labSub: 'rgba(255,255,255,0.75)' },
  { id: 'brand', label: '紫色', bg: '#8b3dff', ink: '#ffffff', sub: 'rgba(255,255,255,0.68)', cell: 'rgba(255,255,255,0.14)', lab: '#ffffff', labInk: '#5b14c9', labSub: 'rgba(91,20,201,0.7)' }
]
export const WALL_XMAS = { id: 'xmas', label: '聖誕', bg: '#1e4d3a', ink: '#ffffff', sub: 'rgba(255,255,255,0.66)', cell: 'rgba(255,255,255,0.11)', lab: '#f3e3c3', labInk: '#1e4d3a', labSub: 'rgba(30,77,58,0.7)', snow: true }
// 元旦版（12/31–1/3）：太陽從課表上緣升起來
export const WALL_NY = { id: 'newyear', label: '元旦', bg: '#2a1260', ink: '#ffffff', sub: 'rgba(255,255,255,0.7)', cell: 'rgba(255,255,255,0.12)', lab: '#ffb05c', labInk: '#2a1260', labSub: 'rgba(42,18,96,0.7)', sun: ['#38207c', '#5a2c7c', '#8a3d6d', '#c2584f', '#ffb05c'] }

/** 這支手機的螢幕大小（實際像素）；電腦上用常見的手機大小 */
export function phoneSize() {
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600
  if (!phone) return { w: 1179, h: 2556 }
  const r = Math.min(3, devicePixelRatio || 1)
  return { w: Math.round(Math.min(screen.width, screen.height) * r), h: Math.round(Math.max(screen.width, screen.height) * r) }
}

/** 連著的同一門課合成一塊：[{ from, to, subject }] */
export function blocksOf(lessons = []) {
  const out = []
  for (const l of lessons.slice().sort((a, b) => a.period - b.period)) {
    const p = out[out.length - 1]
    // 中午隔開：第 4、5 節就算同一門課也分兩塊
    const subject = l.subject.replace(/（.*?）|\(.*?\)/g, '').trim() || l.subject // 「選修（分組上課）」括號裡的字省略
    if (p && p.subject === subject && p.to === l.period - 1 && l.period !== 5) p.to = l.period
    else out.push({ from: l.period, to: l.period, subject })
  }
  return out
}

const isLab = (s) => /實習|專題/.test(s)

/** 把字塞進 w × h：從大字試到小字，回傳 { size, lines } */
function fit(ctx, text, w, h, max, min) {
  for (let size = max; size >= min; size -= 1) {
    ctx.font = `700 ${size}px ${FONT}`
    const lines = []
    let cur = ''
    for (const ch of text) {
      if (cur && ctx.measureText(cur + ch).width > w) lines.push(cur), (cur = ch)
      else cur += ch
    }
    lines.push(cur)
    // 最後一行只剩一個字很醜：從上一行借一個下來
    if (lines.length > 1 && lines[lines.length - 1].length === 1 && lines[lines.length - 2].length > 2) {
      const a = lines[lines.length - 2]
      lines[lines.length - 1] = a.slice(-1) + lines[lines.length - 1]
      lines[lines.length - 2] = a.slice(0, -1)
    }
    if (lines.length * size * 1.18 <= h) return { size, lines }
  }
  ctx.font = `700 ${min}px ${FONT}`
  return { size: min, lines: [text.slice(0, Math.max(1, Math.floor(w / min)))] }
}

/** days：{ 1: [{ period, subject }], … }；times：{ 1: '08:00', … }；title、note 寫在課表下面 */
export async function drawWallpaper(canvas, { days, times = {}, title = '', note = '', style, size = phoneSize() }) {
  const { w: W, h: H } = size
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const list = [1, 2, 3, 4, 5, ...((days[6] || []).length ? [6] : [])]
  const subjects = Object.values(days).flat().map((l) => l.subject).join('')
  // 台北黑體是切片下載的：先叫瀏覽器把要用到的字抓好，畫出來才不會變成別的字型
  await Promise.race([
    document.fonts?.load(`700 40px 'Taipei Sans TC'`, `${subjects}${title}${note}一二三四五六`).catch(() => {}),
    new Promise((r) => setTimeout(r, 2500))
  ])

  ctx.fillStyle = style.bg
  ctx.fillRect(0, 0, W, H)
  if (style.snow) {
    // 固定的亂數，每次畫都一樣
    let s = 7
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = 0.12 + rnd() * 0.4
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(rnd() * W, rnd() * H, W * (0.002 + rnd() * 0.005), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  if (style.sun) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, W, H * 0.325)
    ctx.clip()
    ;[0.78, 0.54, 0.36, 0.24, 0.15].forEach((r, i) => {
      ctx.fillStyle = style.sun[i]
      ctx.beginPath()
      ctx.arc(W / 2, H * 0.325, W * r, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.restore()
  }

  const maxP = Math.max(7, ...Object.values(days).flat().map((l) => l.period))
  const u = W / 100
  const left = u * 11.5
  const right = W - u * 5
  const top = H * 0.335
  const bottom = H * 0.845
  const gap = u * 1.1
  const noon = u * 2.6 // 第 4、5 節中間空一點：中午
  const head = u * 7
  const colW = (right - left - gap * (list.length - 1)) / list.length
  const rowH = (bottom - top - head - noon - gap * (maxP - 1)) / maxP
  const yOf = (p) => top + head + (p - 1) * (rowH + gap) + (p > 4 ? noon : 0)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  list.forEach((d, i) => {
    const x = left + i * (colW + gap)
    ctx.fillStyle = style.sub
    ctx.font = `700 ${u * 3.6}px ${FONT}`
    ctx.fillText(NAMES[d], x + colW / 2, top + head * 0.4)
    for (const b of blocksOf(days[d])) {
      const y = yOf(b.from)
      const h = yOf(b.to) + rowH - y
      const lab = isLab(b.subject)
      ctx.fillStyle = lab ? style.lab : style.cell
      ctx.beginPath()
      ctx.roundRect(x, y, colW, h, u * 2.4)
      ctx.fill()
      const f = fit(ctx, b.subject, colW - u * 2, h - u * 1.6, u * (b.to > b.from ? 4.8 : 4), u * 2.3)
      ctx.fillStyle = lab ? style.labInk : style.ink
      const lh = f.size * 1.18
      f.lines.forEach((t, j) => ctx.fillText(t, x + colW / 2, y + h / 2 + (j - (f.lines.length - 1) / 2) * lh + f.size * 0.04))
    }
  })
  // 左邊：第幾節和開始時間
  for (let p = 1; p <= maxP; p++) {
    const y = yOf(p) + rowH / 2
    ctx.fillStyle = style.ink
    ctx.font = `700 ${u * 3.2}px ${FONT}`
    ctx.fillText(String(p), left / 2 + u * 0.4, y - (times[p] ? u * 1.3 : 0))
    if (!times[p]) continue
    ctx.fillStyle = style.sub
    ctx.font = `500 ${u * 2}px ${FONT}`
    ctx.fillText(times[p], left / 2 + u * 0.4, y + u * 1.9)
  }
  ctx.fillStyle = style.sub
  ctx.textAlign = 'left'
  ctx.font = `700 ${u * 2.7}px ${FONT}`
  ctx.fillText(title, left, bottom + u * 4)
  ctx.textAlign = 'right'
  ctx.font = `500 ${u * 2.4}px ${FONT}`
  ctx.fillText(note, right, bottom + u * 4)
}
