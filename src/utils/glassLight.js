// 液態玻璃的「亮光」：滑鼠或手指底下那片玻璃微微亮起來（base.css 的 ::before／.btn::after 用 --gx/--gy 畫）。
//   - 滑鼠：移到玻璃（.glass／.lg）或按鈕（.btn）上，光跟著走，離開就熄掉
//   - 手指：按下去的地方亮一下，放開慢慢熄掉
// 只改那一片玻璃自己的 CSS 變數，一個畫面最多改一次。「減少動態效果」不做。
import { reducedMotion } from '@/utils/motion'

const LIT = '.btn, .glass, .lg'

export function startGlassLight() {
  if (typeof window === 'undefined') return
  let cur = null
  let x = 0
  let y = 0
  let raf = 0
  const off = (el) => {
    el.classList.remove('is-lit')
    // 按鈕的光是淡出的，位置留著；玻璃面板的光直接移走
    if (!el.classList.contains('btn')) {
      el.style.removeProperty('--gx')
      el.style.removeProperty('--gy')
    }
  }
  const paint = () => {
    raf = 0
    if (!cur) return
    const r = cur.getBoundingClientRect()
    cur.style.setProperty('--gx', `${Math.round(x - r.left)}px`)
    cur.style.setProperty('--gy', `${Math.round(y - r.top)}px`)
    cur.classList.add('is-lit')
  }
  const aim = (e) => {
    if (reducedMotion()) return
    const el = e.target instanceof Element ? e.target.closest(LIT) : null
    if (el !== cur) {
      if (cur) off(cur)
      cur = el
    }
    if (!cur) return
    x = e.clientX
    y = e.clientY
    if (!raf) raf = requestAnimationFrame(paint)
  }
  const out = () => {
    if (cur) off(cur)
    cur = null
  }
  const passive = { passive: true }
  document.addEventListener('pointermove', (e) => (e.pointerType === 'mouse' || cur) && aim(e), passive)
  document.addEventListener('pointerdown', (e) => e.pointerType !== 'mouse' && aim(e), passive)
  for (const type of ['pointerup', 'pointercancel']) {
    document.addEventListener(type, (e) => e.pointerType !== 'mouse' && setTimeout(out, 90), passive)
  }
  document.documentElement.addEventListener('pointerleave', out)
}
