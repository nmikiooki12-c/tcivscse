// 疊大樓（/play）的遊戲核心：只有規則，不碰畫面、不碰 Vue。
// - 一切由 key 決定：每日的樓是 'd:2026-12-22'，自由疊是 'f:隨機字串'。同一個 key 每個人遇到的樓板順序、速度都一樣
// - 樓板的位置只跟「這塊出現後過了幾格時間（tick）」有關，所以一局只要記下每次點擊的 tick 就能完整重播：
//   replay(key, taps) 會算出真正的層數。班級排行（src/play/board.js）的點擊紀錄就用這個驗證，後台「數據」看得到對不上的
// - 改了會影響結果的數字（速度、容許誤差、規則順序）要把 VERSION 加一，舊的重播才不會被拿來跟新的比
export const VERSION = 1
export const TICKS = 120 // 一秒幾格
export const FLOOR_H = 26
export const BASE = 100
const RANGE = 135 // 樓板來回的距離（離中心）
// 差多少以內算完美：40 層以前 4，之後慢慢變窄，到 140 層剩 1.6（不然手很準的人永遠不會結束）
const perfectWithin = (n) => 4 - 2.4 * Math.min(1, Math.max(0, (n - 40) / 100))

/** 每天輪一種工法。grow：連續完美 growFrom 次之後，每次完美樓板長回來多少 */
export const RULES = [
  { id: 'calm', name: '標準工法', desc: '沒有特別的狀況，適合破紀錄。' },
  { id: 'gust', name: '強風', desc: '樓板到兩邊會慢下來，經過中間那一下最快。', motion: 'sine', speed: 0.8 },
  { id: 'narrow', name: '窄基地', desc: '地只有七成大，第一層就要準。', size: 72, speed: 0.92 },
  { id: 'rush', name: '趕工', desc: '加速比平常更快，但是連續兩次完美，樓板就會長回來。', ramp: 1.6, growFrom: 2, grow: 12 },
  { id: 'shift', name: '輪班', desc: '一層快、一層慢，節奏要自己抓。', alt: 0.24 }
].map((r) => ({ size: BASE, speed: 1, ramp: 1, motion: 'linear', growFrom: 3, grow: 8, alt: 0, ...r }))

/** 高度的里程碑：畫面上的刻度線和「再 N 層」用 */
export const MILESTONES = [
  { n: 8, name: '1 Byte' },
  { n: 16, name: '0x10' },
  { n: 32, name: '32-bit' },
  { n: 42, name: '宇宙的答案' },
  { n: 64, name: '64-bit' },
  { n: 80, name: 'HTTP' },
  { n: 101, name: '台北 101' },
  { n: 127, name: 'localhost' },
  { n: 200, name: '200 OK' },
  { n: 255, name: 'uint8 上限' },
  { n: 404, name: 'Not Found' }
]
export const nextMilestone = (n) => MILESTONES.find((m) => m.n > n) ?? null
export const lastMilestone = (n) => MILESTONES.filter((m) => m.n <= n).pop() ?? null

function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}
function random(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 台灣時間的日期 'YYYY-MM-DD' */
export const dayKey = (ms) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10)
export const dailyKey = (ms) => `d:${dayKey(ms)}`
export const freeKey = () => `f:${Math.random().toString(36).slice(2, 10)}`

export function ruleOf(key) {
  if (!key.startsWith('d:')) return RULES[0]
  const day = Math.floor(Date.parse(key.slice(2) + 'T00:00:00Z') / 864e5)
  return RULES[((day % RULES.length) + RULES.length) % RULES.length]
}

export function createGame(key) {
  const rule = ruleOf(key)
  const g = {
    key,
    rule,
    rng: random(hash(`${VERSION}|${key}`)),
    slabs: [{ x: 0, z: 0, w: rule.size, d: rule.size, perfect: false }], // slabs[0] 是地基，不算樓層
    cur: null,
    combo: 0,
    bestCombo: 0,
    perfects: 0,
    over: false,
    taps: []
  }
  spawn(g)
  return g
}
export const floorsOf = (g) => g.slabs.length - 1

function spawn(g) {
  const n = floorsOf(g)
  const { rule } = g
  const top = g.slabs[n]
  const jitter = 1 + (g.rng() - 0.5) * 0.16
  const side = g.rng() < 0.5 ? -1 : 1
  // 一開始慢慢來，每多一層就再快一點，不會到頂：0 層 90、20 層 150、40 層 210、80 層 330
  const pace = 90 + 3 * rule.ramp * n
  const alt = 1 + (n % 2 ? rule.alt : -rule.alt)
  g.cur = { axis: n % 2 ? 'z' : 'x', side, v: pace * rule.speed * jitter * alt, t: 0, w: top.w, d: top.d }
}

/** 移動中的樓板現在離正中間多遠（t 可以是小數，畫面補間用） */
export function offsetAt(g, t = g.cur.t) {
  const { v, side } = g.cur
  const travelled = (v * t) / TICKS
  const cycle = RANGE * 4
  if (g.rule.motion === 'sine') return round(-side * RANGE * Math.cos((travelled / cycle) * Math.PI * 2))
  const p = travelled % cycle
  return round(side * (p < RANGE * 2 ? p - RANGE : RANGE * 3 - p))
}
const round = (x) => Math.round(x * 100) / 100

/** 放下樓板。回傳這一下的結果，給畫面和聲音用 */
export function drop(g) {
  if (g.over) return null
  const { axis } = g.cur
  const size = axis === 'x' ? 'w' : 'd'
  const top = g.slabs[g.slabs.length - 1]
  const off = offsetAt(g)
  const level = g.slabs.length
  g.taps.push(g.cur.t)

  if (Math.abs(off) <= perfectWithin(level - 1)) {
    g.combo++
    g.perfects++
    g.bestCombo = Math.max(g.bestCombo, g.combo)
    const slab = { x: top.x, z: top.z, w: top.w, d: top.d, perfect: true }
    const grew = g.combo >= g.rule.growFrom ? Math.min(g.rule.grow, g.rule.size - slab[size]) : 0
    if (grew > 0) {
      slab[size] = round(slab[size] + grew)
      // 往基地中間長，樓才不會越長越歪
      slab[axis] = round(slab[axis] - Math.sign(slab[axis]) * Math.min(Math.abs(slab[axis]), grew / 2))
    }
    g.slabs.push(slab)
    spawn(g)
    return { type: 'perfect', level, slab, grew: grew > 0, combo: g.combo }
  }

  const keep = round(top[size] - Math.abs(off))
  g.combo = 0
  if (keep <= 0) {
    g.over = true
    return { type: 'miss', level, piece: { x: top.x, z: top.z, w: top.w, d: top.d, [axis]: top[axis] + off }, dir: Math.sign(off), axis }
  }
  const slab = { x: top.x, z: top.z, w: top.w, d: top.d, perfect: false }
  slab[size] = keep
  slab[axis] = round(top[axis] + off / 2)
  const cut = Math.abs(off)
  const piece = { ...slab, [size]: cut, [axis]: top[axis] + off / 2 + Math.sign(off) * (keep / 2 + cut / 2) }
  g.slabs.push(slab)
  spawn(g)
  return { type: 'cut', level, slab, piece, dir: Math.sign(off), axis }
}

/** 用點擊紀錄重新算一次；紀錄不合理（不是整數、結束後還有點擊）就回 null */
export function replay(key, taps) {
  const g = createGame(key)
  for (const t of taps) {
    if (g.over || !Number.isInteger(t) || t < 0) return null
    g.cur.t = t
    drop(g)
  }
  return { floors: floorsOf(g), over: g.over, perfects: g.perfects, bestCombo: g.bestCombo }
}
