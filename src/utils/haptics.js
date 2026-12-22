// 遊戲裡的震動回饋：吃到、合成、消一行、撞到。
// - Android（Chrome 等）：navigator.vibrate，可以震不同長短。
// - iPhone：Safari 沒有 vibrate。iOS 18 起，點一下 <input type="checkbox" switch>（系統的開關）會有一下很輕的觸感，
//   所以偷偷放一顆看不到的開關，用程式點它的 label。只有固定一種輕點：好幾下的回饋就連點幾下。
//   不支援的 iPhone（iOS 17 以前）點了也不會怎樣。
// 「減少動態效果」打開時不震。
import { reducedMotion } from '@/utils/motion'

const PATTERNS = {
  tap: 8, // 很輕：吃到一顆、放下一塊
  good: [12, 40, 18], // 合成、消一行
  big: [20, 50, 30, 50, 40], // 大合成、連消、破關
  bad: 60 // 撞到、結束
}
// iPhone 只能「點一下」：幾下、間隔多久
const TICKS = { tap: 1, good: 2, big: 3, bad: 2 }

const isIOS =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

let label = null
function iosTick() {
  if (!label) {
    const id = 'cse-haptic-switch'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.id = id
    input.tabIndex = -1
    input.setAttribute('aria-hidden', 'true')
    label = document.createElement('label')
    label.htmlFor = id
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none'
    label.appendChild(input)
    document.body.appendChild(label)
  }
  const keep = document.activeElement // 點 label 會把焦點移到開關上，點完還回去（不打斷鍵盤操作）
  label.click()
  if (keep && keep !== document.activeElement && typeof keep.focus === 'function') keep.focus({ preventScroll: true })
}

export function buzz(kind = 'tap') {
  if (typeof navigator === 'undefined' || reducedMotion()) return
  try {
    if (navigator.vibrate) {
      navigator.vibrate(PATTERNS[kind] ?? PATTERNS.tap)
    } else if (isIOS) {
      const n = TICKS[kind] ?? 1
      iosTick() // 第一下馬上點（還在點擊的當下，最容易有觸感）
      for (let i = 1; i < n; i++) setTimeout(iosTick, i * 90)
    }
  } catch {}
}
