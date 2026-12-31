// 競賽成績最上面的玻璃獎座：哪些成績有一座、底座上寫什麼。純函式，測試在 tests/trophies.test.js。
// 只有全國性比賽的前三名有：工科技藝競賽，和全國技能競賽的全國賽。兩人一組的職類，同一屆同一個名次算一座。
import { SKILL_CATEGORIES, TEAM_CATEGORIES } from '../constants/competitions.js'

const isTop = (r) => typeof r === 'number' && r >= 1 && r <= 3
const catName = (id) => SKILL_CATEGORIES.find((c) => c.id === id)?.name ?? id

/** 成績 → 獎座，新的在前；同一年名次好的在前 */
export function trophiesOf({ craftResults = [], skillResults = [] } = {}) {
  const out = []
  for (const y of craftResults)
    for (const e of y.entries)
      if (isTop(e.rank))
        out.push({ rank: e.rank, names: [e.name], year: y.year, cat: e.category, event: '工科技藝競賽', teacher: e.teacher || '' })
  for (const g of skillResults) {
    if (g.stage !== 'national') continue
    const mine = []
    for (const e of g.entries) {
      if (!isTop(e.rank)) continue
      const mate = TEAM_CATEGORIES.includes(e.category) && mine.find((t) => t.key === e.category && t.rank === e.rank)
      if (mate) {
        mate.names.push(e.name)
        mate.teacher ||= e.teacher || ''
      } else mine.push({ key: e.category, rank: e.rank, names: [e.name], year: g.year, cat: catName(e.category), event: `全國技能競賽第 ${g.edition} 屆`, teacher: e.teacher || '' })
    }
    out.push(...mine)
  }
  return out
    .map(({ key, ...t }) => ({ ...t, id: `${t.year}-${t.event}-${t.cat}-${t.rank}-${t.names[0]}`, name: t.names.join('、') }))
    .sort((a, b) => b.year - a.year || a.rank - b.rank)
}

// ---------- 底座正面的字 ----------
// 底座正面當成 1960 × 500 的一塊，圖（TrophyArt.vue）和 3D（trophy3d.js）用同一份排法，換成 3D 時字不會跳
export const PLINTH = { w: 1960, h: 500 }
const DIGIT = { 1: 0.452, 2: 0.594, 3: 0.608 } // Space Grotesk 粗體的字寬
const wide = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 0x250 ? 0.58 : 1), 0)
export function plinthText(t) {
  const x = 120 + DIGIT[t.rank] * 370 + 74
  const fit = (s, size) => Math.min(size, (PLINTH.w - 90 - x) / wide(s))
  const sub = `${t.year} 學年度 ${t.cat}`
  return [
    { text: String(t.rank), x: 120, y: 377, size: 370, bold: true },
    { text: t.name, x, y: 232, size: fit(t.name, 185), bold: true },
    { text: sub, x: x + 4, y: 371, size: fit(sub, 93), bold: false }
  ]
}

// ---------- 圖的鏡頭 ----------
// 獎座在整個鏡頭畫面（480 × 620）裡佔 CROP 這一塊；3D 用同一個鏡頭，圖才接得上
export const VIEW = { w: 480, h: 620 }
export const CROP = { x: 92, y: 62, w: 296, h: 470 }
/** 圖裡獎座轉了多少（弧度） */
export const TILT = (-20 * Math.PI) / 180
/** 底座正面（1960 × 500）→ 圖上的位置：左上、右上、左下三個角 */
const TL = [107.11, 426.77]
const TR = [348.63, 443.42]
const BL = [107.71, 489.46]
export const FACE = [(TR[0] - TL[0]) / PLINTH.w, (TR[1] - TL[1]) / PLINTH.w, (BL[0] - TL[0]) / PLINTH.h, (BL[1] - TL[1]) / PLINTH.h, TL[0] - CROP.x, TL[1] - CROP.y]
  .map((v) => +v.toFixed(5))
  .join(' ')

// ---------- 舞台：名字和獎座放哪裡（px） ----------
export const WIDE = 700
const cut = (name) => name.split('、')
/**
 * 獎座站在名字旁邊，只壓到一點筆畫，名字還是讀得出來：
 * 電腦的名字橫著撐滿，獎座站在最後兩個字中間；手機的名字直排在左邊，獎座在右邊。
 * 兩人一組：兩行錯開，獎座站在中間。
 */
export function stageLayout(w, h, name, edge = 0) {
  const names = cut(name)
  const n = Math.max(...names.map((s) => [...s].length))
  const wide = w >= WIDE
  const tall = wide ? h * 0.9 : Math.min(h * 0.86, (w - edge) * 1.16)
  const box = { w: (tall * CROP.w) / CROP.h, h: tall }
  const room = w - edge * 2
  const words = []
  const base = 0.88 // 字的基線在格子的這個高度
  let mid
  if (names.length > 1) {
    const size = wide ? Math.min(h * 0.36, room / (n + 1.6)) : Math.min(h * 0.24, room / (n + 0.3))
    names.slice(0, 2).forEach((s, i) => words.push({ text: s, x: i ? w - edge - size * [...s].length : edge, y: h * 0.03 + size * (i * 1.06 + base), size }))
    mid = w / 2
  } else if (wide) {
    const size = Math.min((room * 1.012) / Math.max(n, 3), h * 0.7)
    words.push({ text: name, x: edge - size * 0.045, y: h * 0.02 + size * base, size }) // 筆畫的左邊跟標題對齊
    mid = edge + size * Math.max(2, n - 1)
  } else {
    const size = Math.min(room * 0.48, (h * 0.96) / n)
    ;[...name].forEach((s, i) => words.push({ text: s, x: edge, y: h * 0.02 + size * (i + base), size }))
    mid = w - edge - box.w / 2 + 6
  }
  box.x = mid - box.w / 2
  box.y = h - box.h - (wide ? 0 : h * 0.02)
  return { box, words }
}
