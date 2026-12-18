// 液態玻璃的「亮光」：有滑鼠的電腦上，滑鼠底下那片玻璃（.glass／.lg）微微亮起來（base.css 的 ::before 用 --gx/--gy 畫）。
// 只改那一片玻璃自己的 CSS 變數，一個畫面最多改一次；滑鼠離開就熄掉。手機、「減少動態效果」都不做。
import { reducedMotion } from '@/utils/motion'

export function startGlassLight() {
  if (typeof window === 'undefined' || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  let cur = null
  let x = 0
  let y = 0
  let raf = 0
  const off = (el) => {
    el.style.removeProperty('--gx')
    el.style.removeProperty('--gy')
  }
  const paint = () => {
    raf = 0
    if (!cur) return
    const r = cur.getBoundingClientRect()
    cur.style.setProperty('--gx', `${Math.round(x - r.left)}px`)
    cur.style.setProperty('--gy', `${Math.round(y - r.top)}px`)
  }
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse' || reducedMotion()) return
      const el = e.target instanceof Element ? e.target.closest('.glass, .lg') : null
      if (el !== cur) {
        if (cur) off(cur)
        cur = el
      }
      if (!cur) return
      x = e.clientX
      y = e.clientY
      if (!raf) raf = requestAnimationFrame(paint)
    },
    { passive: true }
  )
  document.documentElement.addEventListener('pointerleave', () => {
    if (cur) off(cur)
    cur = null
  })
}
