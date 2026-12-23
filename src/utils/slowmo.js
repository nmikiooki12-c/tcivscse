// 檢查動畫用：預覽網址加 ?slow=6 把所有動作放慢 6 倍，才看得清楚中間每一格（正式站沒有）。
import { canForce } from './mobileApp'

const k = canForce() ? Math.min(20, Number(new URLSearchParams(location.search).get('slow')) || 1) : 1
if (k > 1) {
  const real = performance.now.bind(performance)
  const zero = real()
  performance.now = () => zero + (real() - zero) / k
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (fn) => raf(() => fn(performance.now()))
  const wait = window.setTimeout.bind(window)
  window.setTimeout = (fn, ms = 0, ...a) => wait(fn, ms * k, ...a)
  const slow = () => {
    for (const a of document.getAnimations()) if (a.playbackRate === 1) a.playbackRate = 1 / k
    raf(slow)
  }
  slow()
}
