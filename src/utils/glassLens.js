// 全站的選項列（分段切換、篩選、星期切換…）：選到的那格底下有一顆浮起來的玻璃（鏡片）。
//   - 點別格：鏡片帶一點回彈滑過去
//   - 按著選到的那格左右滑（滑鼠或手指）：鏡片變大、變透明，跟著手指走，經過一格輕輕震一下，放開就選那一格
// 用 CSS 變數 + ::before 畫鏡片，不插入元素，不影響 Vue 管的畫面。樣式在 base.css「選項控制列」。
import { tapFeel, tick } from '@/utils/haptics'

const BARS = '.segmented, .pill-seg, .seg, .chips'
const ON = '[aria-selected="true"], [aria-pressed="true"], [aria-checked="true"]'
const DRAG_FROM = 6 // 移動超過這麼多才算「滑」，不然是點

let held = null // 正在按著的那一條：{ bar, id, x0, y0, items, lens, over, moved }

const options = (bar) => [...bar.children].filter((el) => el.matches('button:not(:disabled)'))

function place(bar) {
  if (held?.bar === bar && held.moved) return
  const picked = [...bar.children].filter((el) => el.matches(ON))
  if (bar.offsetParent) {
    bar.classList.toggle('lens-fit', picked.length === 1 && bar.scrollWidth <= bar.clientWidth + 1)
    const first = bar.firstElementChild
    const last = bar.lastElementChild
    bar.classList.toggle('is-wrapped', !!first && last.offsetTop > first.offsetTop + first.offsetHeight / 2)
  }
  // 沒選或多選（可以複選的篩選）就不畫鏡片，各自顯示選取底色
  if (picked.length !== 1 || !bar.offsetParent) {
    bar.classList.remove('has-lens', 'lens-ready')
    return
  }
  const b = picked[0]
  const s = bar.style
  // 真的換了一格才像水珠一樣拉長（第一次出現、改變視窗大小不算）
  if (bar.classList.contains('lens-ready') && bar._lensOn && bar._lensOn !== b) flow(bar)
  bar._lensOn = b
  s.setProperty('--lens-x', `${b.offsetLeft}px`)
  s.setProperty('--lens-y', `${b.offsetTop}px`)
  s.setProperty('--lens-w', `${b.offsetWidth}px`)
  s.setProperty('--lens-h', `${b.offsetHeight}px`)
  if (!bar.classList.contains('has-lens')) {
    bar.classList.add('has-lens')
    // 第一次出現直接定位，之後換選項才滑動
    requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('lens-ready')))
  }
}

function flow(bar) {
  bar.classList.remove('is-flowing')
  void bar.offsetWidth // 重新開始動畫
  bar.classList.add('is-flowing')
  clearTimeout(bar._flowEnd)
  bar._flowEnd = setTimeout(() => bar.classList.remove('is-flowing'), 480)
}

let queued = false
function placeAll() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    document.querySelectorAll(BARS).forEach(place)
  })
}

function down(e) {
  if (held || e.button > 0 || !e.isPrimary || !(e.target instanceof Element)) return
  const bar = e.target.closest(BARS)
  if (!bar?.classList.contains('has-lens') || !bar.classList.contains('lens-fit') || bar.classList.contains('is-wrapped')) return
  const items = options(bar)
  const lens = items.find((b) => b.matches(ON))
  if (!lens || items.length < 2) return
  held = { bar, id: e.pointerId, x0: e.clientX, y0: e.clientY, items, lens, over: lens, moved: false }
  // 按在選到的那格上：馬上浮起來，看得出可以滑
  if (lens.contains(e.target)) bar.classList.add('is-held')
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
}

function move(e) {
  if (!held || e.pointerId !== held.id) return
  const { bar, items } = held
  if (!held.moved) {
    if (Math.abs(e.clientX - held.x0) < DRAG_FROM || Math.abs(e.clientX - held.x0) < Math.abs(e.clientY - held.y0)) return
    held.moved = true
    bar.classList.add('is-held', 'is-dragging')
    try {
      bar.setPointerCapture(held.id)
    } catch {}
  }
  const x = e.clientX - bar.getBoundingClientRect().left - bar.clientLeft
  const over = items.reduce((a, b) => (Math.abs(b.offsetLeft + b.offsetWidth / 2 - x) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - x) ? b : a))
  if (over !== held.over) {
    held.over = over
    bar.style.setProperty('--lens-w', `${over.offsetWidth}px`)
    tick()
  }
  // 鏡片中心跟著手指；拉過頭會越來越緊，不會衝出去
  const w = over.offsetWidth
  const min = items[0].offsetLeft
  const last = items[items.length - 1]
  const max = last.offsetLeft + last.offsetWidth - w
  let left = x - w / 2
  if (left < min) left = min - Math.min(10, (min - left) * 0.18)
  if (left > max) left = max + Math.min(10, (left - max) * 0.18)
  bar.style.setProperty('--lens-x', `${left}px`)
}

function end() {
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', up)
  window.removeEventListener('pointercancel', cancel)
  const h = held
  held = null
  h?.bar.classList.remove('is-held', 'is-dragging')
  return h
}
function up(e) {
  if (!held || e.pointerId !== held.id) return
  const h = end()
  if (!h.moved) return
  // 放開手指後瀏覽器還會補一個「點」在一開始按的那格：吃掉它，不然會跳回去
  const swallow = (ev) => ev.isTrusted && ev.stopPropagation()
  h.bar.addEventListener('click', swallow, true)
  setTimeout(() => h.bar.removeEventListener('click', swallow, true), 60)
  if (h.over !== h.lens) {
    h.over.click()
    tapFeel()
  }
  placeAll()
}
function cancel(e) {
  if (!held || e.pointerId !== held.id) return
  end()
  placeAll()
}

export function startGlassLens() {
  if (typeof window === 'undefined' || !('MutationObserver' in window)) return
  new MutationObserver(placeAll).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-selected', 'aria-pressed', 'aria-checked']
  })
  document.addEventListener('pointerdown', down, { passive: true })
  window.addEventListener('resize', placeAll, { passive: true })
  document.fonts?.ready.then(placeAll)
  placeAll()
}
