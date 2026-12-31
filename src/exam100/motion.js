// 統測剩 100 天那天的倒數：100 顆玻璃珠排成「100」，一顆是一天。
// 動畫只講一件事——昨天還有 101 顆，今天少了一顆：
//   落下  101 顆珠子掉進倒數卡片，排成「101」
//   停    讓人看得出來是 101
//   掉    最後一個字的底座有一顆往外一跳，掉到卡片下面不見
//   換    那個字剩下的珠子重新站好，「1」變成「0」；最後從左到右亮一下
// 字是手排的：「1」用 34 顆、「0」用 33 顆，所以 101 剛好 101 顆、100 剛好 100 顆，前兩個字完全不用動。
// 這裡都是純函式：給時間，回傳每顆珠子在哪裡。珠子的樣子用學期回顧那套（src/recap/beads.js）。
import { rnd } from '../recap/layouts.js'

export const DAYS = 100
const TAU = Math.PI * 2

// ---------- 字：單位是珠子的半徑，(0, 0) 在字的正中間，y 往下 ----------
const HALF = 7.9 // 最上面那顆到中間多高
/** 一圈珠子，照弧長平均分 */
function ring(n, a, b, turn) {
  const pts = []
  const at = (u) => {
    const c = Math.cos(u)
    const s = Math.sin(u)
    return [Math.sign(c) * Math.abs(c) ** 0.88 * a, Math.sign(s) * Math.abs(s) ** 0.88 * b]
  }
  const N = 720
  const len = [0]
  for (let i = 1; i <= N; i++) {
    const [x0, y0] = at(((i - 1) / N) * TAU - Math.PI / 2)
    const [x1, y1] = at((i / N) * TAU - Math.PI / 2)
    len.push(len[i - 1] + Math.hypot(x1 - x0, y1 - y0))
  }
  for (let k = 0, i = 0; k < n; k++) {
    const want = ((k + turn) / n) * len[N]
    while (len[i] < want) i++
    const [x, y] = at((i / N) * TAU - Math.PI / 2)
    pts.push({ x, y })
  }
  return pts
}
const line = (n, x0, y0, x1, y1) => Array.from({ length: n }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / (n - 1), y: y0 + ((y1 - y0) * i) / (n - 1) }))
const ZERO = [...ring(19, 4.9, HALF, 0), ...ring(14, 3.08, HALF - 1.85, 0.5)]
const ONE = [
  ...line(7, 0.87, -HALF, 0.87, HALF - 3.6), // 直的，兩排錯開
  ...line(6, -0.87, -HALF + 1.02, -0.87, HALF - 4.62),
  ...line(4, -2.45, -HALF + 1.95, -6.4, -HALF + 6.5), // 上面那一撇
  ...line(4, -2.6, -HALF + 4.15, -6.4, -HALF + 8.6),
  ...line(6, -5, HALF - 1.75, 5, HALF - 1.75),
  ...line(7, -6, HALF, 6, HALF) // 底座，最後一顆就是少掉的那天
]
const GAP = 2.4
const box = (g) => [Math.min(...g.map((p) => p.x)) - 1, Math.max(...g.map((p) => p.x)) + 1]
const put = (g, x) => g.map((p) => ({ x: p.x + x, y: p.y + HALF + 1 }))
const [l1, r1] = box(ONE)
const [l0, r0] = box(ZERO)
const c1 = -l1
const c2 = c1 + r1 + GAP - l0
const c3 = c2 + r0 + GAP - l0
/** 整個數字有多寬、多高（珠子半徑的幾倍）；101 的底座比 100 寬一點，留給它，才不會碰到旁邊的「天」 */
export const WIDE = c3 + Math.max(r0, r1)
export const HIGH = HALF * 2 + 2

/** 「1」剩下的 33 顆各自走到「0」的哪裡：兩兩交換到總路程最短，才不會交叉亂飛 */
function pair(a, b) {
  const to = [...b]
  const d = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2
  for (let again = true; again; ) {
    again = false
    for (let i = 0; i < to.length; i++)
      for (let j = i + 1; j < to.length; j++)
        if (d(a[i], to[j]) + d(a[j], to[i]) < d(a[i], to[i]) + d(a[j], to[j]) - 1e-6) {
          ;[to[i], to[j]] = [to[j], to[i]]
          again = true
        }
  }
  return to
}
const still = [...put(ONE, c1), ...put(ZERO, c2)]
const last = put(ONE, c3)
/** 昨天的 101 顆（最後一顆會掉）和今天的 100 顆，順序一樣 */
export const FROM = [...still, ...last]
export const TO = [...still, ...pair(last.slice(0, -1), put(ZERO, c3))]

// ---------- 時間（秒） ----------
const FALL = 0.55
const DROP_AT = 1.8
const SHIFT_AT = 2.2
const SHIFT = 0.8
const WAVE_AT = 3.1
/** 整段幾秒 */
export const LENGTH = 4

const clamp = (v) => Math.max(0, Math.min(1, v))
const outQuint = (k) => 1 - (1 - k) ** 5
/** 往下掉，碰到位置時小小彈一下 */
const land = (k) => (k < 0.74 ? (k / 0.74) ** 2 : 1 - 0.05 * Math.sin(((k - 0.74) / 0.26) * Math.PI))

/**
 * 第 t 秒每顆珠子的位置（px）。x0、y0 是數字左上角在卡片裡的位置，r 是珠子半徑，h 是卡片高度：
 * 珠子從卡片上緣外面進來，掉的那顆從下緣出去。
 */
export function frame(t, { x0, y0, r, h }) {
  const px = (p) => ({ x: x0 + p.x * r, y: y0 + p.y * r, r })
  if (t >= LENGTH) return TO.map(px)
  const out = []
  for (let i = 0; i <= DAYS; i++) {
    const a = px(FROM[i])
    const u = FROM[i].x / WIDE
    const k = (t - u * 0.5 - rnd(i, 4) * 0.35) / FALL
    if (k <= 0) continue
    const top = -r * (2 + rnd(i, 5) * 6)
    let { x } = a
    let y = top + (a.y - top) * land(clamp(k))
    let size = r
    if (i === DAYS) {
      // 掉的那顆：跳一下，往外拋出去
      const s = Math.max(0, t - DROP_AT)
      x += s * r * 9
      y += s * -r * 34 + s * s * r * 75
      if (y - r > h) continue
    } else {
      const b = px(TO[i])
      const m = outQuint(clamp((t - SHIFT_AT - rnd(i, 6) * 0.12) / SHIFT))
      x += (b.x - x) * m
      y += (b.y - y) * m
      const glow = clamp(1 - Math.abs((t - WAVE_AT) / 0.7 - 0.15 - (TO[i].x / WIDE) * 0.7) / 0.15)
      size *= 1 + 0.18 * glow * glow * (3 - 2 * glow)
    }
    out.push({ x, y, r: size })
  }
  return out
}
