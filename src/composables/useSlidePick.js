// 一排平均分的格子（首頁這週的七天）：按著左右滑，經過哪一格就選哪一格，不用一格一格點。
// 上下捲頁面照常（格子那排要加 touch-action: pan-y）。回傳要綁在那一排上的事件。
import { tick } from '@/utils/haptics'

export function useSlidePick(count, pick) {
  let hold = null
  let swallow = false

  function start(e) {
    swallow = false
    if (!e.isPrimary || e.button > 0) return
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, el: e.currentTarget, i: -1 }
  }
  function move(e) {
    if (!hold || e.pointerId !== hold.id) return
    if (hold.i < 0) {
      const dx = Math.abs(e.clientX - hold.x)
      if (dx < 10) return
      if (dx < Math.abs(e.clientY - hold.y)) return (hold = null)
      try {
        hold.el.setPointerCapture(hold.id)
      } catch {}
    }
    const r = hold.el.getBoundingClientRect()
    const i = Math.min(count - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * count)))
    if (i === hold.i) return
    hold.i = i
    tick()
    pick(i)
  }
  function end(e) {
    if (!hold || e.pointerId !== hold.id) return
    // 滑完放開，瀏覽器補的那個「點」不算（不然剛選到的那天會被取消）
    swallow = hold.i >= 0
    if (swallow) setTimeout(() => (swallow = false), 80)
    hold = null
  }
  function click(e) {
    if (swallow) e.stopPropagation()
  }
  return { pointerdown: start, pointermove: move, pointerup: end, pointercancel: end, clickCapture: click }
}
