// 分享圖（限動 1080 × 1920）：上面是 n 顆珠子排成的數字，下面幾行字。重要的東西都在中間，不會被 IG 的頭像列和回覆列擋到。
// 圖只在自己的裝置上畫，不會傳出去。不寫彩蛋和遊戲的名字。
import { LOGO_PATH } from '../constants/logo'
import { CARD } from './scene'

const SANS = "'Space Grotesk', 'Taipei Sans TC', 'PingFang TC', 'Microsoft JhengHei UI', sans-serif"
const X = CARD.digits.x
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`

/** 底和字（不含珠子）。who：名字和班級，空的就不寫；fonts：離線畫的時候換字型 */
export async function paintCard(canvas, { term, n, rows, who = '', inks, sans = SANS }) {
  const all = `${term.label}學校上課天從到科網 0123456789/,${who}${rows.flat().join('')}`
  if (typeof document !== 'undefined')
    await Promise.race([Promise.all(["700 60px 'Taipei Sans TC'", "500 40px 'Taipei Sans TC'", "700 60px 'Space Grotesk'"].map((f) => document.fonts?.load(f, all).catch(() => {}))), new Promise((r) => setTimeout(r, 2500))])
  canvas.width = CARD.w
  canvas.height = CARD.h
  const g = canvas.getContext('2d')
  g.fillStyle = css(inks.violet)
  g.fillRect(0, 0, CARD.w, CARD.h)
  g.textBaseline = 'alphabetic'
  const text = (s, x, y, size, weight, a = 1, align = 'left') => {
    g.textAlign = align
    g.font = `${weight} ${size}px ${sans}`
    g.fillStyle = css(inks.white, a)
    g.fillText(s, x, y)
  }
  text(who || term.label, X, 286, 46, 700)
  text(who ? `${term.label}，學校上課` : '學校上課', X, 346, 40, 500, 0.82)
  text('天', X, 1056, 64, 700)
  text(`${mdOf(term.start)} 到 ${mdOf(term.end)}`, X + 84, 1054, 40, 500, 0.82)
  let y = 1130
  for (const [k, v] of rows) {
    g.fillStyle = css(inks.white, 0.26)
    g.fillRect(X, y, CARD.w - X * 2, 2)
    text(k, X, y + 75, 42, 500, 0.86)
    let size = 54
    g.font = `700 ${size}px ${sans}`
    while (g.measureText(v).width > 500 && size > 30) g.font = `700 ${--size}px ${sans}`
    text(v, CARD.w - X, y + 77, size, 700, 1, 'right')
    y += 120
  }
  // 標誌：原稿 1000 × 1000，圖形在中間 176–824
  if (typeof Path2D !== 'undefined') {
    g.save()
    g.translate(X - 12, 1650)
    g.scale(72 / 648, 72 / 648)
    g.translate(-176, -176)
    g.fillStyle = css(inks.white)
    g.save()
    g.transform(0.871502, 0, 0, 0.871502, 91.765511, 81.455014)
    g.fill(new Path2D(LOGO_PATH))
    g.restore()
    g.beginPath()
    g.arc(527.5, 782.4, 31.3, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
  text('tcivs-cse.web.app', X + 72, 1699, 38, 500, 0.9)
}
const mdOf = (d) => `${d.getMonth() + 1}/${d.getDate()}`
