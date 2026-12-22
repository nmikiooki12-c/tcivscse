// 遊戲裡的震動回饋：吃到、合成、消一行、撞到。只有支援的手機會震（Android 的 Chrome；iPhone 的 Safari 不支援就什麼都不做）。
// 「減少動態效果」打開時不震。強度用毫秒，越短越輕。
import { reducedMotion } from '@/utils/motion'

const PATTERNS = {
  tap: 8, // 很輕：吃到一顆、放下一塊
  good: [12, 40, 18], // 合成、消一行
  big: [20, 50, 30, 50, 40], // 大合成、連消、破關
  bad: 60 // 撞到、結束
}

export function buzz(kind = 'tap') {
  if (typeof navigator === 'undefined' || !navigator.vibrate || reducedMotion()) return
  try {
    navigator.vibrate(PATTERNS[kind] ?? PATTERNS.tap)
  } catch {}
}
