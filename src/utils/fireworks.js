// 平面的煙火（元旦版）：一條線升上去，散開成一圈放射的線，從中心往外收掉。沒有東西在飛的時候不會重畫。
const out = (t) => 1 - Math.pow(1 - t, 3)
const clamp = (t) => Math.min(1, Math.max(0, t))
const RISE = 460
const BURST = 1150

/** colors：[[外圈, 內圈], …]；still：減少動態效果時不升空、不擴散，只淡出 */
export function createFireworks(canvas, { colors, still = false }) {
  const ctx = canvas.getContext('2d')
  let list = []
  let raf = 0
  let w = 0
  let h = 0
  let n = 0
  function resize() {
    const r = canvas.getBoundingClientRect()
    const dpr = Math.min(2, devicePixelRatio || 1)
    w = r.width
    h = r.height
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  const line = (x0, y0, x1, y1) => {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
  }
  function ring(f, r0, r1, rays, turn, color, width) {
    if (r1 - r0 < 0.5) return
    ctx.strokeStyle = color
    ctx.lineWidth = width
    for (let i = 0; i < rays; i++) {
      const a = turn + (i / rays) * Math.PI * 2
      line(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0, f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1)
    }
  }
  function draw(t) {
    ctx.clearRect(0, 0, w, h)
    ctx.lineCap = 'round'
    list = list.filter((f) => t - f.at < RISE + BURST)
    for (const f of list) {
      const age = t - f.at
      if (age < 0) continue
      const thick = Math.max(2, f.r * 0.055)
      if (age < RISE && !still) {
        const head = h + (f.y - h) * out(age / RISE)
        const tail = h + (f.y - h) * out(clamp((age - 130) / RISE))
        ctx.strokeStyle = f.c[0]
        ctx.lineWidth = thick
        line(f.x, head, f.x, Math.max(head, tail))
        continue
      }
      const p = clamp((age - (still ? 0 : RISE)) / BURST)
      if (still) {
        ctx.globalAlpha = 1 - p
        ring(f, f.r * 0.45, f.r, f.rays, f.turn, f.c[0], thick)
        ctx.globalAlpha = 1
        continue
      }
      ring(f, f.r * out(clamp((p - 0.18) / 0.82)), f.r * out(clamp(p / 0.7)), f.rays, f.turn, f.c[0], thick * (1 - p * 0.45))
      const q = clamp((p - 0.06) / 0.8)
      ring(f, f.r * 0.56 * out(clamp((q - 0.25) / 0.75)), f.r * 0.56 * out(clamp(q / 0.7)), f.rays, f.turn + Math.PI / f.rays, f.c[1], thick * (1 - p * 0.45))
    }
    raf = list.length ? requestAnimationFrame(draw) : 0
  }
  return {
    resize,
    get size() {
      return { w, h }
    },
    /** 在 (x, y) 炸開，半徑 r；wait：晚幾毫秒升空 */
    launch(x, y, r, wait = 0) {
      if (list.length > 24) return
      n++
      list.push({ x, y, r, at: performance.now() + wait, c: colors[n % colors.length], rays: r > 60 ? 16 : 12, turn: n * 0.7 })
      if (!raf) raf = requestAnimationFrame(draw)
    },
    destroy() {
      cancelAnimationFrame(raf)
      list = []
    }
  }
}

/** 從 base.css 的 --ny-* 讀煙火的顏色 */
export function fireworkColors(el, night) {
  const s = getComputedStyle(el)
  const v = (k) => s.getPropertyValue(k).trim()
  const set = night ? ['--ny-moon', '--ny-gold', '--ny-lilac', '--ny-coral'] : ['--ny-fire-1', '--ny-fire-2', '--ny-fire-3', '--ny-fire-1']
  const [a, b, c, d] = set.map(v)
  return [[a, b], [b, d], [c, a], [d, b]]
}
