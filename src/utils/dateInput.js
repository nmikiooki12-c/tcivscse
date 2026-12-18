// <input type="date"> 用的是 "2026-12-24" 這種字串，這裡和 Date 互轉（以本地時間的當天 0 點為準）

export function toDateInput(date) {
  if (!date) return ''
  const d = new Date(date)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// 電腦版的日期欄（Chrome、Edge）只有點右邊的小日曆圖示才會跳出月曆，點在「mm/dd/yyyy」上只會選到月／日／年，
// 看起來像「日曆不見了」。整站的日期／時間欄：用滑鼠點欄位任何地方都打開月曆（手機本來就是點了就開，不用管）
const PICKER_TYPES = new Set(['date', 'time', 'datetime-local', 'month', 'week'])
export function initDatePickers() {
  if (typeof document === 'undefined') return
  const fine = window.matchMedia('(pointer: fine)')
  document.addEventListener('click', (e) => {
    const el = e.target
    if (!(el instanceof HTMLInputElement) || !PICKER_TYPES.has(el.type)) return
    if (!fine.matches || e.pointerType === 'touch' || el.disabled || el.readOnly || typeof el.showPicker !== 'function') return
    try {
      el.showPicker()
    } catch {
      /* 已經開著、或瀏覽器不讓開：維持原本的樣子 */
    }
  })
}

export function fromDateInput(value) {
  if (!value) return null
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}
