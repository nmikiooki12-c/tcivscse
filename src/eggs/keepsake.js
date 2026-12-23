// 十二顆都找到的紀念卡：1080 × 1350，十二顆蛋照找到的順序排成一圈（最早的在十二點鐘方向），中間是名字和日期。
// EggFinale.vue 直接把這張畫出來給人看，存下來的就是同一張。
import { boxImage, cellRect } from './box'

const W = 1080
const H = 1350
const FONT = "'Taipei Sans TC', 'Noto Sans TC', 'PingFang TC', sans-serif"
const day = (iso) => {
  const d = new Date(iso)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

/** eggs：[{ id, at }]，照找到的時間排好；name：可以是空的（沒登入） */
export async function paintKeepsake(canvas, { eggs, name }) {
  const box = await boxImage().catch(() => null)
  await Promise.all(['700 92px', '700 44px', '500 34px'].map((f) => document.fonts?.load(`${f} ${FONT}`, '全部找到了科網的十二顆彩蛋台中高工資訊科學會' + (name || '')))).catch(() => {})
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  const dark = document.documentElement.dataset.theme === 'dark'
  g.fillStyle = dark ? '#17161b' : '#ffffff'
  g.fillRect(0, 0, W, H)
  const cx = W / 2
  const cy = 590
  const R = 392
  eggs.forEach((e, i) => {
    const a = (i / Math.max(12, eggs.length)) * Math.PI * 2
    g.save()
    g.translate(cx + Math.sin(a) * R, cy - Math.cos(a) * R)
    if (box) g.drawImage(box, ...cellRect(e.id), -73, -94, 146, 187)
    g.restore()
  })
  const main = dark ? '#f1f0f4' : '#1b1a20'
  const soft = dark ? '#a9a6b3' : '#6d6978'
  g.textAlign = 'center'
  g.fillStyle = main
  g.font = `700 92px ${FONT}`
  g.fillText('全部', cx, cy - 22)
  g.fillText('找到了', cx, cy + 86)
  g.font = `500 34px ${FONT}`
  g.fillStyle = soft
  const first = eggs[0]?.at
  const last = eggs.at(-1)?.at
  if (first && last) g.fillText(day(first) === day(last) ? day(first) : `${day(first)} – ${day(last)}`, cx, cy + 156)
  // 下面一行：左邊是誰，右邊是哪裡
  g.textAlign = 'left'
  g.fillStyle = main
  g.font = `700 44px ${FONT}`
  g.fillText(name || '科網的十二顆彩蛋', 84, 1236)
  g.textAlign = 'right'
  g.fillStyle = soft
  g.font = `500 32px ${FONT}`
  g.fillText('台中高工資訊科學會', W - 84, 1234)
}
