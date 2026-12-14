// 黑底／白底切換。
//   - 一開始的 data-theme 是 index.html 開頭的小程式設的（避免畫面先白再黑閃一下）
//   - 自己按過切換就記在 localStorage（'theme' = 'light' | 'dark'），之後都用選的；沒選過就跟著系統設定
//   - 切換時用 View Transitions：新的底色從按鈕的位置圓形擴散開來（和換頁同一套動畫）
import { ref } from 'vue'
import { noteThemeFlip } from '@/eggs'
import { reducedMotion } from '@/utils/motion'

const KEY = 'theme'
const root = document.documentElement
const system = window.matchMedia('(prefers-color-scheme: dark)')

export const theme = ref(root.dataset.theme === 'dark' ? 'dark' : 'light')
// 「我的帳號」的外觀設定：system（跟著系統）／light／dark
const stored = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
export const themeMode = ref(['light', 'dark'].includes(stored()) ? stored() : 'system')

function apply(next) {
  root.dataset.theme = next
  theme.value = next
  // 手機瀏覽器網址列、PWA 狀態列的顏色跟著換
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
}

// 沒自己選過的人：系統切換深淺色時跟著換
system.addEventListener('change', (e) => {
  if (!stored()) apply(e.matches ? 'dark' : 'light')
})

/** 我的帳號：外觀選「跟系統」就把記住的選擇拿掉 */
export function setThemeMode(mode) {
  if (mode === 'system') {
    localStorage.removeItem(KEY)
    themeMode.value = 'system'
    apply(system.matches ? 'dark' : 'light')
    return
  }
  localStorage.setItem(KEY, mode)
  themeMode.value = mode
  apply(mode)
}

export function toggleTheme(event) {
  const next = theme.value === 'dark' ? 'light' : 'dark'
  localStorage.setItem(KEY, next)
  themeMode.value = next
  noteThemeFlip()

  const reduced = reducedMotion()
  if (!document.startViewTransition || reduced) return apply(next)

  // 從按鈕中心擴散；用鍵盤按的（沒有座標）就從畫面中間
  const r = event?.currentTarget?.getBoundingClientRect?.()
  root.style.setProperty('--vt-x', r ? `${r.left + r.width / 2}px` : '50%')
  root.style.setProperty('--vt-y', r ? `${r.top + r.height / 2}px` : '50%')
  root.classList.add('is-theme-transition')
  const t = document.startViewTransition(() => apply(next))
  t.ready.catch(() => {}) // 連按兩下時前一個動畫被跳過，不用報錯
  t.finished.finally(() => root.classList.remove('is-theme-transition'))
}

export function useTheme() {
  return { theme, themeMode, toggleTheme, setThemeMode }
}
