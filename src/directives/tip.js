// 圖表的說明小卡：v-tip="{ title, rows: [[名稱, 數值], …], note }"。
// 電腦：滑鼠移到圖上就出現、跟著滑鼠走；手機：點一下出現，點別的地方或捲動就收起來；
// 鍵盤：停在有 tabindex 的圖上也看得到。整站共用一張卡（components/ChartTip.vue）。
import { reactive } from 'vue'

export const tip = reactive({ on: false, x: 0, y: 0, data: null, touch: false })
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
  owner = null
  tip.on = false
}
function show(el, e, touch = false) {
  if (!el._tip) return hideTip()
  if (owner !== el) owner?.classList.remove('is-tipped')
  owner = el
  el.classList.add('is-tipped')
  place(e, el)
  tip.data = el._tip
  tip.touch = touch
  tip.on = true
}

const mounted = (el, { value }) => {
  el._tip = value
  el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && show(el, e))
  el.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && (owner === el ? place(e, el) : show(el, e)))
  el.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && owner === el && hideTip())
  el.addEventListener('click', (e) => {
    // 本身是連結的（時間軸）：點了就換頁，不用跳小卡
    if (e.pointerType === 'mouse' || el.closest('a')) return
    const again = owner === el
    hideTip()
    if (!again) show(el, null, true)
    e.stopPropagation()
  })
  el.addEventListener('focus', () => el.matches(':focus-visible') && show(el))
  el.addEventListener('blur', () => owner === el && hideTip())
}

if (typeof window !== 'undefined') {
  window.addEventListener('click', () => tip.touch && hideTip())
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
