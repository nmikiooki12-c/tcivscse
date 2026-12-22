// 疊大樓的畫面：canvas 2D 畫等角視圖。顏色全部從 base.css 的變數讀（深淺模式、聖誕版會自己跟著換）。
// 大樓是黑白灰，只有「正在移動的這一塊」是紫色（＝目前所在，跟全站的規則一樣）。
import { BASE, FLOOR_H, MILESTONES, floorsOf, offsetAt } from './tower'

const COS = 0.866
const SIN = 0.5
const DROP_MS = 420 // 放下後從紫色變回灰色
const GRAVITY = 1500

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const easeOut = (t) => 1 - Math.pow(1 - t, 3)

export function createRenderer(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext('2d')
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  let W = 0
  let H = 0
  let dpr = 1
  let c = null
  let dark = false
  let cam = null // { y, s, oy }，第一次畫的時候直接就定位
  let rings = []
  let pieces = []
  let placedAt = new Map()
  let shake = 0

  // ---------- 顏色 ----------
  function rgb(value) {
    probe.clearRect(0, 0, 1, 1)
    probe.fillStyle = '#000'
    probe.fillStyle = value
    probe.fillRect(0, 0, 1, 1)
    return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)]
  }
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
  const css = (v, alpha = 1) => `rgb(${v[0]} ${v[1]} ${v[2]} / ${alpha})`

  function readColors() {
    const cs = getComputedStyle(document.documentElement)
    const v = (n) => rgb(cs.getPropertyValue(n).trim())
    c = { ink: v('--ink'), ink3: v('--ink-3'), bg: v('--bg'), brand: v('--brand') }
    c.sans = cs.getPropertyValue('--font-sans').trim() || 'sans-serif'
    c.mono = cs.getPropertyValue('--font-mono').trim() || 'monospace'
    dark = c.bg[0] + c.bg[1] + c.bg[2] < 380
  }

  /** 第 n 層的灰：一路往上慢慢深淺起伏，像一條漸層的帶子 */
  function shade(n) {
    const wave = 0.5 - 0.5 * Math.cos(n * 0.24)
    const p = dark ? 0.24 + wave * 0.3 : 0.9 - wave * 0.42
    return mix(c.bg, c.ink, p)
  }
  function faces(base) {
    const light = [255, 255, 255]
    const black = [0, 0, 0]
    return { top: mix(base, light, dark ? 0.2 : 0.26), left: base, right: mix(base, black, dark ? 0.3 : 0.24) }
  }

  // ---------- 投影 ----------
  const X = (x, z) => W / 2 + (x - z) * COS * cam.s
  const Y = (x, y, z) => cam.oy + (x + z) * SIN * cam.s - (y - cam.y) * cam.s
  function quad(p) {
    ctx.moveTo(X(p[0], p[2]), Y(p[0], p[1], p[2]))
    for (let i = 3; i < p.length; i += 3) ctx.lineTo(X(p[i], p[i + 2]), Y(p[i], p[i + 1], p[i + 2]))
    ctx.closePath()
  }
  function fillQuad(p, style) {
    ctx.beginPath()
    quad(p)
    ctx.fillStyle = style
    ctx.fill()
  }

  /** 面上的一小格（窗戶、插槽）：u 是橫的 0–1、v 是高的 0–1 */
  function cell(slab, y, side, u0, u1, v0, v1) {
    const { x, z, w, d } = slab
    const y0 = y + v0 * FLOOR_H
    const y1 = y + v1 * FLOOR_H
    if (side === 'left') {
      const a = x - w / 2 + u0 * w
      const b = x - w / 2 + u1 * w
      const f = z + d / 2
      quad([a, y0, f, b, y0, f, b, y1, f, a, y1, f])
    } else {
      const a = z + d / 2 - u0 * d
      const b = z + d / 2 - u1 * d
      const f = x + w / 2
      quad([f, y0, a, f, y0, b, f, y1, b, f, y1, a])
    }
  }

  function decorate(slab, n, y, skin, base) {
    if (cam.s * FLOOR_H < 9) return // 縮太小看不出來就不畫
    const on = dark ? mix(c.ink, base, 0.05) : mix(c.bg, base, 0.04)
    const off = dark ? mix(base, c.bg, 0.45) : mix(base, c.bg, 0.24)
    for (const lit of [false, true]) {
      ctx.beginPath()
      for (const side of ['left', 'right']) {
        const size = side === 'left' ? slab.w : slab.d
        if (skin === 'server') {
          if (size < 14) continue
          const led = 5 / size
          if (lit) {
            for (let i = 0; i < 3; i++)
              if ((n * 7 + i * 3 + (side === 'left' ? 0 : 5)) % 4) cell(slab, y, side, 0.06 + i * led * 1.6, 0.06 + i * led * 1.6 + led * 0.8, 0.62, 0.78)
          } else {
            cell(slab, y, side, Math.min(0.9, 0.1 + led * 5), 0.94, 0.62, 0.74)
            cell(slab, y, side, 0.06, 0.94, 0.26, 0.38)
          }
          continue
        }
        const k = skin === 'binary' ? 8 : Math.max(1, Math.floor(size / 14))
        for (let i = 0; i < k; i++) {
          const isOn = skin === 'binary' ? (n >> (7 - i)) & 1 : (n * 13 + i * 7 + (side === 'left' ? 0 : 4)) % 5 < 2
          if (!!isOn !== lit) continue
          cell(slab, y, side, (i + 0.22) / k, (i + 0.78) / k, 0.28, 0.76)
        }
      }
      ctx.fillStyle = css(lit ? on : off)
      ctx.fill()
    }
  }

  function box(slab, y, h, f, alpha = 1) {
    const { x, z, w, d } = slab
    const x0 = x - w / 2
    const x1 = x + w / 2
    const z0 = z - d / 2
    const z1 = z + d / 2
    fillQuad([x0, y, z1, x1, y, z1, x1, y + h, z1, x0, y + h, z1], css(f.left, alpha))
    fillQuad([x1, y, z1, x1, y, z0, x1, y + h, z0, x1, y + h, z1], css(f.right, alpha))
    fillQuad([x0, y + h, z0, x1, y + h, z0, x1, y + h, z1, x0, y + h, z1], css(f.top, alpha))
  }
  function wireBox(slab, y, line) {
    const plain = { top: c.bg, left: c.bg, right: c.bg }
    box(slab, y, FLOOR_H, plain)
    const { x, z, w, d } = slab
    const [x0, x1, z0, z1, t] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + FLOOR_H]
    ctx.beginPath()
    quad([x0, y, z1, x1, y, z1, x1, t, z1, x0, t, z1])
    quad([x1, y, z1, x1, y, z0, x1, t, z0, x1, t, z1])
    quad([x0, t, z0, x1, t, z0, x1, t, z1, x0, t, z1])
    ctx.strokeStyle = css(line)
    ctx.lineWidth = Math.max(1, cam.s * 1.4)
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  function drawSlab(slab, n, y, skin, heat = 0) {
    const base = heat ? mix(shade(n), c.brand, heat) : shade(n)
    if (skin === 'wire') return wireBox(slab, y, heat ? mix(c.ink, c.brand, heat) : mix(c.bg, c.ink, dark ? 0.75 : 0.85))
    box(slab, y, FLOOR_H, faces(base))
    decorate(slab, n, y, skin, base)
  }

  // ---------- 背景：右邊一把尺，左邊里程碑 ----------
  function drawScale(floors, best, showBest) {
    const yOf = (n) => cam.oy - (n * FLOOR_H - cam.y) * cam.s
    const step = cam.s * FLOOR_H < 7 ? 10 : 1
    const from = Math.max(0, Math.floor((cam.y - (H - cam.oy) / cam.s) / FLOOR_H))
    const to = Math.ceil((cam.y + cam.oy / cam.s) / FLOOR_H)
    ctx.lineWidth = 1
    ctx.strokeStyle = css(c.ink3, 0.4)
    ctx.beginPath()
    for (let n = Math.ceil(from / step) * step; n <= to; n += step) {
      const y = Math.round(yOf(n)) + 0.5
      ctx.moveTo(W, y)
      ctx.lineTo(W - (n % 10 === 0 ? 16 : 6), y)
    }
    ctx.stroke()
    ctx.font = `500 11px ${c.mono}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'
    ctx.fillStyle = css(c.ink3)
    for (let n = Math.ceil(Math.max(from, 1) / 10) * 10; n <= to; n += 10) ctx.fillText(String(n), W - 22, yOf(n))

    ctx.textAlign = 'left'
    let lastY = Infinity
    for (const m of MILESTONES) {
      const y = yOf(m.n)
      if (y < 0 || y > H || lastY - y < 26) continue
      lastY = y
      const reached = floors >= m.n
      ctx.strokeStyle = css(reached ? c.ink : c.ink3, reached ? 0.5 : 0.35)
      ctx.setLineDash(reached ? [] : [3, 5])
      ctx.beginPath()
      ctx.moveTo(0, Math.round(y) + 0.5)
      ctx.lineTo(W - 44, Math.round(y) + 0.5)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = css(reached ? c.ink : c.ink3)
      ctx.font = `600 12px ${c.sans}`
      ctx.fillText(`${m.n}　${m.name}`, 16, y - 10)
    }
    if (showBest && best > 0) {
      const y = yOf(best)
      if (y > 0 && y < H) {
        ctx.strokeStyle = css(c.ink, 0.85)
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(W - 44, Math.round(y))
        ctx.lineTo(W, Math.round(y))
        ctx.stroke()
        ctx.textAlign = 'right'
        ctx.fillStyle = css(c.ink)
        ctx.font = `700 12px ${c.sans}`
        ctx.fillText('你的最高', W - 16, y - 11)
      }
    }
  }

  function drawPieces(dt, front) {
    for (const p of pieces) {
      if (p.front !== front) continue
      const k = clamp(1 - p.age / 1.1, 0, 1)
      box({ ...p.slab, [p.axis]: p.slab[p.axis] + p.dir * p.age * 46 }, p.y - (GRAVITY * p.age * p.age) / 2, FLOOR_H, faces(p.color), k)
      p.age += dt
    }
  }

  // ---------- 對外 ----------
  function resize() {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    W = r.width
    H = r.height
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    readColors()
  }

  /** 放下樓板之後呼叫，產生碎片、完美的光圈 */
  function react(hit, now) {
    if (!hit) return
    const y = (hit.level - 1) * FLOOR_H
    if (hit.slab) placedAt.set(hit.level, now)
    if (hit.piece) pieces.push({ slab: hit.piece, axis: hit.axis, dir: hit.dir, front: hit.dir > 0, y, age: 0, color: mix(shade(hit.level), c.brand, 0.85) })
    if (hit.type === 'perfect' && !reduced) rings.push({ slab: hit.slab, y, at: now, big: hit.combo >= 3 })
    if (hit.type === 'cut' && !reduced) shake = 1
  }

  function reset() {
    rings = []
    pieces = []
    placedAt = new Map()
    shake = 0
  }

  /**
   * view：'play' 跟著樓頂、'whole' 拉遠看整棟；inset：上下被文字、按鈕蓋住的高度；
   * alpha：兩格 tick 之間的補間；best：畫「你的最高」那條線
   */
  function draw(g, { now, dt, view = 'play', inset = { top: 0, bottom: 0 }, alpha = 0, skin = 'window', best = 0, moving = true }) {
    if (!W || !c) return
    const floors = floorsOf(g)
    const free = Math.max(120, H - inset.top - inset.bottom)
    const near = Math.min(W / 300, H / 520, 1.7)
    let goal
    if (view === 'whole') {
      const s = Math.min(near, free / (floors * FLOOR_H + 150))
      const oy = inset.top + free / 2
      goal = { s, oy, y: (floors * FLOOR_H) / 2 - 12 }
    } else {
      goal = { s: near, oy: inset.top + free * 0.52, y: floors * FLOOR_H }
    }
    if (!cam) cam = { ...goal }
    const k = reduced ? 1 : 1 - Math.exp(-dt * (view === 'whole' ? 4 : 8))
    for (const key of ['s', 'oy', 'y']) cam[key] += (goal[key] - cam[key]) * k

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    drawScale(floors, best, true)
    ctx.save()
    if (shake > 0.02) {
      ctx.translate(0, Math.sin(now / 14) * shake * 2.2)
      shake *= Math.exp(-dt * 14)
    }

    drawPieces(dt, false)

    // 地基：往下淡出，看起來是從地面長出來的
    const g0 = g.slabs[0]
    const depth = 90
    const f = faces(shade(0))
    const yb = -depth
    const grad = (col) => {
      const a = Y(g0.w / 2, 0, g0.d / 2)
      const b = Y(g0.w / 2, yb, g0.d / 2)
      const lg = ctx.createLinearGradient(0, a, 0, b)
      lg.addColorStop(0, css(col))
      lg.addColorStop(1, css(col, 0))
      return lg
    }
    const hw = g0.w / 2
    const hd = g0.d / 2
    if (Y(0, 0, 0) < H + 200) {
      fillQuad([-hw, yb, hd, hw, yb, hd, hw, 0, hd, -hw, 0, hd], grad(f.left))
      fillQuad([hw, yb, hd, hw, yb, -hd, hw, 0, -hd, hw, 0, hd], grad(f.right))
      fillQuad([-hw, 0, -hd, hw, 0, -hd, hw, 0, hd, -hw, 0, hd], css(f.top))
    }

    // 只畫看得到的樓層
    const lowest = Math.max(1, Math.floor((cam.y - (H - cam.oy + BASE * cam.s) / cam.s) / FLOOR_H))
    for (let n = lowest; n <= floors; n++) {
      const age = now - (placedAt.get(n) ?? -1e9)
      const heat = age < DROP_MS ? 1 - age / DROP_MS : 0
      drawSlab(g.slabs[n], n, (n - 1) * FLOOR_H, skin, heat)
    }

    rings = rings.filter((r) => now - r.at < 560)
    for (const r of rings) {
      const t = (now - r.at) / 560
      const grow = easeOut(t) * (r.big ? 34 : 18)
      const s = r.slab
      ctx.beginPath()
      const [x0, x1, z0, z1] = [s.x - s.w / 2 - grow, s.x + s.w / 2 + grow, s.z - s.d / 2 - grow, s.z + s.d / 2 + grow]
      quad([x0, r.y, z0, x1, r.y, z0, x1, r.y, z1, x0, r.y, z1])
      ctx.strokeStyle = css(c.ink, (1 - t) * 0.9)
      ctx.lineWidth = r.big ? 3 : 2
      ctx.stroke()
    }

    if (moving && !g.over) {
      const top = g.slabs[floors]
      const m = { x: top.x, z: top.z, w: g.cur.w, d: g.cur.d }
      m[g.cur.axis] += offsetAt(g, g.cur.t + alpha)
      drawSlab(m, floors + 1, floors * FLOOR_H, skin, 1)
    }
    drawPieces(dt, true)
    pieces = pieces.filter((p) => p.age < 1.1)
    ctx.restore()
  }

  return { resize, readColors, react, reset, draw }
}
