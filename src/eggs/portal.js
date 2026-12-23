// 從頁面跳進遊戲：被按的那個東西自己跳出來、變成遊戲裡的東西，飛到它在 3D 畫面裡的位置，再換成真的。
//   行事曆的今天 → 彈珠；版本號 → 一層樓板；選項列的白色膠囊 → 冰球
// launch() 由觸發的頁面叫：先把替身放在原地跳起來，跳到一半打開遊戲（畫面從替身的位置圓形展開）。
// arrive() 由 useGame3D 叫：3D 好了，給它「真的那個東西現在在螢幕哪裡」，替身飛過去、淡掉。
// 還在下載 3D 的時候替身會在中間輕輕彈，等於載入動畫。「減少動態效果」：不放替身，直接開。
import { ref } from 'vue'
import { reducedMotion } from '@/utils/motion'
import { buzz } from '@/utils/haptics'

/** 替身還在飛（遊戲先不要畫真的那個，說明卡也先不出來） */
export const flying = ref(false)

const LEAP = 640 // 跳起來到中間
const GLIDE = 480 // 飛到定位
const OPEN_AT = 0.42 // 跳到這裡時打開遊戲
const SIZE = { ball: 84, puck: 92, slab: 150 }
let trip = null

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const mix = (a, b, t) => a + (b - a) * t
const el = (cls, parent) => {
  const n = document.createElement('i')
  n.className = cls
  parent?.appendChild(n)
  return n
}

/** name：遊戲；from：頁面上那個元素；kind：ball | puck | slab */
export function launch(name, from, kind) {
  const open = () => window.dispatchEvent(new CustomEvent('egg-game', { detail: name }))
  cancel()
  const r = from?.getBoundingClientRect?.()
  if (reducedMotion() || !r?.width) {
    setOrigin(innerWidth / 2, innerHeight / 2)
    return open()
  }
  const css = getComputedStyle(from)
  const box = el(`egg-actor is-${kind}`)
  box.setAttribute('aria-hidden', 'true')
  const body = el('body', box)
  if (kind === 'slab') for (let i = 0; i < 9; i++) el('ply', body).style.setProperty('--z', i)
  else el('skin', body)
  // 起飛的樣子跟原本一樣（顏色、字），跳起來的時候褪掉
  const skin = el('from', box)
  skin.textContent = from.textContent.trim()
  Object.assign(skin.style, { width: `${r.width}px`, height: `${r.height}px`, margin: `${-r.height / 2}px 0 0 ${-r.width / 2}px`, color: css.color, font: css.font, background: css.backgroundColor, borderRadius: css.borderRadius })
  document.body.appendChild(box)
  const kept = from.style.visibility
  from.style.visibility = 'hidden'
  const size = SIZE[kind]
  trip = { box, body, skin, kind, size, from, kept, open, opened: false, t0: performance.now(), a: { x: r.left + r.width / 2, y: r.top + r.height / 2, s: Math.min(r.height * 1.1, size) / size }, goal: null, raf: 0 }
  flying.value = true
  buzz('good')
  frame()
  // 3D 一直下載不到：不要卡在那裡
  trip.quit = setTimeout(cancel, 12000)
}

/** goal() 回傳 { x, y, w, h }（螢幕座標的中心和大小），每一格重問一次，因為真的那個可能在動 */
export function arrive(goal) {
  if (trip) trip.goal = goal
}
export function cancel() {
  if (!trip) return
  const t = trip
  trip = null
  cancelAnimationFrame(t.raf)
  clearTimeout(t.quit)
  t.from.style.visibility = t.kept
  t.box.remove()
  flying.value = false
}
function setOrigin(x, y) {
  const s = document.documentElement.style
  s.setProperty('--egg-x', `${x}px`)
  s.setProperty('--egg-y', `${y}px`)
}

function frame() {
  const t = trip
  if (!t) return
  t.raf = requestAnimationFrame(frame)
  const now = performance.now()
  const k = Math.min(1, (now - t.t0) / LEAP)
  const hover = { x: innerWidth / 2, y: innerHeight * 0.5 }
  let x = mix(t.a.x, hover.x, ease(k))
  let y = mix(t.a.y, hover.y, k) - 4 * Math.min(190, 60 + t.a.y * 0.35) * k * (1 - k)
  let sx = mix(t.a.s, 1, Math.min(1, k * 1.5))
  let sy = sx
  let spin = k * 300
  // 剛離開頁面時拉長，像從紙上拔起來
  const pull = Math.max(0, 1 - Math.abs(k - 0.12) / 0.12) * 0.22
  if (k >= OPEN_AT && !t.opened) {
    t.opened = true
    setOrigin(x, y)
    t.open()
  }
  if (k >= 1) {
    if (!t.landAt) t.landAt = now
    const wait = now - t.landAt
    const beat = (wait % 620) / 620
    const lift = 4 * beat * (1 - beat)
    y -= lift * 34
    const squash = Math.max(0, 1 - Math.min(beat, 1 - beat) / 0.1) * 0.12
    sx *= 1 + squash
    sy *= 1 - squash
    spin += wait * 0.3
    if (t.goal) {
      if (!t.flyAt) (t.flyAt = now), (t.b = { x, y, sx, sy })
      const g = t.goal()
      const q = Math.min(1, (now - t.flyAt) / GLIDE)
      if (g) {
        const e = ease(q)
        x = mix(t.b.x, g.x, e)
        y = mix(t.b.y, g.y, e) - 4 * 26 * e * (1 - e)
        sx = mix(t.b.sx, g.w / t.size, e)
        sy = mix(t.b.sy, (t.kind === 'ball' ? g.w : g.h) / (t.kind === 'slab' ? t.size * 0.62 : t.size), e)
      }
      if (q >= 1 || !g) return land(t)
    }
  }
  t.box.style.transform = `translate(${x}px, ${y}px)`
  t.body.style.transform = `scale(${sx * (1 - pull)}, ${sy * (1 + pull)})`
  if (t.kind === 'ball') t.body.firstChild.style.transform = `rotate(${spin}deg)`
  t.body.style.opacity = Math.min(1, k * 5)
  t.skin.style.opacity = Math.max(0, 1 - k * 4)
  t.skin.style.transform = `scale(${1 + k * 0.6})`
}
function land(t) {
  trip = null
  cancelAnimationFrame(t.raf)
  clearTimeout(t.quit)
  t.from.style.visibility = t.kept
  flying.value = false
  buzz('tap')
  t.box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' }).finished.finally(() => t.box.remove())
}
