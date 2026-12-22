// 水溝釣魚的規則（src/play/fish.js）和像素圖（src/play/fishArt.js）
import { describe, expect, it } from 'vitest'
import { BOOK, DAYS, MISSING, ODDS, QUICK, SLOTS, SPOTS, bites, cast as castIn, cleanFish, dayAt, entryOf, found, hourAt, isNight, isOpen, look, newFish, pity, pull as pullIn, reel, spotOf, waitMs } from '../src/play/fish.js'
import { ART, INKS, pathsOf } from '../src/play/farmArt.js'
import { FISH_ART } from '../src/play/fishArt.js'

const T0 = Date.parse('2026-12-22T10:00:00+08:00')
const DAY = DAYS[0] // 水很清，測試不受今天是哪一天影響
const cast = (f, id, now, rnd, day = DAY) => castIn(f, id, now, rnd, day)
const pull = (f, slot, now, rnd, day = DAY) => pullIn(f, slot, now, rnd, day)
const NORMAL = () => 0.99 // 不會是怪東西
const ODD = () => 0 // 一定是怪東西

function seeded(n) {
  return () => {
    n = (n * 1664525 + 1013904223) % 4294967296
    return n / 4294967296
  }
}
/** 全部解鎖的 */
const pro = (over = {}) => Object.assign(newFish(), { total: 50 }, over)
/** 丟下去、等到上鉤、晚 late 毫秒拉 */
function go(f, id, rnd, { late = 100, now = T0, day } = {}) {
  expect(cast(f, id, now, NORMAL, day)).toBe(true)
  const { slot } = spotOf(id)
  return pull(f, slot, now + f.lines[slot].ms + late, rnd, day)
}

describe('水溝釣魚', () => {
  it('第一竿三秒就有，一定是左腳的藍白拖', () => {
    const f = newFish()
    expect(cast(f, 'near', T0, ODD)).toBe(true)
    expect(look(f, 'hand', T0 + 2900).kind).toBe('wait')
    expect(look(f, 'hand', T0 + 3000).kind).toBe('bite')
    expect(pull(f, 'hand', T0 + 3200, ODD)).toMatchObject({ type: 'catch', id: 'slipper', first: true, odd: false, quick: true })
    expect(f.total).toBe(1)
    expect(look(f, 'hand', T0 + 3300)).toBe(null)
  })

  it('還沒解鎖的地方丟不過去，釣夠次數才開', () => {
    const f = newFish()
    expect(cast(f, 'mid', T0)).toBe(false)
    expect(cast(f, 'nowhere', T0)).toBe(false)
    f.total = 4
    expect(isOpen(f, 'mid')).toBe(false)
    expect(go(f, 'near', NORMAL).opened.map((s) => s.id)).toEqual(['mid'])
    expect(cast(f, 'mid', T0)).toBe(true)
  })

  it('兩支竿子可以同時放，同一支不能丟兩次', () => {
    const f = pro()
    expect(cast(f, 'pipe', T0, NORMAL)).toBe(true)
    expect(cast(f, 'near', T0, NORMAL)).toBe(true)
    expect(cast(f, 'far', T0, NORMAL)).toBe(false)
    expect(cast(f, 'mid', T0, NORMAL)).toBe(false)
    expect(bites(f, T0 + 60e3)).toBe(1)
    expect(bites(f, T0 + 24 * 3600e3)).toBe(2)
  })

  it('等的時間在範圍裡，下雨天少一半', () => {
    for (const s of SPOTS) {
      for (const [r, ms] of [[0, s.min], [0.5, (s.min + s.max) / 2]]) {
        const f = pro()
        cast(f, s.id, T0, () => r)
        expect(f.lines[s.slot].ms).toBe(ms)
        const w = pro()
        cast(w, s.id, T0, () => r, DAYS.find((d) => d.id === 'rain'))
        expect(w.lines[s.slot].ms).toBe(ms / 2)
      }
      expect(waitMs(s, DAYS.find((d) => d.id === 'rain'))).toBe(waitMs(s, DAY) / 2)
    }
  })

  it('假動作時拉就是拉太早：什麼都沒有，連續也斷掉', () => {
    const f = pro({ streak: 3 })
    f.lines.hand = { spot: 'near', at: T0, ms: 8000, nibs: [3000] }
    expect(look(f, 'hand', T0 + 2999).kind).toBe('wait')
    expect(look(f, 'hand', T0 + 3100).kind).toBe('nibble')
    expect(look(f, 'hand', T0 + 3700).kind).toBe('wait')
    expect(pull(f, 'hand', T0 + 3100)).toEqual({ type: 'early', spot: 'near' })
    expect(f.lines.hand).toBe(null)
    expect([f.early, f.streak, f.total]).toEqual([1, 0, 50])
  })

  it('平常點到不會把線拉掉；要收線用 reel，上鉤的收不掉', () => {
    const f = pro()
    cast(f, 'pipe', T0, NORMAL)
    expect(pull(f, 'stand', T0 + 1000).type).toBe('wait')
    expect(!!f.lines.stand).toBe(true)
    expect(reel(f, 'stand', T0 + 1000)).toBe(true)
    expect(f.lines.stand).toBe(null)
    expect(reel(f, 'stand', T0 + 1000)).toBe(false)
    expect(pull(f, 'stand', T0 + 1000)).toBe(null)
    cast(f, 'near', T0, NORMAL)
    expect(reel(f, 'hand', T0 + 60e3)).toBe(false)
  })

  it('假動作離真的上鉤夠遠，架著的竿子沒有假動作', () => {
    const rnd = seeded(7)
    let many = 0
    for (let i = 0; i < 400; i++) {
      const f = pro()
      const s = SPOTS[i % 4]
      cast(f, s.id, T0, rnd, DAYS[i % 7])
      const { ms, nibs } = f.lines[s.slot]
      if (s.slot === 'stand') expect(nibs).toEqual([])
      for (const n of nibs) {
        expect(n).toBeGreaterThan(800)
        expect(n + 700).toBeLessThanOrEqual(ms - 500)
      }
      many += nibs.length
    }
    expect(many).toBeGreaterThan(50)
  })

  it('放多久都不會跑掉；馬上拉才算剛剛好', () => {
    const f = pro()
    expect(go(f, 'near', NORMAL, { late: QUICK })).toMatchObject({ quick: true, streak: 1 })
    expect(go(f, 'near', NORMAL, { late: 200 })).toMatchObject({ quick: true, streak: 2 })
    expect(go(f, 'far', NORMAL, { late: 9 * 3600e3 })).toMatchObject({ type: 'catch', quick: false, streak: 2 })
    expect(go(f, 'near', NORMAL, { late: 7 * 864e5 })).toMatchObject({ type: 'catch', quick: false, streak: 0 })
  })

  it('月亮只有晚上釣得到', () => {
    const night = Date.parse('2026-12-22T20:00:00+08:00')
    const others = () => Object.fromEntries(ODDS.filter((o) => o.id !== 'moon').map((o) => [o.id, 1]))
    expect(go(pro({ book: others() }), 'near', ODD, { now: night }).id).toBe('moon')
    expect(go(pro({ book: others() }), 'near', ODD).id === 'moon').toBe(false)
    expect([isNight(T0), isNight(night), Math.round(hourAt(T0))]).toEqual([false, true, 10])
  })

  it('保底：太久沒有怪東西就給一個；一直重複就給沒釣過的', () => {
    const near = spotOf('near')
    const f = pro({ dry: { near: pity(near) } })
    expect(go(f, 'near', NORMAL).odd).toBe(true)
    expect(f.dry.near).toBe(0)
    const g = pro({ same: 3, book: { slipper: 1, pen: 1, exam: 1, fish: 1 } })
    expect(go(g, 'near', NORMAL)).toMatchObject({ id: 'can', first: true })
    expect(g.same).toBe(0)
  })

  it('魚給貓，第四條會留下魚骨頭', () => {
    const f = pro({ fed: 2, book: { fish: 2 } })
    expect(go(f, 'near', NORMAL)).toMatchObject({ id: 'fish', gift: null })
    expect(go(f, 'near', NORMAL)).toMatchObject({ id: 'fish', gift: { id: 'bone', first: true } })
    expect([f.fed, f.book.bone, f.book.fish]).toEqual([4, 1, 4])
  })

  it('每一樣都釣得到，除了右腳的藍白拖', () => {
    const rnd = seeded(3)
    const f = newFish()
    let now = T0
    for (let i = 0; i < 3000 && found(f) < BOOK.length; i++) {
      const s = SPOTS.filter((x) => isOpen(f, x.id))
      const { id, slot } = s[i % s.length]
      castIn(f, id, now, rnd)
      now += f.lines[slot].ms + 300
      pullIn(f, slot, now, rnd)
    }
    expect(found(f)).toBe(BOOK.length)
    expect(entryOf(MISSING.id)).toBe(null)
  })

  it('每天的水溝照台灣日期換，一週內不重複', () => {
    const week = Array.from({ length: 7 }, (_, d) => dayAt(Date.parse('2026-12-24T00:00:00+08:00') + d * 864e5).id)
    expect(new Set(week).size).toBe(7)
    expect(dayAt(Date.parse('2026-12-22T00:00:01+08:00'))).toBe(dayAt(Date.parse('2026-12-22T23:59:59+08:00')))
    for (const d of DAYS) for (const id of [...(d.half ?? []), ...Object.keys(d.more ?? {})]) expect(!!(spotOf(id) ?? entryOf(id))).toBe(true)
  })

  it('存檔壞掉不會當掉，時間往回調的當成剛丟下去', () => {
    for (const bad of [null, 1, 'x', {}, { lines: 3, book: [], total: -5 }, { lines: { hand: { spot: 'pipe', at: 1, ms: 1 } } }]) expect(cleanFish(bad, T0)).toEqual(newFish())
    const f = cleanFish({ total: 30, spot: 'pipe', book: { can: 2, fake: 9 }, lines: { hand: { spot: 'near', at: T0 + 1e9, ms: 5000, nibs: [1000, 'x', 9999] }, stand: null } }, T0)
    expect(f).toMatchObject({ total: 30, spot: 'pipe', book: { can: 2 } })
    expect('fake' in f.book).toBe(false)
    expect(f.lines.hand).toEqual({ spot: 'near', at: T0, ms: 5000, nibs: [1000] })
    expect(cleanFish({ total: 1, spot: 'pipe' }, T0).spot).toBe('near')
    const back = cleanFish(JSON.parse(JSON.stringify(f)), T0)
    expect(back).toEqual(f)
    expect(SLOTS.length).toBe(2)
  })

  it('每一樣都有圖，大小一致，沒有跟農場撞名', () => {
    expect(new Set(BOOK.map((b) => b.id)).size).toBe(BOOK.length)
    for (const { id } of BOOK) {
      expect(FISH_ART[id]?.length, id).toBe(16)
      for (const row of FISH_ART[id]) expect(row, id).toMatch(/^[.gdwvrbkmytT]{16}$/)
      expect(pathsOf(id).paths.length, id).toBeGreaterThan(0)
    }
    for (const id of ['sit', 'sit2']) for (const row of FISH_ART[id]) expect(row.length, id).toBe(12)
    for (const [id, rows] of Object.entries(FISH_ART)) expect(ART[id], id).toBe(rows)
    for (const rows of Object.values(FISH_ART)) for (const c of rows.join('').replaceAll('.', '')) expect(INKS[c]).toBeTruthy()
  })
})
