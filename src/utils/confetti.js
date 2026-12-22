// 紙片：疊在遊戲上面的一塊畫布，消掉一排、破紀錄時噴一把會轉、會飄下來的紙片。
// 沒有紙片時不跑動畫迴圈；開了「減少動態效果」就完全不噴。
import { reducedMotion } from '@/utils/motion'

export function createConfetti(canvas) {
  let bits = []
  let raf = 0
  let last = 0
  let dpr = 1
  function fit() {
    dpr = Math.min(2, devicePixelRatio || 1)
    canvas.width = canvas.clientWidth * dpr
    canvas.height = canvas.clientHeight * dpr
  }
  function loop(now) {
    const dt = Math.min(0.04, (now - (last || now)) / 1000)
    last = now
    const ctx = canvas.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    bits = bits.filter((b) => (b.life -= dt) > 0)
    for (const b of bits) {
      b.vy += 1250 * dt
      const drag = Math.exp(-b.drag * dt)
      b.vx *= drag
      b.vy *= drag
      b.x += (b.vx + Math.sin(now / 130 + b.a) * 26) * dt
      b.y += b.vy * dt
      b.a += b.w * dt
      b.f += b.wf * dt
      // 翻面：寬度跟著 cos 變，看起來是立體的紙片在翻
      const c = Math.cos(b.f)
      ctx.setTransform(dpr * Math.cos(b.a) * c, dpr * Math.sin(b.a) * c, -dpr * Math.sin(b.a), dpr * Math.cos(b.a), b.x * dpr, b.y * dpr)
      ctx.globalAlpha = Math.min(1, b.life / 0.35)
      ctx.fillStyle = b.color
      ctx.beginPath()
      ctx.roundRect(-b.s / 2, -b.s * b.k * 0.5, b.s, b.s * b.k, b.s * 0.18)
      ctx.fill()
      if (c < 0) {
        ctx.globalAlpha *= 0.22
        ctx.fillStyle = '#000'
        ctx.fill()
      }
    }
    if (bits.length) raf = requestAnimationFrame(loop)
    else raf = last = 0
  }
  return {
    /** 從 (x, y) 噴 n 片；size 是紙片大小，power 是噴的力道 */
    burst(x, y, colors, { n = 8, size = 9, power = 300 } = {}) {
      if (reducedMotion() || bits.length > 260) return
      if (!raf) fit()
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const v = power * (0.35 + Math.random() * 0.85)
        bits.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - power * 0.75,
          a: Math.random() * 6, w: (Math.random() - 0.5) * 9,
          f: Math.random() * 6, wf: 5 + Math.random() * 9,
          s: size * (0.6 + Math.random() * 0.7), k: 0.45 + Math.random() * 0.9,
          drag: 1.6 + Math.random() * 1.4,
          life: 0.8 + Math.random() * 0.6,
          color: colors[Math.floor(Math.random() * colors.length)]
        })
      }
      if (!raf) raf = requestAnimationFrame(loop)
    },
    stop() {
      cancelAnimationFrame(raf)
      bits = []
    }
  }
}
