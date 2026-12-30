// 學期回顧的珠子要站在哪裡。整份回顧只有一種東西：一顆珠子是一個上課日，換頁時同一顆珠子移到下一個位置。
// 每個函式回傳 [{ x, y, r, c }]，照日期排（第 0 顆是開學那天）；單位是畫面的 px，c 是顏色代號（index.js 的 INKS）。
// 都是純函式、不碰畫面，同樣的輸入一定得到同樣的排法。
const TAU = Math.PI * 2
/** 固定的亂數：同一顆珠子每次都一樣 */
export const rnd = (i, k = 0) => {
  const s = Math.sin((i + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** 封面：一大圈繞著標題慢慢轉。box 是整個畫面 */
export function ring(n, box, t = 0) {
  const a = box.w * (box.w > box.h ? 0.37 : 0.49)
  const b = box.h * (box.w > box.h ? 0.37 : 0.36)
  const u = Math.min(box.w, box.h)
  return Array.from({ length: n }, (_, i) => {
    const big = Math.pow(rnd(i, 3), 2.6)
    // 大顆的往外站，不要壓到中間的字
    const s = 1 + (rnd(i, 1) - 0.42) * 0.3 + big * 0.06
    const th = (i / n) * TAU - Math.PI / 2 + t * 0.035 + (rnd(i, 2) - 0.5) * 0.06
    return { x: box.x + box.w / 2 + Math.cos(th) * a * s, y: box.y + box.h / 2 + Math.sin(th) * b * s, r: u * (0.014 + 0.05 * big), c: 0 }
  })
}

/** 首頁入口的卡片：一條大大小小的珠子流過去，字在左邊。寬的卡片橫著流，手機直著流 */
export function stream(n, w, h) {
  const wide = w > 640
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1)
    const j = rnd(i, 1) - 0.5
    const big = Math.pow(rnd(i, 3), 2.4)
    return wide
      ? { x: w * (0.46 + 0.58 * u), y: h * (0.5 + 0.27 * Math.sin(u * TAU * 1.15 + 0.4) + j * 0.3), r: h * (0.022 + 0.095 * big) }
      : { x: w * (0.82 + 0.12 * Math.sin(u * TAU * 1.05 + 2.4) + j * 0.3), y: h * (1.12 * u - 0.06), r: w * (0.01 + 0.046 * big) }
  })
}

/** 把 n 顆珠子平均塞進一個形狀（pts：形狀裡的點）。每一顆一直往自己那一塊的中心靠，最後就會排得很勻 */
export function pack(pts, n, rounds = 40) {
  // 開頭：每一顆都放在離其他人最遠的地方
  const sites = [{ ...pts[0] }]
  const far = pts.map(() => Infinity)
  while (sites.length < n) {
    const s = sites[sites.length - 1]
    let k = 0
    pts.forEach((p, i) => {
      far[i] = Math.min(far[i], (p.x - s.x) ** 2 + (p.y - s.y) ** 2)
      if (far[i] > far[k]) k = i
    })
    sites.push({ ...pts[k] })
  }
  for (let k = 0; k < rounds; k++) {
    const sum = sites.map(() => [0, 0, 0])
    for (const p of pts) {
      let best = 0
      let d = Infinity
      for (let i = 0; i < n; i++) {
        const e = (p.x - sites[i].x) ** 2 + (p.y - sites[i].y) ** 2
        if (e < d) (d = e), (best = i)
      }
      sum[best][0] += p.x
      sum[best][1] += p.y
      sum[best][2]++
    }
    sum.forEach(([x, y, m], i) => m && Object.assign(sites[i], { x: x / m, y: y / m }))
  }
  const gaps = sites.map((a, i) => Math.min(...sites.map((b, j) => (i === j ? Infinity : Math.hypot(a.x - b.x, a.y - b.y)))))
  gaps.sort((a, b) => a - b)
  return { sites, r: gaps[Math.floor(n * 0.5)] / 2 }
}

/** 數字：n 顆珠子排成「n」。glyph：{ pts, w, h }（字的形狀，畫在外面） */
export function digits(n, box, glyph) {
  const { sites, r } = (glyph.packed ??= pack(glyph.pts, n))
  const k = Math.min(box.w / (glyph.w + r * 0.6), box.h / (glyph.h + r * 0.6))
  const x0 = box.x + (box.left ? 0 : (box.w - glyph.w * k) / 2)
  const y0 = box.y + (box.h - glyph.h * k) / 2
  return sites
    .slice()
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map((p) => ({ x: x0 + p.x * k, y: y0 + p.y * k, r: r * k * 1.05, c: 0 }))
}

/** 路：一條來回彎的路，從開學走到休業式。考試和大日子的珠子大一點、換顏色 */
export function path(n, box, { exam = [], big = [] } = {}) {
  const rows = box.h < 330 ? 5 : box.w < 520 ? 6 : 5
  const pitch = Math.min(box.h / (rows - 0.35), box.w < 520 ? 92 : 150)
  const R = pitch / 2
  const L = box.w - R * 2
  const arc = Math.PI * R
  const total = rows * L + (rows - 1) * arc
  const step = total / (n - 1)
  const r = Math.min(step * 0.36, pitch * 0.15)
  const y0 = box.y + (box.h - pitch * (rows - 1)) / 2 - pitch * 0.12
  const ex = new Set(exam)
  const bg = new Set(big)
  return Array.from({ length: n }, (_, i) => {
    let s = i * step
    let row = 0
    let x = 0
    let y = 0
    let mid = 0 // 在彎道上：彎道中間的高度（字要寫在彎道裡面）
    for (; row < rows; row++) {
      const back = row % 2
      if (s <= L + 0.01 || row === rows - 1) {
        x = back ? box.x + box.w - R - s : box.x + R + s
        y = y0 + row * pitch
        break
      }
      s -= L
      if (s <= arc) {
        const a = s / R - Math.PI / 2
        x = (back ? box.x + R : box.x + box.w - R) + Math.cos(a) * R * (back ? -1 : 1)
        y = y0 + row * pitch + R + Math.sin(a) * R
        mid = y0 + row * pitch + R
        break
      }
      s -= arc
    }
    const c = ex.has(i) ? 1 : bg.has(i) ? 2 : 0
    return { x, y, r: c ? r * 1.32 : r, c, mid }
  })
}

/** 花：有上到這一科的那些天在中間，其他天在外圈，小一點、暗一點 */
export function bloom(n, box, at) {
  const lit = new Set(at)
  const m = at.length
  const A = Math.PI * (3 - Math.sqrt(5))
  const half = Math.min(box.w, box.h) / 2
  const inner = Math.sqrt(m)
  const out = Math.sqrt(m * 1.35 + (n - m) * 0.62)
  const s = (half * 0.95) / out
  let a = 0
  let b = 0
  return Array.from({ length: n }, (_, i) => {
    const on = lit.has(i)
    const k = on ? a++ : m + b++
    const rad = on ? s * Math.sqrt(k + 0.5) : s * Math.sqrt(inner * inner * 1.35 + (k - m + 0.5) * 0.62)
    return { x: box.x + box.w / 2 + Math.cos(k * A) * rad, y: box.y + box.h / 2 + Math.sin(k * A) * rad, r: s * (on ? 0.82 : 0.4), c: on ? 3 : 4 }
  })
}

const eggAt = (th, a, b) => ({ x: Math.sin(th) * a * (1 - 0.13 * Math.cos(th)), y: -Math.cos(th) * b })
/** 蛋殼：兩圈珠子圍成一顆蛋，找到的蛋放在裡面 */
export function shell(n, box) {
  const b = Math.min(box.h / 2, box.w / 2 / 0.79) * 0.95
  const a = b * 0.79
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const n1 = Math.round(n * 0.53)
  const loop = (m, k) => {
    // 照弧長平均放
    const fine = Array.from({ length: 721 }, (_, i) => eggAt((i / 720) * TAU, a * k, b * k))
    const len = [0]
    for (let i = 1; i <= 720; i++) len.push(len[i - 1] + Math.hypot(fine[i].x - fine[i - 1].x, fine[i].y - fine[i - 1].y))
    let j = 0
    return Array.from({ length: m }, (_, i) => {
      const s = ((i + (k < 1 ? 0.5 : 0)) / m) * len[720]
      while (len[j + 1] < s) j++
      return { ...fine[j], gap: len[720] / m }
    })
  }
  const outer = loop(n1, 1)
  const gap = outer[0].gap
  const inner = loop(n - n1, 1 - (gap * 0.98) / b)
  // 一顆外圈、一顆內圈輪流，日期才會順著蛋繞一圈
  const out = []
  let i = 0
  let j = 0
  while (out.length < n) out.push(i / n1 <= j / (n - n1) && i < n1 ? outer[i++] : j < n - n1 ? inner[j++] : outer[i++])
  return out.map((p) => ({ x: cx + p.x, y: cy + p.y, r: gap * 0.46, c: 0 }))
}
/** 蛋殼裡面放蛋的位置：[{ x, y, w }]，w 是蛋的寬 */
export function nest(k, box) {
  const b = Math.min(box.h / 2, box.w / 2 / 0.79) * 0.95
  const cols = k <= 1 ? [1] : k <= 2 ? [2] : k <= 3 ? [1, 2] : k <= 4 ? [2, 2] : k <= 5 ? [2, 3] : k <= 6 ? [1, 2, 3] : k <= 7 ? [2, 3, 2] : k <= 8 ? [2, 3, 3] : k <= 9 ? [2, 3, 4] : k <= 10 ? [1, 2, 3, 4] : k <= 11 ? [2, 3, 3, 3] : [2, 3, 4, 3]
  const w = Math.min((b * 1.1) / Math.max(...cols), (b * 1.18) / cols.length / 1.12, b * 0.62)
  const out = []
  cols.forEach((m, row) => {
    const y = box.y + box.h / 2 + b * 0.06 + (row - (cols.length - 1) / 2) * w * 1.16
    for (let i = 0; i < m; i++) out.push({ x: box.x + box.w / 2 + (i - (m - 1) / 2) * w * 1.04, y, w })
  })
  return out.slice(0, k)
}

// ---------- 遊戲：珠子排成玩得最好的那個遊戲的樣子 ----------
function snake(n, box, t) {
  const turns = box.w > box.h * 1.3 ? 5 : 3.5
  const at = (s) => ({ x: box.x + box.w / 2 + Math.sin(s * turns * Math.PI + t * 0.45) * box.w * 0.41, y: box.y + box.h * (0.95 - 0.86 * s) })
  const fine = Array.from({ length: 1201 }, (_, i) => at(i / 1200))
  const len = [0]
  for (let i = 1; i <= 1200; i++) len.push(len[i - 1] + Math.hypot(fine[i].x - fine[i - 1].x, fine[i].y - fine[i - 1].y))
  const gap = len[1200] / (n - 1)
  let j = 0
  return Array.from({ length: n }, (_, i) => {
    while (j < 1200 && len[j + 1] < i * gap) j++
    const k = i / (n - 1)
    return { ...fine[j], r: Math.min(gap * 1.15, 24) * (i === n - 1 ? 1.6 : 0.35 + 0.65 * Math.min(1, k * 2.4)), c: i === n - 1 ? 3 : 0 }
  })
}
function tower(n, box, t) {
  const per = box.w > box.h * 1.1 ? 7 : 6
  const layers = Math.floor(n / per)
  const rest = n - layers * per
  const reach = rest ? per / 2 + 1.1 + (rest - 1) * 1.25 + 0.5 : 0
  const d = Math.min((box.h * 0.97) / layers, (box.w * 0.7) / per, reach ? (box.w * 0.52) / reach : Infinity)
  let shift = 0
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / per)
    // 湊不滿一層的那幾顆：沒疊好，掉在旁邊
    if (row === layers) return { x: box.x + box.w / 2 - d * (per / 2 + 1.1 + (i % per) * 1.25), y: box.y + box.h - d * 0.5, r: d * 0.48, c: 0 }
    if (i % per === 0 && row) shift += (rnd(row, 9) - 0.5) * d * 0.7 - shift * 0.12
    const sway = Math.sin(t * 0.9) * d * 0.5 * (row / layers) ** 2
    return { x: box.x + box.w / 2 + ((i % per) - (per - 1) / 2) * d + shift + sway, y: box.y + box.h - d * (row + 0.5), r: d * 0.48, c: row === layers - 1 ? 3 : 0 }
  })
}
function merge(n, box) {
  // 一杯大大小小的球：大的先放，小的找得到的最低的縫
  const w = Math.min(box.w, box.h * 0.82)
  const x0 = box.x + (box.w - w) / 2
  const floor = box.y + box.h
  const size = Array.from({ length: n }, (_, i) => w * (i < 2 ? 0.155 : i < 5 ? 0.108 : i < 12 ? 0.074 : i < 34 ? 0.05 : 0.034))
  const put = []
  for (let i = 0; i < n; i++) {
    const r = size[i]
    let best = null
    for (let k = 0; k <= 72; k++) {
      const x = x0 + r + ((w - r * 2) * k) / 72
      let y = floor - r
      for (const p of put) {
        const dx = Math.abs(p.x - x)
        if (dx < p.r + r) y = Math.min(y, p.y - Math.sqrt((p.r + r) ** 2 - dx * dx))
      }
      if (!best || y > best.y + 0.01) best = { x, y }
    }
    put.push({ ...best, r, c: i < 2 ? 3 : 0 })
  }
  return put.map((p) => ({ ...p, r: p.r * 0.985 }))
}
function roll(n, box, t) {
  // 一條往下彎的軌道，最後一顆是在滾的那顆
  const pts = Array.from({ length: n - 1 }, (_, i) => {
    const s = i / (n - 2)
    const th = s * TAU * 1.9 + 0.5
    const k = 1 - s * 0.62
    return { x: box.x + box.w / 2 + Math.cos(th) * box.w * 0.44 * k, y: box.y + box.h * 0.5 + Math.sin(th) * box.h * 0.4 * k, r: Math.min(box.w, box.h) * 0.034 * (0.6 + 0.4 * k), c: 0 }
  })
  const at = ((t * 0.05) % 1) * (pts.length - 1)
  const a = pts[Math.floor(at)]
  const b = pts[Math.min(pts.length - 1, Math.floor(at) + 1)]
  const f = at % 1
  const r = Math.min(box.w, box.h) * 0.095
  pts.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f - r * 0.9, r, c: 3 })
  return pts
}
export const GAMES = { snake, merge, tower, roll }

// ---------- 換頁 ----------
const clamp = (v) => Math.max(0, Math.min(1, v))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
/**
 * 兩頁之間的樣子：f 從 0 到 1。每一顆晚一點點出發、走一條微彎的路，手指拖到一半停住也是好看的。
 * 顏色回傳 [從, 到, 比例]，讓外面去調。
 */
export function between(a, b, f, out = []) {
  const n = a.length
  const lag = 0.38
  for (let i = 0; i < n; i++) {
    const p = a[i]
    const q = b[i]
    const u = ease(clamp((f * (1 + lag) - (0.65 * (i / n) + 0.35 * rnd(i, 4)) * lag) / 1))
    const bend = Math.sin(u * Math.PI) * (rnd(i, 5) - 0.5) * 0.5
    const dx = q.x - p.x
    const dy = q.y - p.y
    const o = (out[i] ??= {})
    o.x = p.x + dx * u - dy * bend
    o.y = p.y + dy * u + dx * bend
    o.r = p.r + (q.r - p.r) * u
    o.from = p.c
    o.to = q.c
    o.u = u
  }
  out.length = n
  return out
}
