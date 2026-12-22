// 手機版的卡片（帳號選單、通知…）可以按住上方往下拖來關閉（設計稿的彈出動畫示範）。
// 只在手機 app 模式作用；拖過 110px 或往下甩就關，不夠就彈回原位。
const SPRING = 'transform 380ms cubic-bezier(0.34, 1.3, 0.5, 1)'

export function useSheetDrag(panelRef, onClose) {
  let id = null
  let startY = 0
  let lastY = 0
  let lastT = 0
  let v = 0

  function move(e) {
    if (e.pointerId !== id) return
    const el = panelRef.value
    if (!el) return
    const dy = e.clientY - startY
    // 往上拉有阻尼，不會硬停
    const y = dy >= 0 ? dy : -Math.sqrt(-dy) * 2
    const dt = e.timeStamp - lastT
    if (dt > 0) v = (e.clientY - lastY) / dt
    lastY = e.clientY
    lastT = e.timeStamp
    el.style.transform = `translateY(${y}px)`
  }

  function up(e) {
    if (e.pointerId !== id) return
    id = null
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    const el = panelRef.value
    if (!el) return
    const dy = e.clientY - startY
    if (dy > 110 || (dy > 24 && v > 0.5)) {
      el.style.transition = 'transform 300ms var(--ease-drawer), opacity 200ms ease'
      el.style.transform = 'translateY(110%)'
      onClose()
      return
    }
    el.style.transition = SPRING
    el.style.transform = ''
    setTimeout(() => {
      if (el.style.transition === SPRING) el.style.transition = ''
    }, 400)
  }

  function onPointerDown(e) {
    if (!document.documentElement.classList.contains('m-app')) return
    if (e.button > 0 || id !== null) return
    if (e.target.closest('button, a, input, select, textarea')) return
    const el = panelRef.value
    if (!el) return
    id = e.pointerId
    startY = lastY = e.clientY
    lastT = e.timeStamp
    v = 0
    el.style.transition = 'none'
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return { onPointerDown }
}
