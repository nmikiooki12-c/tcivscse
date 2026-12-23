// 倒咖啡的規則（不碰畫面）。按住倒、放開停，咖啡離那條線越近分數越高。
// 杯子有四種形狀：窄的地方漲得快、寬的地方漲得慢，所以每一杯的手感都不一樣。
// 水從壺嘴到杯子有一點延遲（LAG），放開以後還會再漲一點點：要抓提前量。
import { random } from './towerLogic'

export const LAG = 0.12 // 秒
export const LIVES = 3
/** 杯子：h 是裡面多高，r(k) 是高度 k（0–1）那裡的內半徑 */
export const CUPS = [
  { id: 'glass', h: 3.6, r: (k) => 1.12 + 0.16 * k },
  { id: 'cone', h: 3.4, r: (k) => 0.62 + 1.0 * k },
  { id: 'tulip', h: 3.7, r: (k) => 0.95 + 0.62 * Math.sin(Math.PI * Math.min(1, k * 0.92 + 0.04)) },
  { id: 'bowl', h: 2.7, r: (k) => 0.7 + 1.05 * Math.sqrt(k) }
]
const GRADES = [
  { id: 'perfect', within: 0.03, points: 3 },
  { id: 'good', within: 0.075, points: 2 },
  { id: 'ok', within: 0.14, points: 1 }
]

export function createCoffee(seed = String(Math.random())) {
  const g = { rng: random(`coffee|${seed}`), n: 0, score: 0, lives: LIVES, combo: 0, bestCombo: 0, perfects: 0, cup: null, over: false }
  nextCup(g)
  return g
}
export function nextCup(g) {
  // 第一杯是直的玻璃杯，之後隨機，不連續兩杯一樣
  let type = CUPS[0]
  if (g.n) {
    const others = CUPS.filter((c) => c !== g.cup.type)
    type = others[Math.floor(g.rng() * others.length)]
  }
  g.n++
  // 線的位置：越後面範圍越大
  const spread = Math.min(1, g.n / 10)
  const line = 0.62 + (g.rng() - 0.5) * (0.2 + 0.36 * spread)
  g.cup = { type, line, level: 0, flow: 3.4 * Math.min(2.3, 1 + (g.n - 1) * 0.055), held: 0, tail: 0, touched: false, done: null }
  return g.cup
}

/** 走 dt 秒。holding = 有沒有按著。回傳這一杯的結果（還沒倒完是 null） */
export function pour(g, dt, holding) {
  const c = g.cup
  if (c.done || g.over) return null
  // 水的延遲：按下去 LAG 秒後才開始漲，放開後再漲 LAG 秒
  if (holding) {
    c.touched = true
    c.held = Math.min(LAG, c.held + dt)
    c.tail = 0
  } else if (c.touched) c.tail += dt
  const flowing = holding ? c.held >= LAG : c.touched && c.held >= LAG && c.tail < LAG
  c.flowing = flowing
  if (flowing) {
    let left = c.flow * dt
    // 分幾小段算，經過窄變寬的地方才準
    const step = left / 4
    for (let i = 0; i < 4; i++) c.level += step / (Math.PI * c.type.r(Math.min(1, c.level)) ** 2) / c.type.h
  }
  if (c.level >= 1) return finish(g, 'spill')
  if (!holding && c.touched && c.tail >= LAG) {
    // 只是碰一下（幾乎沒倒出來）不算，可以再按
    if (c.level < 0.05) {
      c.touched = false
      c.held = c.tail = 0
      return null
    }
    return finish(g)
  }
  return null
}

function finish(g, forced) {
  const c = g.cup
  const off = c.level - c.line
  const grade = forced ? null : GRADES.find((x) => Math.abs(off) <= x.within)
  let gain = 0
  if (grade) {
    g.combo = grade.id === 'perfect' ? g.combo + 1 : 0
    if (g.combo) g.perfects++
    g.bestCombo = Math.max(g.bestCombo, g.combo)
    gain = grade.points + Math.min(5, Math.max(0, g.combo - 1)) // 連續剛剛好，每杯再多 1 分（最多 +5）
    g.score += gain
  } else {
    g.combo = 0
    g.lives--
    if (g.lives <= 0) g.over = true
  }
  c.done = { id: grade?.id ?? (forced || (off > 0 ? 'over' : 'under')), gain, off, combo: g.combo }
  return c.done
}
