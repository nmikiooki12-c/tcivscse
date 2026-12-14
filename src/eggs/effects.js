// 彩蛋的小特效：只用 CSS 動畫（樣式在 base.css 的「彩蛋特效」），播完就把加上的元素和 class 拿掉。
// 「減少動態效果」開著的話全部不播。
import { reducedMotion } from '@/utils/motion'
const reduced = () => reducedMotion()

function flashClass(cls, ms) {
  const root = document.documentElement
  root.classList.remove(cls)
  void root.offsetWidth
  root.classList.add(cls)
  setTimeout(() => root.classList.remove(cls), ms)
}

/** 眼睛還好嗎：整個畫面暈一下（晃動＋模糊） */
export function dizzy() {
  if (reduced()) return
  flashClass('egg-dizzy', 1400)
}

/** 開發者：畫面像訊號不良一樣閃幾下（切片位移） */
export function glitch() {
  if (reduced()) return
  flashClass('egg-glitch', 700)
}

/** 夜貓子：滿天星星亮起來，右上角升起一彎月亮 */
export function nightSky() {
  if (reduced()) return
  const sky = document.createElement('div')
  sky.className = 'egg-sky'
  sky.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 40; i++) {
    const s = document.createElement('i')
    s.style.left = `${Math.random() * 100}%`
    s.style.top = `${Math.random() * 70}%`
    s.style.animationDelay = `${Math.random() * 1.2}s`
    s.style.setProperty('--s', `${1 + Math.random() * 2.5}px`)
    sky.appendChild(s)
  }
  const moon = document.createElement('b')
  sky.appendChild(moon)
  document.body.appendChild(sky)
  setTimeout(() => sky.remove(), 4200)
}

/** 解鎖提示旁邊噴出一圈小方塊（像素碎片） */
export function burst(x, y) {
  if (reduced()) return
  const box = document.createElement('div')
  box.className = 'egg-burst'
  box.setAttribute('aria-hidden', 'true')
  box.style.left = `${x}px`
  box.style.top = `${y}px`
  for (let i = 0; i < 18; i++) {
    const p = document.createElement('i')
    const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3
    const d = 60 + Math.random() * 70
    p.style.setProperty('--dx', `${Math.cos(a) * d}px`)
    p.style.setProperty('--dy', `${Math.sin(a) * d - 30}px`)
    p.style.setProperty('--r', `${Math.random() * 360}deg`)
    box.appendChild(p)
  }
  document.body.appendChild(box)
  setTimeout(() => box.remove(), 1100)
}
