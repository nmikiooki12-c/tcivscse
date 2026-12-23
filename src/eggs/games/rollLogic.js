// 玻璃滾球的規則和關卡（不碰畫面）。球自己往前滾，玩家只管左右。
// 軌道是一格一格的磚：5 欄，一列長 ROW。每一列記著哪幾格有磚、走哪一欄一定過得去（p），所以不會出現死路。
// 位置：s = 滾了多遠；x = 左右（-5～5）；y = 離地多高。用固定的小步長算，多快的螢幕結果都一樣。
export const COLS = 5
export const CELL = 2 // 一格多寬
export const ROW = 2 // 一列多長
export const R = 0.66 // 球的半徑
export const EDGE = 4.6 // 球心最多到哪裡
export const CHARGE = 20 // 吃幾顆珠子衝刺一次
export const RUSH = 3.6 // 衝刺幾秒
export const BLOCK = { w: 1.86, h: 1.5, d: 1 }
const STEP = 1 / 120
const G = 46
const FULL = 0b11111
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const colX = (c) => (c - (COLS - 1) / 2) * CELL

/** 滾了多遠 → 多快：一開始慢，慢慢接近上限 */
export const speedAt = (s) => 13 + 14 * (1 - Math.exp(-Math.max(0, s) / 1100))

export function createRoll(rng = Math.random) {
  const g = {
    rng,
    rows: [], // rows[i]：第 i 列；吃過、過去的不刪，畫面只看附近
    s: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    aim: 0,
    p: 2,
    acc: 0,
    score: 0,
    chain: 0, // 連續吃到幾顆
    charge: 0, // 0～CHARGE
    rush: 0, // 衝刺還剩幾秒
    air: false,
    falling: false,
    over: '', // 'fall' | 'crash'
    events: [],
    last: ''
  }
  for (let i = 0; i < 14; i++) put(g, FULL)
  while (g.rows.length < 70) build(g)
  return g
}

function put(g, mask, more = {}) {
  g.rows.push({ mask, p: g.p, blocks: [], gem: -1, pad: false, ...more })
  return g.rows[g.rows.length - 1]
}
const bit = (c) => (c >= 0 && c < COLS ? 1 << c : 0)
const pick = (g, list) => list[Math.floor(g.rng() * list.length)]
/** 下一個要走的欄：離現在 1～max 欄 */
function turn(g, max = 2) {
  const list = []
  for (let c = 0; c < COLS; c++) if (c !== g.p && Math.abs(c - g.p) <= max) list.push(c)
  return pick(g, list)
}

// ---------- 關卡：一段一段接起來，越後面種類越多、間隔越短 ----------
const PARTS = [
  { from: 0, make: gems },
  { from: 0, make: holes },
  { from: 0, make: gates },
  { from: 60, make: slalom },
  { from: 90, make: jump },
  { from: 150, make: sweepers },
  { from: 210, make: split },
  { from: 300, make: islands }
]
function build(g) {
  const n = g.rows.length
  const v = speedAt(n * ROW)
  const hard = clamp(n / 900, 0, 1)
  const list = PARTS.filter((q) => n >= q.from && q.make.name !== g.last)
  const part = pick(g, list)
  g.last = part.make.name
  // beat：看到到做出反應要幾列；越後面越短
  const beat = Math.ceil((v * (0.62 - 0.17 * hard)) / ROW)
  part.make(g, { hard, beat, n })
  for (let i = Math.ceil(beat * 0.6); i > 0; i--) put(g, FULL)
}
/** 一排珠子，彎來彎去 */
function gems(g, { beat }) {
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 4; i++) put(g, FULL, { gem: g.p })
    g.p = turn(g)
    for (let i = 0; i < Math.ceil(beat * 0.5); i++) put(g, FULL)
  }
  for (let i = 0; i < 3; i++) put(g, FULL, { gem: g.p })
}
/** 地上有洞 */
function holes(g, { hard, beat }) {
  const n = 3 + Math.round(hard * 3)
  for (let k = 0; k < n; k++) {
    if (k) g.p = turn(g)
    const side = g.p + (g.rng() < 0.5 ? -1 : 1)
    let mask = bit(g.p) | bit(side)
    for (let c = 0; c < COLS; c++) if (g.rng() < 0.25 - hard * 0.2) mask |= bit(c)
    const len = g.rng() < 0.4 ? 2 : 1
    for (let i = 0; i < len; i++) put(g, mask, { gem: i === 0 && k % 2 ? g.p : -1 })
    for (let i = 0; i < beat; i++) put(g, FULL)
  }
}
/** 一排玻璃，留一個口 */
function gates(g, { hard, beat }) {
  const n = 2 + Math.round(hard * 3)
  for (let k = 0; k < n; k++) {
    if (k) g.p = turn(g, 3)
    const wide = g.rng() > hard * 0.8 ? g.p + (g.p > 2 ? -1 : 1) : -1
    const row = put(g, FULL, { gem: g.p })
    for (let c = 0; c < COLS; c++) if (c !== g.p && c !== wide) row.blocks.push({ x: colX(c) })
    for (let i = 0; i < beat + 1; i++) put(g, FULL)
  }
}
/** 路變窄，左右彎 */
function slalom(g, { hard }) {
  const w = hard > 0.5 ? 1 : 2
  for (let k = 0; k < 5; k++) {
    const next = turn(g, 1)
    const lane = (p) => bit(p) | (w > 1 ? bit(p + (p > 2 ? -1 : 1)) : 0)
    const len = 3 + (w === 1 ? 1 : 0)
    for (let i = 0; i < len; i++) put(g, lane(g.p), { gem: i === 1 ? g.p : -1 })
    // 轉角兩邊都有路
    for (let i = 0; i < 2; i++) put(g, lane(g.p) | lane(next))
    g.p = next
  }
}
/** 彈跳板：飛過一大段空的 */
function jump(g, { hard }) {
  const len = 6 + Math.round(hard * 3)
  put(g, FULL, { pad: len })
  for (let i = 0; i < len - 1; i++) put(g, 0, { gem: i > 0 && i < len - 2 ? g.p : -1, high: true })
  for (let i = 0; i < 3; i++) put(g, FULL)
}
/** 會左右掃的玻璃：位置只跟「還有多遠」有關，到的時候一定停在另一邊 */
function sweepers(g, { hard, beat }) {
  const n = 2 + Math.round(hard * 2)
  for (let k = 0; k < n; k++) {
    g.p = g.p > 2 ? pick(g, [0, 1]) : pick(g, [3, 4])
    const side = g.p > 2 ? -1 : 1
    const row = put(g, FULL, { gem: g.p })
    for (const dx of [-0.95, 0.95]) row.blocks.push({ x: side * 2.2 + dx, side, sweep: 2.7 })
    for (let i = 0; i < beat + 2; i++) put(g, FULL)
  }
}
/** 兩條路，一條有東西擋著 */
function split(g, { hard, beat }) {
  const n = 2 + Math.round(hard)
  for (let k = 0; k < n; k++) {
    g.p = g.p > 2 ? 0 : 4
    const other = 4 - g.p
    const mask = bit(0) | bit(1) | bit(3) | bit(4)
    for (let i = 0; i < beat; i++) put(g, FULL)
    for (let i = 0; i < 5; i++) {
      const row = put(g, mask, { gem: i > 0 && i < 4 ? g.p : -1 })
      if (i === 2) for (const c of other ? [3, 4] : [0, 1]) row.blocks.push({ x: colX(c) })
    }
  }
}
/** 一座一座小島，用彈跳板連起來 */
function islands(g, { hard }) {
  for (let k = 0; k < 3; k++) {
    const len = 4 + Math.round(hard * 2)
    const lane = bit(g.p) | bit(g.p - 1) | bit(g.p + 1)
    for (let i = 0; i < 3; i++) put(g, lane)
    put(g, lane, { pad: len })
    const next = turn(g, 1)
    for (let i = 0; i < len - 1; i++) put(g, 0, { gem: i === Math.floor(len / 2) ? next : -1, high: true })
    g.p = next
  }
  for (let i = 0; i < 4; i++) put(g, FULL)
}

/** 會掃的玻璃現在在哪：還有 left 遠 */
export const blockX = (b, left) => (b.sweep ? b.x - b.side * b.sweep * (1 - Math.cos(Math.max(0, left) * 0.17)) : b.x)

// ---------- 滾 ----------
/** 走 dt 秒，回傳這段時間發生的事 */
export function stepRoll(g, dt) {
  g.events = []
  g.acc = Math.min(g.acc + dt, 0.1)
  while (g.acc >= STEP) {
    g.acc -= STEP
    if (!g.over) tick(g)
  }
  while (g.rows.length * ROW < g.s + 130) build(g)
  return g.events
}
const rowAt = (z) => Math.floor(z / ROW)
/** 球下面有沒有磚：前後左右都給一點寬容 */
function ground(g) {
  for (const dz of [-0.4, 0.4]) {
    const row = g.rows[rowAt(g.s + dz)]
    if (!row) return true
    for (const dx of [-0.42, 0.42]) {
      const c = Math.round((g.x + dx) / CELL + (COLS - 1) / 2)
      if (row.mask & bit(clamp(c, 0, COLS - 1))) return true
    }
  }
  return false
}
const clear = (g, i) => [0, 1, 2, 3].every((k) => g.rows[i + k].mask === FULL && !g.rows[i + k].blocks.length)
function tick(g) {
  const rush = g.rush > 0
  g.v = speedAt(g.s) * (rush ? 1.4 : 1)
  const from = rowAt(g.s)
  g.s += g.v * STEP
  const here = rowAt(g.s)
  g.vx = clamp((clamp(g.aim, -EDGE, EDGE) - g.x) * 15, -26, 26)
  g.x += g.vx * STEP

  if (here > from) {
    g.score++
    const row = g.rows[here]
    if (row.pad && !g.air && !g.falling) {
      // 剛好飛到對面：滯空時間 = 那段路 ÷ 速度
      const time = ((row.pad + 0.6) * ROW) / g.v
      g.vy = (G * time) / 2
      g.air = true
      g.events.push({ type: 'jump' })
    }
  }
  // 高度
  if (g.air || g.falling) {
    g.vy -= G * STEP
    g.y += g.vy * STEP
    if (g.air && g.y <= 0 && g.vy < 0) {
      g.air = false
      if (ground(g) || rush) (g.y = 0), (g.vy = 0), g.events.push({ type: 'land' })
      else g.falling = true
    }
    if (g.falling && g.y < -5) return end(g, 'fall')
  } else if (!rush && !ground(g)) {
    g.falling = true
    g.events.push({ type: 'slip' })
  }
  if (rush) {
    g.rush -= STEP
    // 還在半空中，或前面不是一段空曠的路：再撐一下，不要一結束就掉下去或撞上
    if (g.rush <= 0 && (g.air || !clear(g, here))) g.rush = STEP
    if (g.rush <= 0) g.events.push({ type: 'calm' })
  }
  if (g.falling) return

  for (let i = here - 1; i <= here + 1; i++) {
    const row = g.rows[i]
    if (!row) continue
    const mid = (i + 0.5) * ROW
    const dz = mid - g.s
    if (row.gem >= 0 && !row.got) {
      if (Math.abs(dz) < 1 && Math.abs(colX(row.gem) - g.x) < 1.25) {
        row.got = true
        g.chain++
        const gain = Math.min(5, 1 + Math.floor(g.chain / 4)) + (rush ? 1 : 0)
        g.score += gain
        if (!rush) g.charge++
        g.events.push({ type: 'gem', gain, x: colX(row.gem), row: i })
        if (g.charge >= CHARGE) {
          g.charge = 0
          g.rush = RUSH
          g.events.push({ type: 'rush' })
        }
      } else if (dz < -1.2) {
        row.got = true // 錯過了
        g.chain = 0
      }
    }
    for (const b of row.blocks) {
      if (b.gone) continue
      const dx = g.x - blockX(b, dz)
      if (g.y < BLOCK.h) {
        const ox = Math.max(0, Math.abs(dx) - BLOCK.w / 2)
        const oz = Math.max(0, Math.abs(dz) - BLOCK.d / 2)
        if (ox * ox + oz * oz < R * R * 0.8) {
          if (rush) {
            b.gone = true
            g.score += 5
            g.events.push({ type: 'smash', x: blockX(b, dz), row: i })
          } else if (ox > 0.28) {
            // 只是擦到邊：推開，不算撞到
            g.x += Math.sign(dx) * (R * 0.9 - ox)
          } else return end(g, 'crash')
        }
      }
      // 從旁邊擦過去：加分，一塊只算一次
      if (!b.near && dz < 0) {
        b.near = true
        if (!rush && g.y < 1 && Math.abs(dx) < BLOCK.w / 2 + R + 0.35) {
          g.score += 3
          g.events.push({ type: 'near', x: g.x })
        }
      }
    }
  }
}
function end(g, why) {
  g.over = why
  g.events.push({ type: 'over', why })
}
/** 示範：電腦自己滾。看前面要走哪一欄，中間都有路才換過去 */
export function autopilot(g) {
  const here = rowAt(g.s)
  const next = g.rows[rowAt(g.s + (g.v || 0) * 0.2) + 1]
  const now = clamp(Math.round(g.x / CELL + 2), 0, COLS - 1)
  let to = next ? next.p : 2
  for (let c = Math.min(now, to); c <= Math.max(now, to); c++)
    for (const i of [here, here + 1]) if (!g.air && !(g.rows[i].mask & bit(c))) to = g.rows[here].p
  g.aim = colX(to)
}
