// 聖誕卡片上面的雪（XmasSnowPlay.vue 用）：積雪是一排高度，推過去的地方會被雪球捲走、露出一條路，過幾秒又慢慢積回來。
// 推著走：雪球越滾越大（捲走多少雪就長多大）。滾去撞另一顆：跳到它上面。疊到第三顆：變成雪人。
// 這裡只算和畫，不碰網頁，所以可以離線一格一格畫出來。座標：x 是卡片的左邊到右邊，y = head 是卡片的上緣。
const CELL = 3
const FULL = 11 // 積滿的雪大概多厚
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const out = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
const back = (t) => ((t = clamp(t, 0, 1)), 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2))
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1)
export const STACK = [1, 0.78, 0.6] // 雪人三顆的大小比例

export function createSnow({ w, head, radius = 30, big = 15, reduced = false, onEvent = () => {} }) {
  const n = Math.ceil(w / CELL) + 1
  const wave = (x) => FULL + Math.sin(x * 0.045 + 1) * 2.4 + Math.sin(x * 0.017) * 2.2 + Math.sin(x * 0.11) * 0.7
  // 兩端順著卡片的圓角收掉
  const rest = (x) => wave(x) * Math.sqrt(clamp(Math.min(x, w - x) / (radius * 0.9), 0, 1))
  const edge = (x) => {
    const d = radius - Math.min(x, w - x)
    return d > 0 ? radius - Math.sqrt(Math.max(0, radius * radius - d * d)) : 0
  }
  const snow = Float32Array.from({ length: n }, (_, i) => rest(i * CELL))
  const piles = []
  let bits = []
  let ball = null // 正在滾的那顆 { x, r, rot, v, to }
  let t = 0
  let calm = 0

  const depth = (x) => snow[clamp(Math.round(x / CELL), 0, n - 1)]
  const floor = (x) => head + edge(x) - depth(x) * 0.35
  const eat = (x, r) => {
    let got = 0
    const from = Math.max(0, Math.round((x - r * 0.75) / CELL))
    const to = Math.min(n - 1, Math.round((x + r * 0.75) / CELL))
    for (let i = from; i <= to; i++) {
      const keep = 1.5
      if (snow[i] <= keep) continue
      const bite = (snow[i] - keep) * 0.8
      snow[i] -= bite
      got += bite * CELL
    }
    return got
  }
  const puff = (x, y, k = 8, power = 60) => {
    if (reduced) return
    for (let i = 0; i < k; i++) {
      const a = -Math.PI * (0.12 + 0.76 * Math.random())
      const v = power * (0.4 + Math.random() * 0.8)
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1 + Math.random() * 1.8, life: 0.5 + Math.random() * 0.3, age: 0 })
    }
  }
  const near = (x, reach = 0) => piles.find((p) => Math.abs(p.x - x) < p.balls[0].r + reach)
  const keepIn = (x, r) => clamp(x, r + radius * 0.4, w - r - radius * 0.4)

  /** 手指或滑鼠按下去：按到一顆雪球就接著滾它，按到雪人它會跳一下，按在雪上就捏一顆新的 */
  function press(x) {
    calm = 0
    const p = near(x, 8)
    if (p && p.balls.length === 1 && !p.fly) {
      piles.splice(piles.indexOf(p), 1)
      ball = { x: p.x, r: p.balls[0].r, rot: p.balls[0].rot, v: 0, to: keepIn(x, p.balls[0].r) }
    } else if (p) {
      p.hop = t
      onEvent('tap')
    } else ball = { x: keepIn(x, 4), r: 4, rot: 0, v: 0, to: keepIn(x, 4) }
  }
  const drag = (x) => ball && (ball.to = x)
  function release() {
    if (!ball || ball.to == null) return
    ball.to = null
    if (ball.r < 6 && Math.abs(ball.v) < 60) settle()
  }
  // 停下來：太小的散掉，夠大的留在原地等下一顆
  function settle() {
    const b = ball
    ball = null
    if (b.r < 6) return puff(b.x, floor(b.x) - 2, 5, 34)
    piles.push({ x: b.x, balls: [{ r: b.r, rot: b.rot }], hop: -9, done: 0 })
    // 太擠了：最早那顆還沒疊好的慢慢融掉
    const lone = piles.filter((p) => p.balls.length < 3 && !p.melt)
    if (lone.length > 3) lone[0].melt = t
  }
  function stack(p) {
    const b = ball
    ball = null
    const r = Math.min(b.r, p.balls[0].r * STACK[p.balls.length])
    p.fly = { t0: t, x: b.x, y: floor(b.x) - b.r, r0: b.r, r, rot: b.rot, dir: Math.sign(p.x - b.x) || 1 }
    onEvent('hop')
  }
  const topOf = (p, count = p.balls.length) => {
    let y = floor(p.x)
    for (let i = 0; i < count; i++) y -= p.balls[i].r * (i ? 1.72 : 1.94)
    return y
  }

  function step(dt) {
    dt = Math.min(dt, 0.05)
    t += dt
    calm += dt
    if (ball) {
      calm = 0
      const b = ball
      const was = b.x
      if (b.to != null) {
        b.v += ((b.to - b.x) * 16 - b.v) * (1 - Math.exp(-22 * dt))
        b.v = clamp(b.v, -900, 900)
      } else b.v *= Math.exp(-2.6 * dt)
      b.x = keepIn(b.x + b.v * dt, b.r)
      if (Math.abs(b.x - was) < Math.abs(b.v * dt) * 0.5) b.v = 0
      const moved = Math.abs(b.x - was)
      b.rot += (b.x - was) / b.r
      if (moved > 0.05) {
        const got = eat(b.x, b.r) + moved * 1.4 // 雪很薄的地方也滾得大，只是慢一點
        b.r = Math.min(big, Math.sqrt(b.r * b.r + got * 0.34))
        if (!reduced && Math.random() < moved * 0.05) puff(b.x - Math.sign(b.v) * b.r * 0.7, floor(b.x), 1, 26)
      }
      // 撞到別的雪球
      const p = piles.find((q) => !q.melt && Math.abs(q.x - b.x) < (q.balls[0].r + b.r) * 0.86)
      if (p) {
        if (p.balls.length < 3 && !p.fly && b.r >= 6) stack(p)
        else {
          b.x = p.x + (Math.sign(was - p.x) || 1) * (p.balls[0].r + b.r) * 0.87
          b.v *= -0.3
        }
      } else if (b.to == null && Math.abs(b.v) < 9) settle()
    }
    for (const p of [...piles]) {
      if (p.fly && t - p.fly.t0 >= (reduced ? 0.01 : 0.42)) {
        p.balls.push({ r: p.fly.r, rot: 0 })
        p.fly = null
        p.hit = t
        puff(p.x, topOf(p, p.balls.length - 1), 9)
        if (p.balls.length === 3) {
          p.done = t
          onEvent('snowman')
        } else onEvent('stack')
      }
      if (p.melt && t - p.melt > 1.2) piles.splice(piles.indexOf(p), 1)
      else if (p.done && piles.filter((q) => q.done).length > 2 && p === piles.find((q) => q.done)) p.melt ||= t
    }
    bits = bits.filter((b) => {
      b.age += dt
      b.vy += 240 * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      return b.age < b.life
    })
    // 積回來：旁邊先填滿，兩秒後開始
    let low = 0
    for (let i = 0; i < n; i++) {
      const full = rest(i * CELL)
      const side = ((snow[i - 1] ?? snow[i]) + (snow[i + 1] ?? snow[i])) / 2
      snow[i] += (side - snow[i]) * Math.min(1, dt * 1.6)
      if (calm > 1.2 || !ball) snow[i] += (full - snow[i]) * (1 - Math.exp(-0.7 * dt))
      low = Math.max(low, Math.abs(full - snow[i]))
    }
    return !!ball || bits.length > 0 || low > 0.4 || piles.some((p) => p.fly || p.melt || t - Math.max(p.hop, p.done || -9, p.hit ?? -9) < 1.6)
  }

  // ---------- 畫 ----------
  function drawBall(g, x, y, r, rot, c, sx = 1, sy = 1) {
    g.save()
    g.translate(x, y)
    g.scale(sx, sy)
    g.beginPath()
    g.arc(0, 0, r, 0, 7)
    const s = g.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.1, 0, 0, r * 1.05)
    s.addColorStop(0, c.snow)
    s.addColorStop(0.55, c.snow)
    s.addColorStop(1, c.shade)
    g.fillStyle = s
    g.fill()
    g.lineWidth = 0.8
    g.strokeStyle = c.edge
    g.stroke()
    // 表面的凹凸，滾的時候看得出來在轉
    g.rotate(rot)
    g.strokeStyle = c.shade
    g.lineWidth = Math.max(0.8, r * 0.09)
    g.lineCap = 'round'
    for (const [a, d, l] of [[0.4, 0.62, 0.5], [2.3, 0.5, 0.7], [4.2, 0.68, 0.45]]) {
      g.beginPath()
      g.arc(0, 0, r * d, a, a + l)
      g.stroke()
    }
    g.restore()
  }
  function dress(g, p, c, lean) {
    const age = reduced ? 9 : t - p.done
    const [b0, b1, b2] = p.balls
    const base = floor(p.x)
    const y0 = base - b0.r * 0.94
    const y1 = y0 - b0.r - b1.r * 0.72
    const y2 = y1 - b1.r - b2.r * 0.72
    g.save()
    g.translate(p.x, base)
    g.rotate(lean)
    g.translate(-p.x, -base)
    // 手：兩根樹枝，跳的時候會舉起來
    const arm = back(seg(age, 0.32, 0.62))
    const wave2 = t - p.hop < 0.9 ? Math.sin((t - p.hop) * 18) * 0.25 * (1 - (t - p.hop) / 0.9) : 0
    g.strokeStyle = c.twig
    g.lineCap = 'round'
    g.lineWidth = Math.max(1.2, b0.r * 0.1)
    if (arm > 0.02)
      for (const s of [-1, 1]) {
        g.save()
        g.translate(p.x + s * b1.r * 0.86, y1 - b1.r * 0.1)
        g.rotate(s * (-0.5 + wave2 * s))
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(s * b1.r * 1.05 * arm, 0)
        g.moveTo(s * b1.r * 0.68 * arm, 0)
        g.lineTo(s * b1.r * 0.92 * arm, -b1.r * 0.3 * arm)
        g.stroke()
        g.restore()
      }
    // 圍巾
    const wrap = out(seg(age, 0.5, 0.8))
    if (wrap > 0.02) {
      const ny = (y1 - b1.r * 0.72 + y2 + b2.r * 0.8) / 2
      g.fillStyle = c.red
      g.beginPath()
      g.roundRect(p.x - b2.r * 0.86 * wrap, ny - b2.r * 0.2, b2.r * 1.72 * wrap, b2.r * 0.44, b2.r * 0.22)
      g.roundRect(p.x + b2.r * 0.28, ny, b2.r * 0.42, b2.r * 1.05 * wrap, b2.r * 0.14)
      g.fill()
    }
    // 臉
    const face = back(seg(age, 0.06, 0.3))
    if (face > 0.02) {
      g.fillStyle = c.coal
      for (const s of [-1, 1]) {
        g.beginPath()
        g.arc(p.x + s * b2.r * 0.36, y2 - b2.r * 0.16, Math.max(0.1, b2.r * 0.13 * face), 0, 7)
        g.fill()
      }
      for (const k of [-0.25, 0.3]) {
        g.beginPath()
        g.arc(p.x, y1 + b1.r * k, Math.max(0.1, b1.r * 0.1 * face), 0, 7)
        g.fill()
      }
    }
    const nose = back(seg(age, 0.2, 0.42))
    if (nose > 0.02) {
      g.fillStyle = c.carrot
      g.beginPath()
      g.moveTo(p.x, y2 + b2.r * 0.02)
      g.lineTo(p.x + b2.r * 0.82 * nose, y2 + b2.r * 0.2)
      g.lineTo(p.x, y2 + b2.r * 0.28)
      g.closePath()
      g.fill()
    }
    // 帽子從上面掉下來，彈一下
    const fall = seg(age, 0.62, 0.95)
    if (fall > 0) {
      const air = fall < 1 ? (1 - fall * fall) * 26 : Math.abs(Math.sin(seg(age, 0.95, 1.25) * Math.PI)) * 4
      const popped = t - p.hop < 0.5 ? Math.sin(((t - p.hop) / 0.5) * Math.PI) * 7 : 0
      g.save()
      g.translate(p.x - b2.r * 0.06, y2 - b2.r * 0.62 - air - popped)
      g.rotate(-0.1)
      const u = b2.r
      g.fillStyle = c.red
      g.beginPath()
      g.moveTo(-u * 0.82, 0)
      g.quadraticCurveTo(-u * 0.5, -u * 1.25, u * 0.35, -u * 1.3)
      g.quadraticCurveTo(u * 1.05, -u * 1.2, u * 1.12, -u * 0.6)
      g.quadraticCurveTo(u * 0.72, -u * 0.86, u * 0.62, -u * 0.62)
      g.quadraticCurveTo(u * 0.86, -u * 0.3, u * 0.82, 0)
      g.closePath()
      g.fill()
      g.fillStyle = c.snow
      g.strokeStyle = c.edge
      g.lineWidth = 0.7
      g.beginPath()
      g.roundRect(-u * 0.98, -u * 0.2, u * 1.96, u * 0.44, u * 0.22)
      g.fill()
      g.stroke()
      g.beginPath()
      g.arc(u * 1.12, -u * 0.52, u * 0.25, 0, 7)
      g.fill()
      g.stroke()
      g.restore()
    }
    g.restore()
  }
  function draw(g, c) {
    // 雪堆：上緣是積雪的高度，下緣蓋住卡片的邊
    const top = (i) => head + edge(i * CELL) - snow[i]
    g.beginPath()
    g.moveTo(0, head + radius)
    for (let i = 0; i < n; i++) g.lineTo(i * CELL, top(i))
    g.lineTo(w, head + radius)
    for (let i = n - 1; i >= 0; i--) g.lineTo(i * CELL, head + edge(i * CELL) + 3)
    g.closePath()
    g.fillStyle = c.snow
    g.fill()
    g.beginPath()
    for (let i = 0; i < n; i++) g[i ? 'lineTo' : 'moveTo'](i * CELL, top(i))
    g.strokeStyle = c.edge
    g.lineWidth = 1
    g.stroke()
    for (const p of piles) {
      const gone = p.melt ? clamp((t - p.melt) / 1.2, 0, 1) : 0
      const since = t - p.hop
      const hop = !reduced && since < 0.5 ? Math.sin((since / 0.5) * Math.PI) * (p.done ? 9 : 0) : 0
      const rock = !reduced && since < 0.9 ? Math.sin(since * 14) * 0.09 * (1 - since / 0.9) : 0
      const hit = t - (p.hit ?? -9)
      const sq = !reduced && hit < 0.4 ? Math.sin((hit / 0.4) * Math.PI * 2) * 0.1 * (1 - hit / 0.4) : 0
      g.save()
      g.globalAlpha = 1 - gone
      g.translate(0, -hop + gone * 14)
      const base = floor(p.x)
      let y = base - p.balls[0].r * 0.94
      p.balls.forEach((b, i) => {
        if (i) y -= p.balls[i - 1].r + b.r * 0.72
        const lean = rock * (base - y)
        drawBall(g, p.x + lean, y, b.r, b.rot + (i ? 0 : rock * 3), c, 1 + sq, 1 - sq)
      })
      if (p.done) dress(g, p, c, rock)
      g.restore()
      if (p.fly) {
        const f = p.fly
        const k = clamp((t - f.t0) / 0.42, 0, 1)
        const to = topOf(p) - f.r * 0.7
        drawBall(g, f.x + (p.x - f.x) * k, f.y + (to - f.y) * k - 4 * 20 * k * (1 - k), f.r0 + (f.r - f.r0) * k, f.rot * (1 - k) + f.dir * k * 6.28, c)
      }
    }
    if (ball) drawBall(g, ball.x, floor(ball.x) - ball.r * 0.94, ball.r, ball.rot, c)
    g.fillStyle = c.snow
    g.strokeStyle = c.edge
    g.lineWidth = 0.6
    for (const b of bits) {
      g.globalAlpha = 1 - b.age / b.life
      g.beginPath()
      g.arc(b.x, b.y, b.r, 0, 7)
      g.fill()
      g.stroke()
    }
    g.globalAlpha = 1
  }
  return {
    press,
    drag,
    release,
    step,
    draw,
    /** 先放一顆滾到一半的雪球（後面有一條它滾過的路） */
    seed(x, r, trail) {
      for (let i = 0; i < n; i++) {
        const d = i * CELL - x
        if (d < 0 && d > -trail) snow[i] *= 0.45 + 0.55 * clamp(-d / trail - 0.55, 0, 1)
      }
      piles.push({ x: keepIn(x, r), balls: [{ r, rot: 0.6 }], hop: -9, done: 0 })
    },
    /** 還沒有人玩：那顆雪球自己晃一下 */
    nudge() {
      const p = piles.find((q) => q.balls.length === 1)
      if (p) p.hop = t
    },
    get holding() {
      return ball?.to != null
    },
    piles
  }
}
