// 水溝的畫面：畫在 132 像素高的小畫布上再放大，整個場景都是像素風。顏色讀 base.css 的 --ditch-*、--farm-*。
// 座標以中間 160 寬為準，畫面比較寬時兩邊多出來的是牆和水（ox 是左邊多了多少）。
import { FISH_ART } from './fishArt.js'
import { INKS } from './farmArt.js'

const H = 132
const WALL = 29 // 對面的牆從哪裡開始
const WATER = 56
const BANK = 114
const CAST_MS = 450
const FLY_MS = 1300

const TIP = { hand: [114, 66], stand: [49, 74] }
const BASE = { hand: [150, 133], stand: [56, 124] }
/** 浮標停在哪裡 */
const AT = { near: [80, 102], mid: [84, 81], far: [74, 65], pipe: [25, 58] }

const TOKENS = ['sky', 'sky-dusk', 'sky-night', 'wall', 'wall-2', 'bank', 'bank-2', 'water', 'water-2', 'water-3', 'mud']

export function createPond(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext('2d')
  let W = 160
  let ox = 0
  let c = {}
  let fly = null // 剛拉起來的東西：{ id, from, at }
  let rings = []
  const landed = { hand: 0, stand: 0 } // 這一竿的水花畫過了沒（記丟下去的時間）
  let ringAt = 0

  function resize() {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    W = Math.min(300, Math.max(150, Math.round((H * r.width) / r.height)))
    ox = Math.round((W - 160) / 2)
    canvas.width = W
    canvas.height = H
    const cs = getComputedStyle(document.documentElement)
    c = Object.fromEntries(TOKENS.map((n) => [n, cs.getPropertyValue(`--ditch-${n}`).trim()]))
    for (const [k, v] of Object.entries(INKS)) c[k] = cs.getPropertyValue(v).trim()
    c.dark = cs.getPropertyValue('--farm-cabinet').trim()
  }

  const box = (x, y, w, h, col) => {
    ctx.fillStyle = col
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function sprite(rows, x, y) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') box(x + i, y + j, 1, 1, c[row[i]])
    })
  }
  /** 一格一格的線；sag 是中間往下垂多少 */
  function line(a, b, col, { sag = 0, w = 1 } = {}) {
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1))
    for (let i = 0; i <= n; i++) {
      const p = i / n
      box(a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p + sag * 4 * p * (1 - p), w, 1, col)
    }
  }
  const hash = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1

  // ---------- 背景 ----------
  function sky(hour) {
    const night = hour >= 19 || hour < 5.5
    const dusk = !night && (hour >= 17 || hour < 7)
    box(0, 0, W, WALL, night ? c['sky-night'] : dusk ? c['sky-dusk'] : c.sky)
    if (night) {
      for (let i = 0; i < 26; i++) box(hash(i) * W, hash(i + 50) * 20, 1, 1, i % 3 ? c.m : c.w)
      box(ox + 126, 4, 6, 8, c.y)
      box(ox + 125, 5, 8, 6, c.y)
      box(ox + 128, 6, 2, 2, c.t)
    } else {
      for (const [x, y, w] of [[18, 7, 16], [96, 4, 12], [140, 11, 14], [-40, 9, 14], [184, 6, 16]]) {
        box(ox + x, y, w, 2, c.w)
        box(ox + x + 3, y - 2, w - 8, 2, c.w)
      }
    }
    // 校舍
    box(ox + 40, 9, 62, WALL - 9, c['wall-2'])
    box(ox + 38, 8, 66, 2, c.wall)
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 2; j++) box(ox + 44 + i * 6, 13 + j * 7, 3, 4, night ? ((i * 5 + j * 3) % 7 < 2 ? c.y : c.dark) : c.sky)
    // 樹
    for (const x of [-46, -18, 8, 112, 138, 170, 202]) {
      box(ox + x + 5, 20, 2, 8, c.T)
      box(ox + x, 12, 12, 9, c.d)
      box(ox + x + 2, 10, 8, 2, c.d)
      box(ox + x + 2, 12, 4, 3, c.g)
    }
    return night ? 0.42 : dusk ? 0.16 : 0
  }
  function wall(t, low) {
    box(0, WALL, W, WATER - WALL + low, c.wall)
    box(0, WALL, W, 2, c.bank)
    for (let x = (ox % 28) - 28; x < W; x += 28) box(x, WALL + 2, 1, WATER - WALL + low, c['wall-2'])
    for (let i = 0; i < 14; i++) box(hash(i + 9) * W, WALL + 5 + hash(i + 30) * 13, 2 + Math.round(hash(i) * 4), 1, c['wall-2'])
    box(0, WATER - 3, W, 3, c['wall-2'])
    // 牆頭的草
    for (let i = 0; i < W / 9; i++) {
      const x = i * 9 + Math.round(hash(i + 3) * 6)
      box(x, WALL - 2, 1, 2, c.d)
      box(x + 1, WALL - 1 - (i % 3), 1, 2, c.g)
    }
    // 水管：流一點水出來
    const px = ox + 25
    for (let y = -8; y <= 8; y++) {
      const w = Math.floor(Math.sqrt(68 - y * y))
      box(px - w, 44 + y, w * 2, 1, c.m)
      const v = Math.floor(Math.sqrt(Math.max(0, 40 - y * y)))
      if (v) box(px - v, 44 + y, v * 2, 1, c.dark)
    }
    if (low < 20) {
      box(px - 2, 49, 4, 7 + low, c['water-3'])
      box(px - 2 + (Math.floor(t * 6) % 3), 49, 1, 7 + low, c.w)
    }
  }
  function water(t, low) {
    const top = WATER + low
    if (low) box(0, WATER, W, BANK - WATER, c.mud)
    if (top < BANK) {
      box(0, top, W, BANK - top, c['water-2'])
      box(0, top + 9, W, BANK - top - 9, c.water)
      box(0, top, W, 1, c['water-3'])
    } else {
      // 水流光了，剩幾灘
      for (const [x, y, w] of [[30, 78, 26], [66, 101, 34], [104, 70, 18]]) box(ox + x, y, w, 2, c.water)
    }
    for (let i = 0; i < W / 6; i++) {
      const y = top + 3 + Math.floor(hash(i + 70) * 52)
      if (y >= BANK - 1) continue
      const len = 3 + Math.round(hash(i + 11) * 5)
      const x = (hash(i) * (W + 20) + t * (2 + hash(i + 5) * 3)) % (W + 20) - 10
      if ((Math.floor(t * 1.5 + hash(i) * 9) % 4)) box(x, y, len, 1, c['water-3'])
    }
  }
  function bank() {
    box(0, BANK, W, H - BANK, c['bank-2'])
    box(0, BANK, W, 5, c.bank)
    box(0, BANK, W, 1, c.w)
    for (let x = (ox % 40) - 14; x < W; x += 40) box(x, BANK + 1, 1, H - BANK, c['wall-2'])
    for (const x of [-30, 36, 98, 132, 190]) {
      box(ox + x, BANK - 3, 1, 4, c.d)
      box(ox + x + 2, BANK - 5, 1, 6, c.g)
      box(ox + x + 4, BANK - 2, 1, 3, c.d)
    }
  }
  const ripple = (r, now) => {
    const p = (now - r.at) / 700
    const w = Math.round(3 + p * r.big)
    ctx.globalAlpha = 1 - p
    box(r.x - w, r.y, 2, 1, c.w)
    box(r.x + w - 1, r.y, 2, 1, c.w)
    box(r.x - w + 2, r.y - 1, w * 2 - 4, 1, c.w)
    box(r.x - w + 2, r.y + 1, w * 2 - 4, 1, c.w)
    ctx.globalAlpha = 1
  }
  const ring = (p, now, big = 6) => {
    if (!reduced) rings.push({ x: Math.round(p[0]), y: Math.round(p[1]), at: now, big })
  }

  // ---------- 竿子、線、浮標 ----------
  function rod(slot, s, now, t) {
    const bite = s?.kind === 'bite'
    const tip = [TIP[slot][0] + ox, TIP[slot][1] + (bite ? 4 + (reduced ? 0 : Math.round(Math.sin(t * 22))) : 0)]
    const base = [BASE[slot][0] + ox, BASE[slot][1]]
    line(base, tip, c.T, { w: 2 })
    line([base[0] + (tip[0] - base[0]) * 0.55, base[1] + (tip[1] - base[1]) * 0.55], tip, c.t)
    if (slot === 'stand') {
      // Y 字架
      line([base[0] - 1, BANK + 9], [base[0] - 1, BANK - 4], c.k)
      line([base[0] - 4, BANK - 7], [base[0] - 1, BANK - 4], c.k)
      line([base[0] + 2, BANK - 7], [base[0] - 1, BANK - 4], c.k)
    }
    if (!s) {
      // 沒丟：線垂著
      const sway = reduced ? 0 : Math.round(Math.sin(t * 1.7) * 1.2)
      line(tip, [tip[0] + sway, tip[1] + 16], c.w)
      float(tip[0] + sway, tip[1] + 22)
      return
    }
    const to = [AT[s.spot][0] + ox, AT[s.spot][1]]
    const p = reduced ? 1 : Math.min(1, (now - s.at) / CAST_MS)
    if (p < 1) {
      const pos = [tip[0] + (to[0] - tip[0]) * p, tip[1] + (to[1] - tip[1]) * p - Math.sin(p * Math.PI) * 20]
      line(tip, pos, c.w)
      return float(pos[0], pos[1])
    }
    if (landed[slot] !== s.at) {
      landed[slot] = s.at
      if (now - s.at < 1500) ring(to, now, 9)
    }
    const dip = bite ? 6 : s.kind === 'nibble' ? 3 : reduced ? 0 : Math.round(Math.sin(t * 2.4 + to[0]) * 0.8)
    line(tip, [to[0], Math.min(to[1], to[1] - 6 + dip)], c.w, { sag: bite ? 0 : 5 })
    float(to[0], to[1] + dip, to[1])
    if (s.kind !== 'wait' && now - ringAt > (bite ? 260 : 400)) {
      ringAt = now
      ring(to, now, bite ? 11 : 4)
    }
    if (bite) {
      const y = to[1] - 25 - (reduced ? 0 : Math.floor(t * 6) % 2)
      box(to[0] - 3, y, 7, 16, c.dark)
      box(to[0] - 1, y + 2, 3, 7, c.y)
      box(to[0] - 1, y + 11, 3, 3, c.y)
    }
  }
  /** 浮標：surface 以下的看不到 */
  function float(x, y, surface = Infinity) {
    const rows = [[1, c.w], [1, c.w], [3, c.r], [5, c.r], [5, c.r], [5, c.w], [5, c.w], [3, c.w]]
    rows.forEach(([w, col], i) => {
      const yy = Math.round(y) - 6 + i
      if (yy <= surface) box(x - (w - 1) / 2, yy, w, 1, col)
    })
  }

  /** 拉起來：東西從浮標那邊飛上來 */
  function up(id, spot, now) {
    fly = { id, from: [AT[spot][0] + ox, AT[spot][1]], at: now }
    ring(fly.from, now, 14)
  }
  /** 拉太早：濺一點水 */
  const splash = (spot, now) => ring([AT[spot][0] + ox, AT[spot][1]], now, 7)

  /** v：now、hour（幾點）、rain、hand／stand（look() 的結果）、hasStand、fed（貓剛吃到）、drain（水少掉的程度 0–1） */
  function draw(v) {
    if (!c.sky) return
    const { now } = v
    const t = reduced ? 0 : (now / 1000) % 1e5
    const low = Math.round((v.drain ?? 0) * (BANK - WATER + 1))
    ctx.clearRect(0, 0, W, H)
    const night = sky(v.hour)
    wall(t, low)
    water(t, low)
    rings = rings.filter((r) => now - r.at < 700)
    for (const r of rings) ripple(r, now)
    bank()
    if (night) {
      ctx.globalAlpha = night
      box(0, WALL - 3, W, H, c['sky-night'])
      ctx.globalAlpha = 1
    }
    sprite(FISH_ART[!reduced && Math.floor(t * 1.2) % 5 === 0 ? 'sit2' : 'sit'], ox + 8, BANK - 9)
    if (v.fed) {
      const k = Math.min(5, Math.round((v.fed - 1) * 6))
      box(ox + 16, BANK - 16 - k, 2, 2, c.r)
      box(ox + 19, BANK - 16 - k, 2, 2, c.r)
      box(ox + 16, BANK - 14 - k, 5, 1, c.r)
      box(ox + 17, BANK - 13 - k, 3, 1, c.r)
      box(ox + 18, BANK - 12 - k, 1, 1, c.r)
    }
    if (v.hasStand) rod('stand', v.stand, now, t)
    rod('hand', v.hand, now, t)
    if (v.rain) {
      ctx.globalAlpha = 0.5
      for (let i = 0; i < W / 3; i++) {
        const y = (hash(i + 21) * H + t * (90 + hash(i) * 40)) % H
        box((hash(i) * W - y * 0.25 + W) % W, y, 1, 3, c.w)
      }
      ctx.globalAlpha = 1
    }
    if (fly) {
      const age = now - fly.at
      if (age > FLY_MS) fly = null
      else {
        const p = reduced ? 1 : 1 - (1 - Math.min(1, age / 420)) ** 3
        const x = Math.round(fly.from[0] - 8 + (ox + 72 - fly.from[0] + 8) * p)
        const y = Math.round(fly.from[1] - 8 + (38 - fly.from[1] + 8) * p)
        if (p > 0.55) box(x - 3, y - 3, 22, 22, c.dark)
        sprite(FISH_ART[fly.id], x, y)
      }
    }
  }

  return { resize, draw, up, splash }
}
