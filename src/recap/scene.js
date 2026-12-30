// 學期回顧的場景：有哪幾頁、每一頁珠子站哪裡、什麼顏色。RecapView 每一格叫 frame(pos, t)，pos 是第幾頁（可以是 2.4，拖到一半）。
import { between, bloom, digits, GAMES, path, ring, shell, rnd } from './layouts'

// 每一頁的顏色：底、珠子 [0 平常, 1 考試, 2 大日子, 3 亮的, 4 暗的]、影子濃度。名字是 base.css 的 --rc-*
export const LOOK = {
  cover: { bg: 'violet', beads: ['white', 'white', 'white', 'white', 'white'], shade: 0.3 },
  days: { bg: 'mist', beads: ['bead', 'bead', 'bead', 'bead', 'bead'], shade: 0.26 },
  path: { bg: 'paper', beads: ['pale', 'red', 'green', 'bead', 'pale'], shade: 0.18 },
  subject: { bg: 'night', beads: ['dusk', 'dusk', 'dusk', 'glow', 'dusk'], shade: 0.4 },
  eggs: { bg: 'mist', beads: ['gold', 'gold', 'gold', 'gold', 'gold'], shade: 0.24 },
  games: { bg: 'violet', beads: ['white', 'white', 'white', 'sun', 'white'], shade: 0.3 },
  card: { bg: 'paper', beads: ['white', 'white', 'white', 'white', 'white'], shade: 0.3 }
}
export const TOKENS = ['violet', 'mist', 'paper', 'night', 'white', 'bead', 'pale', 'red', 'green', 'dusk', 'glow', 'gold', 'sun', 'shade']

/** 分享圖的比例（限動 1080 × 1920）和上面數字的位置 */
export const CARD = { w: 1080, h: 1920, digits: { x: 92, y: 392, w: 896, h: 560 } }

/** 每一頁珠子能用的範圍。wide：電腦，字在左邊、珠子在右邊；手機字在上面 */
export function geometry(W, H, top = 0) {
  const wide = W >= 900 && W > H
  const pad = wide ? Math.max(56, (W - 1240) / 2) : 24
  const full = { x: 0, y: 0, w: W, h: H }
  const under = Math.max(top + 232, Math.min(H * 0.35, top + 290))
  const stage = wide ? { x: W * 0.47, y: 96, w: W - W * 0.47 - pad, h: H - 192 } : { x: pad, y: under, w: W - pad * 2, h: H - under - 72 }
  // 分享圖：手機在上、按鈕在下；電腦在右邊
  const room = wide ? { x: stage.x, y: 64, w: stage.w, h: H - 128 } : { x: pad, y: top + 52, w: W - pad * 2, h: H - top - 52 - 172 }
  const ch = Math.min(room.h, (room.w * CARD.h) / CARD.w)
  const cw = (ch * CARD.w) / CARD.h
  const card = { x: room.x + (room.w - cw) / 2, y: room.y + (room.h - ch) / 2, w: cw, h: ch }
  return { W, H, wide, pad, full, stage, card }
}
const inCard = (card) => {
  const k = card.w / CARD.w
  const d = CARD.digits
  return { x: card.x + d.x * k, y: card.y + d.y * k, w: d.w * k, h: d.h * k, left: true }
}

/** data：{ n, exam, big, subject, game }；inks：{ 名字: [r, g, b]（0–1） } */
export function createScene({ ids, data, geo, glyph, inks }) {
  const { n } = data
  const still = {}
  // 不會動的排一次就好
  const layoutOf = (id, t) => {
    if (id === 'cover') return ring(n, geo.full, t)
    if (id === 'games') return GAMES[data.game](n, geo.stage, t)
    if (still[id]) return still[id]
    if (id === 'days') still[id] = digits(n, geo.stage, glyph)
    if (id === 'path') still[id] = path(n, geo.stage, data)
    if (id === 'subject') still[id] = bloom(n, geo.stage, data.subject)
    if (id === 'eggs') still[id] = shell(n, geo.stage)
    if (id === 'card') still[id] = digits(n, inCard(geo.card), glyph)
    return still[id]
  }
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
  const buf = []
  const at = (pos) => {
    const p = Math.max(0, Math.min(ids.length - 1, pos))
    const i = Math.min(ids.length - 2, Math.floor(p))
    return [i, p - i]
  }
  return {
    layoutOf,
    /** 底色（0–1） */
    bg(pos) {
      const [i, f] = at(pos)
      return mix(inks[LOOK[ids[i]].bg], inks[LOOK[ids[i + 1]].bg], Math.min(1, Math.max(0, f * 1.6 - 0.3)))
    },
    /** 這一格的珠子。intro：0 → 1，剛打開時從四面八方飛進來；calm：減少動態效果，不飄 */
    frame(pos, t, { intro = 1, calm = false } = {}) {
      const [i, f] = at(pos)
      const A = LOOK[ids[i]].beads
      const B = LOOK[ids[i + 1]].beads
      const list = between(layoutOf(ids[i], t), layoutOf(ids[i + 1], t), f, buf)
      list.forEach((b, k) => {
        b.rgb = mix(inks[A[b.from]], inks[B[b.to]], b.u)
        if (!calm) {
          b.x += Math.sin(t * 0.9 + k * 1.7) * b.r * 0.07
          b.y += Math.cos(t * 0.75 + k * 2.3) * b.r * 0.07
        }
        if (intro < 1) {
          const u = Math.max(0, Math.min(1, intro * 1.5 - rnd(k, 6) * 0.5))
          const e = 1 - (1 - u) ** 4
          const cx = geo.W / 2
          const cy = geo.H / 2
          b.x = cx + (b.x - cx) * (2.6 - 1.6 * e)
          b.y = cy + (b.y - cy) * (2.6 - 1.6 * e)
        }
      })
      return list
    },
    shadow(pos) {
      const [i, f] = at(pos)
      const s = LOOK[ids[i]].shade + (LOOK[ids[i + 1]].shade - LOOK[ids[i]].shade) * f
      return [...inks.shade, s]
    }
  }
}
