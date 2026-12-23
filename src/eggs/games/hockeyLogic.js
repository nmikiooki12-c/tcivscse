// 桌上曲棍球的規則和物理（不碰畫面）。桌面 x：-5～5、z：-8～8；玩家在 z 正的那邊，機器人在負的那邊。
// 球和球拍都是圓的，用固定的小步長算（一秒 240 步），多快的螢幕結果都一樣，球也不會穿過球拍。
export const TW = 5
export const TL = 8
export const GOAL = 2.25 // 球門半寬
export const PUCK = 0.52
export const MALLET = 0.82
export const WIN = 3 // 先進幾球贏
const STEP = 1 / 240
const MAX_V = 27
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** 機器人：第幾關 → 移動速度、出手力道、看得多準 */
export function robotOf(level) {
  const k = 1 - Math.exp(-(level - 1) / 6) // 0 → 1，越後面越接近極限
  return { speed: 3.6 + 9.4 * k, strike: 9 + 14 * k, miss: 1.5 * (1 - k) + 0.15, react: 0.34 * (1 - k) + 0.06 }
}

export function createHockey(level = 1) {
  return {
    level,
    robot: robotOf(level),
    you: 0,
    bot: 0,
    puck: { x: 0, z: 1.6, vx: 0, vz: 0, y: 0 },
    me: { x: 0, z: 5.6, vx: 0, vz: 0 },
    ai: { x: 0, z: -6.2, vx: 0, vz: 0, tx: 0, tz: -6.2, think: 0, wobble: 0, stuck: 0 },
    aim: { x: 0, z: 5.6 }, // 玩家想把球拍放哪裡
    acc: 0,
    time: 0,
    wait: 0.7, // 開球前停一下
    over: null, // 'win' | 'lose'
    events: []
  }
}

function kickoff(g, toYou) {
  Object.assign(g.puck, { x: 0, z: toYou ? 1.6 : -1.6, vx: 0, vz: 0 })
  g.wait = 0.8
  g.ai.stuck = 0
}

/** 走 dt 秒；回傳這段時間發生的事 [{ type: 'hit' | 'wall' | 'goal', ... }] */
export function stepHockey(g, dt) {
  g.events = []
  g.acc = Math.min(g.acc + dt, 0.1)
  while (g.acc >= STEP) {
    g.acc -= STEP
    if (!g.over) tick(g)
  }
  return g.events
}

function chase(m, tx, tz, speed, z0, z1) {
  tx = clamp(tx, -TW + MALLET, TW - MALLET)
  tz = clamp(tz, z0, z1)
  let dx = tx - m.x
  let dz = tz - m.z
  const d = Math.hypot(dx, dz)
  const max = speed * STEP
  if (d > max) (dx *= max / d), (dz *= max / d)
  m.vx = dx / STEP
  m.vz = dz / STEP
  m.x += dx
  m.z += dz
}

function tick(g) {
  g.time += STEP
  const p = g.puck
  chase(g.me, g.aim.x, g.aim.z, 46, MALLET, TL - MALLET)
  if (g.wait > 0) {
    g.wait -= STEP
    chase(g.ai, 0, -6.2, 6, -TL + MALLET, -MALLET)
    // 還沒開球：球停著，但碰得到
    if (g.wait > 0.35) return
  } else think(g)

  p.x += p.vx * STEP
  p.z += p.vz * STEP
  const f = 1 - 0.16 * STEP
  p.vx *= f
  p.vz *= f

  for (const m of [g.me, g.ai]) hit(g, m)
  walls(g)
  const v = Math.hypot(p.vx, p.vz)
  if (v > MAX_V) (p.vx *= MAX_V / v), (p.vz *= MAX_V / v)

  if (Math.abs(p.z) > TL + PUCK + 0.25) {
    const mine = p.z < 0
    mine ? g.you++ : g.bot++
    g.events.push({ type: 'goal', mine, x: p.x, z: p.z })
    if (g.you >= WIN || g.bot >= WIN) g.over = g.you >= WIN ? 'win' : 'lose'
    else kickoff(g, !mine) // 被進球的人先發
  }
}

function hit(g, m) {
  const p = g.puck
  const dx = p.x - m.x
  const dz = p.z - m.z
  const min = PUCK + MALLET
  const d = Math.hypot(dx, dz)
  if (d >= min) return
  const nx = d > 1e-4 ? dx / d : 0
  const nz = d > 1e-4 ? dz / d : m === g.me ? -1 : 1
  p.x = m.x + nx * min
  p.z = m.z + nz * min
  const rel = (p.vx - m.vx) * nx + (p.vz - m.vz) * nz
  if (rel < 0) {
    p.vx -= 1.78 * rel * nx
    p.vz -= 1.78 * rel * nz
    if (rel < -1.5) g.events.push({ type: 'hit', mine: m === g.me, power: clamp(-rel / 24, 0.1, 1), x: p.x - nx * PUCK, z: p.z - nz * PUCK })
  }
  // 被夾在牆邊：球拍讓開，不把球壓進牆裡
  const lx = clamp(p.x, -TW + PUCK, TW - PUCK)
  const inGoal = Math.abs(p.x) < GOAL
  const lz = inGoal ? p.z : clamp(p.z, -TL + PUCK, TL - PUCK)
  if (lx !== p.x || lz !== p.z) {
    p.x = lx
    p.z = lz
    const ex = m.x - p.x
    const ez = m.z - p.z
    const e = Math.hypot(ex, ez) || 1
    if (e < min) (m.x = p.x + (ex / e) * min), (m.z = p.z + (ez / e) * min)
  }
}

function walls(g) {
  const p = g.puck
  const bounce = (axis, at, sign) => {
    p[axis] = at
    const v = axis === 'x' ? 'vx' : 'vz'
    if (p[v] * sign > 0) {
      if (Math.abs(p[v]) > 2) g.events.push({ type: 'wall', power: clamp(Math.abs(p[v]) / 24, 0, 1), x: p.x, z: p.z })
      p[v] *= -0.9
    }
  }
  if (Math.abs(p.x) > TW - PUCK && Math.abs(p.z) <= TL) bounce('x', Math.sign(p.x) * (TW - PUCK), Math.sign(p.x))
  if (Math.abs(p.z) > TL - PUCK) {
    const s = Math.sign(p.z)
    if (Math.abs(p.x) > GOAL) {
      if (Math.abs(p.z) < TL + 0.1) bounce('z', s * (TL - PUCK), s)
    } else if (Math.abs(p.x) > GOAL - PUCK) {
      // 門柱：一個點，球會從圓角彈開
      const px = Math.sign(p.x) * GOAL
      const dx = p.x - px
      const dz = p.z - s * TL
      const d = Math.hypot(dx, dz) || 1e-4
      if (d < PUCK) {
        const nx = dx / d
        const nz = dz / d
        p.x = px + nx * PUCK
        p.z = s * TL + nz * PUCK
        const vn = p.vx * nx + p.vz * nz
        if (vn < 0) (p.vx -= 1.9 * vn * nx), (p.vz -= 1.9 * vn * nz)
      }
    }
  }
}

/** 機器人在想什麼：球在自己半場就繞到後面打出去，不然回門口守著 */
function think(g) {
  const { ai, puck: p, robot: r } = g
  ai.think -= STEP
  ai.wobble += STEP
  if (ai.think <= 0) {
    ai.think = r.react
    ai.seen = { x: p.x, z: p.z, vx: p.vx, vz: p.vz } // 看到的是 react 秒前的球
    ai.err = Math.sin(ai.wobble * 2.3) * r.miss
  }
  const s = ai.seen
  const slow = Math.hypot(s.vx, s.vz) < 11
  let speed = r.speed
  // 球在機器人後面（比較靠近他的球門）：先繞回去，不要把球撞進自己門
  if (p.z < ai.z - 0.2 && p.z < 0) {
    ai.tz = -TL + MALLET
    ai.tx = Math.abs(p.x - ai.x) < PUCK + MALLET ? p.x + (ai.x >= p.x ? 1.7 : -1.7) : ai.x
    speed *= 1.25
  } else if (s.z < -0.1 && (slow || s.vz < 0) && s.z > -TL + 1) {
    // 瞄準玩家的門（帶一點誤差），從球的後面打過去
    const gx = clamp(-g.me.x * 0.35 + ai.err, -GOAL, GOAL)
    const ax = gx - p.x
    const az = TL - p.z
    const al = Math.hypot(ax, az)
    const back = PUCK + MALLET + 0.25
    const bx = p.x - (ax / al) * back
    const bz = p.z - (az / al) * back
    const ready = Math.hypot(ai.x - bx, ai.z - bz) < 0.75
    if (ready || ai.swing > 0) {
      ai.swing = (ai.swing > 0 ? ai.swing : 0.16) - STEP
      ai.tx = p.x + (ax / al) * 0.6
      ai.tz = p.z + (az / al) * 0.6
      speed = r.strike
    } else {
      ai.tx = bx + ai.err * 0.3
      ai.tz = bz
    }
  } else {
    ai.swing = 0
    // 守門：站在球和球門中間
    const t = s.vz < -1 ? (ai.z - s.z) / s.vz : 0
    let x = s.x + s.vx * clamp(t, 0, 0.6)
    const L = TW - PUCK
    if (Math.abs(x) > L) x = Math.sign(x) * (2 * L - Math.abs(x)) // 會彈牆
    ai.tx = clamp(x * 0.72 + ai.err * 0.6, -GOAL - 0.3, GOAL + 0.3)
    ai.tz = -6.3
  }
  // 球卡在機器人那邊太久：直接過去把它打出來
  ai.stuck = p.z < 0 && Math.hypot(p.vx, p.vz) < 1.2 ? ai.stuck + STEP : 0
  if (ai.stuck > 2.2) {
    p.vz += 6
    p.vx += (Math.random() - 0.5) * 6
    ai.stuck = 0
  }
  chase(ai, ai.tx, ai.tz, speed, -TL + MALLET, -MALLET - 0.05)
}
