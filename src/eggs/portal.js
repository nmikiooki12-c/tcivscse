// 從頁面跳進遊戲：被按的那個東西自己跳出來、變成遊戲裡的東西，飛到它在 3D 畫面裡的位置，再換成真的。
//   行事曆的今天 → 彈珠；版本號 → 一層樓板；選項列的白色膠囊 → 冰球；載入畫面的 logo → 蛇頭；
//   團體照 → 一顆科幹；聖誕樹 → 一份禮物；教師卡片 → 立牌。「我的帳號」的蛋盒：蛋打開，裡面跳出同一個東西
// launch() 由觸發的頁面叫：先把替身放在原地跳起來，跳到一半打開遊戲（畫面從替身的位置圓形展開）。
// arrive() 由 useGame3D 叫：3D 好了，給它「真的那個東西現在在螢幕哪裡」，替身飛過去、淡掉。
// homeward() 由 <Transition name="egg"> 叫：關掉遊戲時畫面縮回當初被按的地方，那個東西再彈一下。
// 還在下載 3D 的時候替身會在中間輕輕彈，等於載入動畫。「減少動態效果」：不放替身，直接開。
import { ref } from 'vue'
import { reducedMotion } from '@/utils/motion'
import { buzz } from '@/utils/haptics'

/** 替身還在飛（遊戲先不要畫真的那個，說明卡也先不出來） */
export const flying = ref(false)

const LEAP = 640 // 跳起來到中間
const GLIDE = 560 // 飛到定位
const OPEN_AT = 0.42 // 跳到這裡時打開遊戲
const SIZE = { ball: 84, puck: 92, slab: 150, snake: 84, face: 84, gift: 76, board: 132 }
const BOARD_TALL = 1.815 // 立牌的高 ÷ 寬
let trip = null
let home = null // 從哪裡跳出來的，關掉時縮回去

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const mix = (a, b, t) => a + (b - a) * t
const el = (cls, parent) => {
  const n = document.createElement('i')
  n.className = cls
  parent?.appendChild(n)
  return n
}

/**
 * from：頁面上那個元素；kind：變成什麼（SIZE 的名字）；open：怎麼打開遊戲（可以是 App.vue 認得的遊戲名字）
 * spot { x, y, w, h, style }：不是整個元素，只從它的一塊跳出來（團體照上手指的位置）
 * back：關掉遊戲時縮回哪裡（沒寫就是 from）。從「拿起來看」的蛋進遊戲時，要縮回蛋盒裡那一格
 */
export function launch(open, from, kind, spot, back = from) {
  if (typeof open === 'string') {
    const name = open
    open = () => window.dispatchEvent(new CustomEvent('egg-game', { detail: name }))
  }
  cancel()
  home = back
  const r = spot ? { left: spot.x - spot.w / 2, top: spot.y - spot.h / 2, width: spot.w, height: spot.h } : from?.getBoundingClientRect?.()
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
  Object.assign(skin.style, { width: `${r.width}px`, height: `${r.height}px`, margin: `${-r.height / 2}px 0 0 ${-r.width / 2}px` })
  const whole = !from.children.length || from.classList.contains('egg-art')
  if (spot) Object.assign(skin.style, spot.style)
  else if (from.classList.contains('egg-art')) skin.appendChild(from.cloneNode())
  else if (whole) {
    skin.textContent = from.textContent.trim()
    Object.assign(skin.style, { color: css.color, font: css.font, background: css.backgroundColor, borderRadius: css.borderRadius })
  }
  document.body.appendChild(box)
  // 簡單的東西（一個字、一顆蛋）整個跳走；圖形比較複雜的（logo、聖誕樹）自己縮進去
  let restore = () => {}
  if (!spot && whole) {
    const kept = from.style.visibility
    from.style.visibility = 'hidden'
    restore = () => (from.style.visibility = kept)
  } else if (!spot) {
    const a = from.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(0.35)', opacity: 0 }], { duration: 200, easing: 'cubic-bezier(0.4, 0, 0.8, 1)', fill: 'forwards' })
    restore = () => a.cancel()
  }
  const size = SIZE[kind]
  trip = { box, body, skin, kind, size, restore, open, opened: false, t0: performance.now(), a: { x: r.left + r.width / 2, y: r.top + r.height / 2, s: Math.min(r.height * 1.1, size) / size }, goal: null, raf: 0 }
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
/** 替身換上照片（科幹合成：這一局第一顆是誰） */
export function dress(url) {
  const skin = trip?.body.firstChild
  if (!skin || !url) return
  const img = new Image()
  img.alt = ''
  img.src = url
  img.decode().then(() => (skin.appendChild(img), img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }))).catch(() => {})
}
/** 關掉遊戲：畫面縮回原本那個東西的位置；它已經不在了就縮到中間 */
export function homeward() {
  const r = home?.isConnected && home.getBoundingClientRect()
  const seen = r && r.width && r.bottom > 0 && r.top < innerHeight
  setOrigin(seen ? r.left + r.width / 2 : innerWidth / 2, seen ? Math.min(innerHeight, Math.max(0, r.top + r.height / 2)) : innerHeight / 2)
  if (seen && r.width < 260 && !reducedMotion()) home.animate([{ transform: 'scale(0.86)' }, { transform: 'scale(1.1)', offset: 0.45 }, { transform: 'none' }], { duration: 420, delay: 330, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  home = null
  // 縮回去的時候捲軸先不要跑出來，畫面才不會往旁邊跳一下
  const c = document.documentElement.classList
  c.add('egg-leaving')
  setTimeout(() => c.remove('egg-leaving'), 440)
}
export function cancel() {
  if (!trip) return
  const t = trip
  trip = null
  cancelAnimationFrame(t.raf)
  clearTimeout(t.quit)
  t.restore()
  t.box.remove()
  flying.value = false
}
function setOrigin(x, y) {
  const s = document.documentElement.style
  s.setProperty('--egg-x', `${x}px`)
  s.setProperty('--egg-y', `${y}px`)
  // 圓要多大才蓋得滿：到最遠那個角
  s.setProperty('--egg-r', `${Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)))}px`)
}

function frame() {
  const t = trip
  if (!t) return
  t.raf = requestAnimationFrame(frame)
  const now = performance.now()
  const k = Math.min(1, (now - t.t0) / LEAP)
  const mid = { x: innerWidth / 2, y: innerHeight * 0.5 }
  let x = mix(t.a.x, mid.x, ease(k))
  let y = mix(t.a.y, mid.y, k) - 4 * Math.min(190, 60 + t.a.y * 0.35) * k * (1 - k)
  let sx = mix(t.a.s, 1, Math.min(1, k * 1.5))
  let sy = sx
  let spin = k * 300
  let round = k // 翻一圈翻到哪裡，1 = 正面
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
    y -= 4 * beat * (1 - beat) * 34
    const squash = Math.max(0, 1 - Math.min(beat, 1 - beat) / 0.1) * 0.12
    sx *= 1 + squash
    sy *= 1 - squash
    spin += wait * 0.3
  }
  // 遊戲好了就直接過去，不用先停下來：帶著現在的速度，一條曲線滑到定位。
  // 載入畫面還沒收起來就先等，不然會飛到看不到的地方
  if (t.goal && k >= 0.6 && !document.documentElement.classList.contains('is-loading')) {
    const g = t.goal()
    if (!g && t.flyAt) return land(t)
    if (g && !t.flyAt) Object.assign(t, { flyAt: now, b: { x, y, sx, sy, spin, round }, vx: ((x - t.x) / (now - t.at || 16)) * GLIDE, vy: ((y - t.y) / (now - t.at || 16)) * GLIDE })
    if (g) {
      const q = Math.min(1, (now - t.flyAt) / GLIDE)
      const e = q * q * (3 - 2 * q)
      const go = q * (1 - q) * (1 - q) // 起飛時的速度，慢慢用完
      x = mix(t.b.x, g.x, e) + t.vx * go
      y = mix(t.b.y, g.y, e) + t.vy * go
      sx = mix(t.b.sx, g.w / t.size, e)
      sy = mix(t.b.sy, (g.h ?? g.w) / (t.kind === 'slab' ? t.size * 0.62 : t.kind === 'board' ? t.size * BOARD_TALL : t.size), e)
      if (t.kind === 'slab') y += 10 * sy * e // 替身是從底往上疊的，中心要往下移一點
      spin = t.b.spin + 260 * (1 - (1 - q) * (1 - q))
      round = mix(t.b.round, 1, 1 - (1 - q) * (1 - q))
      if (q >= 1) return land(t)
    }
  }
  Object.assign(t, { x, y, at: now })
  const turn = (1 - ease(round)) * -360
  const skin = t.body.firstChild.style
  t.box.style.transform = `translate(${x}px, ${y}px)`
  // 冰球像丟硬幣一樣翻一圈
  t.body.style.transform = `scale(${sx * (1 - pull)}, ${sy * (1 + pull) * (t.kind === 'puck' ? 0.12 + 0.88 * Math.abs(Math.cos((turn * Math.PI) / 360)) : 1)})`
  if (t.kind === 'ball') skin.transform = `rotate(${spin}deg)`
  else if (t.kind === 'slab') t.body.style.setProperty('--turn', `${turn / 2}deg`)
  else if (t.kind === 'board') skin.transform = `rotateY(${turn}deg)`
  else if (t.kind !== 'puck') skin.transform = `rotate(${turn}deg)`
  t.body.style.opacity = Math.min(1, k * 5)
  t.skin.style.opacity = Math.max(0, 1 - k * 4)
  t.skin.style.transform = `scale(${1 + k * 0.6})`
}
function land(t) {
  trip = null
  cancelAnimationFrame(t.raf)
  clearTimeout(t.quit)
  t.restore()
  flying.value = false
  buzz('tap')
  t.box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' }).finished.finally(() => t.box.remove())
}
