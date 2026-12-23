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
