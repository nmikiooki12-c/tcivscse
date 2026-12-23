// 圖表的說明小卡：v-tip="{ title, rows: [[名稱, 數值], …], note }"。
// 電腦：滑鼠移到圖上就出現、跟著滑鼠走。
// 手機：點一下就出現；手指按著左右滑，小卡跟著換到手指下的那一格；點別的地方或上下捲動就收起來。
//   本身是連結的（時間軸）：第一下看小卡，再點一次才打開。
// 鍵盤：停在有 tabindex 的圖上也看得到。整站共用一張卡（components/ChartTip.vue）。
import { reactive } from 'vue'

export const tip = reactive({ on: false, x: 0, y: 0, data: null, touch: false, link: false })
let owner = null

function place(e, el) {
  if (e?.clientX != null && e.type !== 'focus') {
    tip.x = e.clientX
    tip.y = e.clientY
  } else {
    const r = el.getBoundingClientRect()
    tip.x = r.left + r.width / 2
    tip.y = r.top
  }
}
export function hideTip() {
  owner?.classList.remove('is-tipped')
  owner?.dispatchEvent(new CustomEvent('tipoff'))
  owner = null
  tip.on = false
}
function show(el, e, touch = false) {
  if (!el._tip) return hideTip()
  if (owner !== el) {
    owner?.classList.remove('is-tipped')
    owner?.dispatchEvent(new CustomEvent('tipoff'))
    owner = el
    el.classList.add('is-tipped')
    el.dispatchEvent(new CustomEvent('tipon'))
  }
  place(e, el)
  tip.data = el._tip
  tip.touch = touch
  tip.link = touch && !!el.closest('a')
  tip.on = true
}

// 手機：手指按下去到放開之間的狀態
let press = null
const HOLD = 140 // 按住這麼久才跳，快速上下捲動時不會一路閃
function pressStart(el, e) {
  press = { x: e.clientX, slid: false, wasOwner: owner === el, timer: 0 }
  if (el.closest('a')) return
  // 放掉瀏覽器自動綁住的指標，才問得到手指現在在哪一格
  if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId)
  press.timer = setTimeout(() => press && slide(el), HOLD)
}
function slide(el) {
  press.slid = true
  if (owner !== el) show(el, null, true)
}
function pressMove(e) {
  if (e.pointerType === 'mouse' || !press) return
  if (!press.slid && Math.abs(e.clientX - press.x) < 8) return
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-tip]')
  if (el && !el.closest('a')) slide(el)
}

const mounted = (el, { value }) => {
  el._tip = value
  el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(el, e))
  el.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && (owner === el ? place(e, el) : show(el, e)))
  el.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && owner === el && hideTip())
  el.dataset.tip = ''
  // 圖上左右滑是看數字，上下滑照樣捲動頁面
  if (!el.closest('a')) el.style.touchAction = 'pan-y'
  el.addEventListener('pointerdown', (e) => e.pointerType !== 'mouse' && pressStart(el, e))
  // 用 capture：要比連結自己的換頁先收到
  el.addEventListener(
    'click',
    (e) => {
      const p = press
      press = null
      if (!p) return // 滑鼠、鍵盤
      clearTimeout(p.timer)
      if (el.closest('a')) {
        if (p.wasOwner) return hideTip() // 第二下：讓連結照常打開
        e.preventDefault()
        return show(el, null, true)
      }
      if (p.slid) return // 滑過來的，留著讓人看
      if (p.wasOwner) hideTip()
      else show(el, null, true)
    },
    true
  )
  el.addEventListener('focus', () => el.matches(':focus-visible') && show(el))
  el.addEventListener('blur', () => owner === el && hideTip())
}

if (typeof window !== 'undefined') {
  // 點別的地方就收（iPhone 點空白處不會送出 click，所以聽 pointerdown）
  window.addEventListener(
    'pointerdown',
    (e) => {
      clearTimeout(press?.timer)
      press = null
      if (tip.on && tip.touch && !e.target.closest?.('[data-tip]')) hideTip()
    },
    true
  )
  window.addEventListener('pointerup', () => clearTimeout(press?.timer))
  window.addEventListener('pointermove', pressMove, { passive: true })
  // 手指開始上下捲：不要再跳
  window.addEventListener('pointercancel', () => {
    clearTimeout(press?.timer)
    press = null
  })
  window.addEventListener('scroll', () => tip.on && hideTip(), { passive: true, capture: true })
}

export default {
  install(app) {
    app.directive('tip', {
      mounted,
      updated(el, { value }) {
        el._tip = value
        if (owner === el) tip.data = value
      },
      beforeUnmount(el) {
        if (owner === el) hideTip()
      }
    })
  }
}
