// 面板、選單、搜尋、遊戲開著的時候，按 Tab 只在裡面繞圈，不會跑到後面的頁面（只用鍵盤的人才不會迷路）。
// 不用每個元件自己寫：畫面上有 aria-modal="true" 的東西就會生效，疊了好幾層時只看最上面那層。
// 元件自己處理過的 Tab（preventDefault）不再動；原生 <dialog> 由瀏覽器管。
const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, video[controls], [contenteditable="true"], [tabindex]'

const isShown = (el) =>
  el.checkVisibility
    ? el.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true })
    : el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'

// 最外層有寫 z-index 的那個決定誰在上面
function layerOf(el) {
  let z = 0
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const v = parseInt(getComputedStyle(n).zIndex, 10)
    if (!Number.isNaN(v)) z = v
  }
  return z
}

function topModal() {
  let top = null
  let topZ = -Infinity
  for (const el of document.querySelectorAll('[aria-modal="true"]')) {
    if (!isShown(el) || el.closest('[class*="-leave-active"]')) continue // 正在關的不算
    const z = layerOf(el)
    if (z >= topZ) [top, topZ] = [el, z]
  }
  return top
}

function onKey(e) {
  if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return
  if (document.querySelector('dialog[open]')) return
  const modal = topModal()
  if (!modal) return
  const all = [...modal.querySelectorAll(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && isShown(el))
  if (!all.length) {
    e.preventDefault()
    return
  }
  const first = all[0]
  const last = all[all.length - 1]
  const now = document.activeElement
  const inside = now !== modal && modal.contains(now)
  if (!inside || now === (e.shiftKey ? first : last)) {
    e.preventDefault()
    ;(e.shiftKey ? last : first).focus()
  }
}

export function startFocusTrap() {
  window.addEventListener('keydown', onKey)
}
