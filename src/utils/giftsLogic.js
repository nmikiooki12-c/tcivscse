// GIFTS.EXE 的規則（不碰畫面，GiftsGame.vue 用）：方塊、每天的順序、對齊格子、消行、計分。
export const N = 8
export const SHAPES = [
  [[0, 0]],
  [[0, 0], [1, 0]],
  [[0, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [1, 1]],
  [[1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [0, 3]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]]
]
/** 送出以後，再放幾個禮物內接著送，倍數就不會斷 */
export const KEEP = 3
export const CLEAR_BONUS = 50

/** 每天的順序：種子是日期，同一天大家拿到的禮物都一樣（SHAPES 的順序和這個算式不要改，會變成不同題） */
export function dealFrom(seed) {
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const tray = [0, 1, 2].map(() => ({ s: SHAPES[Math.floor(rnd() * SHAPES.length)], c: Math.floor(rnd() * 6) }))
  return { tray, seed }
}

export const sizeOf = (s) => ({ w: Math.max(...s.map((p) => p[0])) + 1, h: Math.max(...s.map((p) => p[1])) + 1 })
export const at = (a, [x, y]) => a + y * N + x
export const fit = (g, s, a) => {
  const { w, h } = sizeOf(s)
  return (a % N) + w <= N && Math.floor(a / N) + h <= N && s.every((p) => g[at(a, p)] < 0)
}
export const canFit = (g, p) => !!p && g.some((_, a) => fit(g, p.s, a))

function nearest(g, s, x, y, max) {
  const { w, h } = sizeOf(s)
  let best = null
  for (let ay = 0; ay <= N - h; ay++) {
    for (let ax = 0; ax <= N - w; ax++) {
      const d = Math.hypot(ax - x, ay - y)
      if (d <= max && (!best || d < best.d) && fit(g, s, ay * N + ax)) best = { a: ay * N + ax, d }
    }
  }
  return best
}

/**
 * 拖曳：禮物左上角現在在 (x, y) 格（有小數），要落在哪一格。
 * 差不到一格就吸到最近、放得下的位置；prev 是上一次的位置，差不多近就不換，才不會在兩格中間抖。
 * 回傳 { a, ok }；離格子太遠是 null。
 */
export function snap(g, s, x, y, prev = null) {
  const { w, h } = sizeOf(s)
  if (x < -1.2 || y < -1.2 || x > N - w + 1.2 || y > N - h + 1.2) return null
  // 超出邊邊一點點當作貼著邊
  x = Math.max(0, Math.min(N - w, x))
  y = Math.max(0, Math.min(N - h, y))
  const best = nearest(g, s, x, y, 0.95)
  if (best) {
    if (prev?.ok && prev.a !== best.a && fit(g, s, prev.a) && Math.hypot((prev.a % N) - x, Math.floor(prev.a / N) - y) < best.d + 0.14) return prev
    return { a: best.a, ok: true }
  }
  const clamp = (v, m) => Math.max(0, Math.min(m, Math.round(v)))
  return { a: clamp(y, N - h) * N + clamp(x, N - w), ok: false }
}

/** 點格子：點的那格當作禮物的中心；放不下就找旁邊一格內放得下的 */
export function aim(g, s, i) {
  const { w, h } = sizeOf(s)
  const x = Math.max(0, Math.min(N - w, (i % N) - Math.floor((w - 1) / 2)))
  const y = Math.max(0, Math.min(N - h, Math.floor(i / N) - Math.floor((h - 1) / 2)))
  const best = nearest(g, s, x, y, 1)
  return best ? { a: best.a, ok: true } : { a: y * N + x, ok: false }
}

/** 排滿的行和列：q 是要消掉的格子，n 是幾排 */
export function fullLines(has) {
  const eight = [...Array(N).keys()]
  const q = new Set()
  let n = 0
  for (const r of eight) if (eight.every((c) => has(r * N + c))) n++, eight.forEach((c) => q.add(r * N + c))
  for (const c of eight) if (eight.every((r) => has(r * N + c))) n++, eight.forEach((r) => q.add(r * N + c))
  return { q, n }
}

/** 放下一個禮物。st = { grid, combo, left }，回傳新的盤面和這一步得幾分 */
export function drop({ grid, combo, left }, p, a) {
  const g = grid.slice()
  p.s.forEach((c) => (g[at(a, c)] = p.c))
  const { q, n } = fullLines((i) => g[i] >= 0)
  const next = g.map((v, i) => (q.has(i) ? -1 : v))
  if (n) {
    combo++
    left = KEEP
  } else if (combo && --left <= 0) combo = left = 0
  const empty = n > 0 && next.every((v) => v < 0)
  // 一次 2 份 ×2、3 份 ×3；連著送再乘上連包的倍數
  const gain = p.s.length + 10 * n * n * Math.max(1, combo) + (empty ? CLEAR_BONUS : 0)
  return { before: g, grid: next, gone: q, lines: n, combo, left, gain, empty }
}
