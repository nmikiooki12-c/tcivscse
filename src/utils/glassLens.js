// 全站的選取列（分段切換、篩選膠囊、星期切換）：選到的那格底下有一片白色玻璃鏡片，
// 換選項時鏡片帶一點回彈滑過去，跟手機底部控制列同一個動作（設計稿 Liquid Glass 示範）。
// 用 CSS 變數 + ::before 畫鏡片，不插入元素，不影響 Vue 管的畫面。
const BARS = '.segmented, .pill-seg, .seg, .chips'
const ON = '[aria-selected="true"], [aria-pressed="true"], [aria-checked="true"]'

function place(bar) {
  const picked = [...bar.children].filter((el) => el.matches(ON))
  // 沒選或多選（可以複選的篩選）就不畫鏡片，各自顯示選取底色
  if (picked.length !== 1 || !bar.offsetParent) {
    bar.classList.remove('has-lens', 'lens-ready')
    return
  }
  const b = picked[0]
  const s = bar.style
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

let queued = false
function placeAll() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    document.querySelectorAll(BARS).forEach(place)
  })
}

export function startGlassLens() {
  if (typeof window === 'undefined' || !('MutationObserver' in window)) return
  new MutationObserver(placeAll).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['aria-selected', 'aria-pressed', 'aria-checked']
  })
  window.addEventListener('resize', placeAll, { passive: true })
  document.fonts?.ready.then(placeAll)
  placeAll()
}
