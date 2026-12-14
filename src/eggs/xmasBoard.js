// 「點亮聖誕樹」的盤面邏輯（不碰畫面，方便單獨測）。畫面和動畫在 src/components/eggs/XmasMatch.vue。
//
// 規則：
// - 8×8 的盤面，6 種聖誕飾品。相鄰兩格交換，橫的或直的連成 3 個以上一樣的就消掉，上面的掉下來補滿。
// - 一次連成 4 個：留下一顆「雪花」（同一種飾品，反白顯示）。雪花被消掉時，整排和整列一起消掉。
// - 一次連成 5 個以上：留下一顆「星星」。星星跟任何一格交換，就把盤面上那一種飾品全部消掉；兩顆星星交換＝全部消掉。
// - 消掉一格 10 分，連鎖（掉下來又連成）每多一層，這一層的分數就多乘一倍。
// - 盤面上沒有任何一步可以走的時候，自動洗牌。
//
// 盤面是 grid[y][x]，每格是 { id, t, sp } 或 null：t 是飾品種類 0–5（星星是 -1），sp 是 null／'flake'／'star'。

export const SIZE = 8
export const TYPES = 6
export const POINT = 10

let nextId = 1
const piece = (t, sp = null) => ({ id: nextId++, t, sp })

export function makeRng(seed = Date.now()) {
  // mulberry32：可以給種子，模擬和測試時結果固定
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE
const typeAt = (g, x, y) => (inside(x, y) && g[y][x] ? g[y][x].t : -2)

/** 新的盤面：一開始不會有已經連成的，而且一定有步可以走 */
export function createBoard(rng = Math.random) {
  for (;;) {
    const g = Array.from({ length: SIZE }, () => Array(SIZE).fill(null))
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        let t
        do t = Math.floor(rng() * TYPES)
        while ((typeAt(g, x - 1, y) === t && typeAt(g, x - 2, y) === t) || (typeAt(g, x, y - 1) === t && typeAt(g, x, y - 2) === t))
        g[y][x] = piece(t)
      }
    if (findMove(g)) return g
  }
}

/** 找出所有連成 3 個以上的：[{ cells: [[x, y], …], len }] */
export function findRuns(g) {
  const runs = []
  for (const horiz of [true, false]) {
    for (let a = 0; a < SIZE; a++) {
      let start = 0
      for (let b = 1; b <= SIZE; b++) {
        const [x0, y0] = horiz ? [start, a] : [a, start]
        const [x1, y1] = horiz ? [b, a] : [a, b]
        const t0 = typeAt(g, x0, y0)
        if (b < SIZE && t0 >= 0 && typeAt(g, x1, y1) === t0) continue
        const len = b - start
        if (t0 >= 0 && len >= 3) {
          const cells = []
          for (let i = start; i < b; i++) cells.push(horiz ? [i, a] : [a, i])
          runs.push({ cells, len, t: t0 })
        }
        start = b
      }
    }
  }
  return runs
}

function swap(g, a, b) {
  const p = g[a[1]][a[0]]
  g[a[1]][a[0]] = g[b[1]][b[0]]
  g[b[1]][b[0]] = p
}

/** 找一步可以走的（給提示和判斷要不要洗牌）；沒有就回傳 null */
export function findMove(g) {
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      for (const [dx, dy] of [
        [1, 0],
        [0, 1]
      ]) {
        const a = [x, y]
        const b = [x + dx, y + dy]
        if (!inside(b[0], b[1])) continue
        if (g[y][x]?.sp === 'star' || g[b[1]][b[0]]?.sp === 'star') return [a, b]
        swap(g, a, b)
        const ok = findRuns(g).length > 0
        swap(g, a, b)
        if (ok) return [a, b]
      }
  return null
}

export const isAdjacent = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1

/** 交換（不檢查）。回傳交換後會不會有東西消掉 */
export function trySwap(g, a, b) {
  swap(g, a, b)
  const star = g[a[1]][a[0]]?.sp === 'star' || g[b[1]][b[0]]?.sp === 'star'
  if (star || findRuns(g).length) return true
  swap(g, a, b) // 換回來
  return false
}
export { swap as swapCells }

// 把要消掉的格子擴大：裡面有雪花就加上整排整列，有星星就加上盤面上最多的那一種（可以一路連鎖）
function expand(g, set, keep) {
  const queue = [...set]
  const add = (x, y) => {
    const k = y * SIZE + x
    if (keep.has(k) || set.has(k) || !g[y][x]) return
    set.add(k)
    queue.push(k)
  }
  while (queue.length) {
    const k = queue.shift()
    const x = k % SIZE
    const y = Math.floor(k / SIZE)
    const p = g[y][x]
    if (!p) continue
    if (p.sp === 'flake') {
      for (let i = 0; i < SIZE; i++) {
        add(i, y)
        add(x, i)
      }
    } else if (p.sp === 'star') {
      const t = commonType(g, set)
      for (let yy = 0; yy < SIZE; yy++) for (let xx = 0; xx < SIZE; xx++) if (g[yy][xx]?.t === t) add(xx, yy)
    }
  }
}

function commonType(g, skip = new Set()) {
  const count = Array(TYPES).fill(0)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const t = g[y][x]?.t
      if (t >= 0 && !skip.has(y * SIZE + x)) count[t]++
    }
  return count.indexOf(Math.max(...count))
}

/**
 * 消一層：runs 是 findRuns 的結果，origin 是玩家剛換過去的格子（特殊飾品優先留在那裡）。
 * 會直接改盤面（消掉的變 null，新的特殊飾品放上去）。
 * 回傳 { cleared: [{ x, y, p }], created: [{ x, y, p }], points }
 */
export function clearRuns(g, runs, origins = [], combo = 1) {
  const set = new Set()
  const keep = new Set()
  const created = []
  for (const r of runs) for (const [x, y] of r.cells) set.add(y * SIZE + x)
  // 4 個留雪花、5 個以上留星星（交叉的兩條各算各的）
  for (const r of runs) {
    if (r.len < 4) continue
    const at = r.cells.find(([x, y]) => origins.some((o) => o[0] === x && o[1] === y)) ?? r.cells[Math.floor((r.len - 1) / 2)]
    const k = at[1] * SIZE + at[0]
    if (keep.has(k)) continue
    keep.add(k)
    created.push({ x: at[0], y: at[1], p: r.len >= 5 ? piece(-1, 'star') : piece(r.t, 'flake') })
  }
  // 原本就是雪花／星星的格子被消到，要先觸發它（擴大範圍），再換成新的特殊飾品
  for (const k of keep) {
    const p = g[Math.floor(k / SIZE)][k % SIZE]
    if (!p?.sp) set.delete(k)
  }
  expand(g, set, keep)
  for (const k of keep) set.delete(k)
  return finish(g, set, keep, created, combo)
}

/** 星星跟 other 交換之後：消掉 other 那一種全部（兩顆都是星星就全部） */
export function blastStar(g, starAt, otherAt, combo = 1) {
  const other = g[otherAt[1]][otherAt[0]]
  const set = new Set([starAt[1] * SIZE + starAt[0]])
  if (other?.sp === 'star') {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) set.add(y * SIZE + x)
  } else {
    const t = other.t
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (g[y][x]?.t === t) set.add(y * SIZE + x)
  }
  // 星星自己已經算進去了，擴大時不要再觸發一次
  g[starAt[1]][starAt[0]] = { ...g[starAt[1]][starAt[0]], sp: 'spent' }
  expand(g, set, new Set())
  return finish(g, set, new Set(), [], combo)
}

function finish(g, set, keep, created, combo) {
  const cleared = []
  for (const k of set) {
    const x = k % SIZE
    const y = Math.floor(k / SIZE)
    if (g[y][x]) cleared.push({ x, y, p: g[y][x] })
    g[y][x] = null
  }
  for (const k of keep) {
    const x = k % SIZE
    const y = Math.floor(k / SIZE)
    if (g[y][x] && !set.has(k)) cleared.push({ x, y, p: g[y][x], replaced: true })
  }
  for (const c of created) g[c.y][c.x] = c.p
  // 被換成特殊飾品的那一格也算消掉一格
  return { cleared, created, points: cleared.length * POINT * combo }
}

/**
 * 往下掉、上面補新的。回傳每一顆要從哪裡掉到哪裡：[{ p, x, from, to }]（from 可以是負的＝從盤面上方掉進來）
 */
export function settle(g, rng = Math.random) {
  const falls = []
  for (let x = 0; x < SIZE; x++) {
    let write = SIZE - 1
    for (let y = SIZE - 1; y >= 0; y--) {
      const p = g[y][x]
      if (!p) continue
      if (y !== write) {
        g[write][x] = p
        g[y][x] = null
        falls.push({ p, x, from: y, to: write })
      }
      write--
    }
    const missing = write + 1
    for (let y = write; y >= 0; y--) {
      const p = piece(Math.floor(rng() * TYPES))
      g[y][x] = p
      falls.push({ p, x, from: y - missing, to: y })
    }
  }
  return falls
}

/** 洗牌：特殊飾品留著，打散到沒有已經連成的、而且有步可以走 */
export function shuffle(g, rng = Math.random) {
  const all = g.flat()
  for (let tries = 0; tries < 200; tries++) {
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[all[i], all[j]] = [all[j], all[i]]
    }
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) g[y][x] = all[y * SIZE + x]
    if (!findRuns(g).length && findMove(g)) return true
  }
  // 真的洗不出來就整盤重來（幾乎不會發生）
  const fresh = createBoard(rng)
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) g[y][x] = fresh[y][x]
  return true
}
