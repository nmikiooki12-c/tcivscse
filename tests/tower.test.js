// 疊大樓的規則（src/play/tower.js）：同一天大家的樓要一樣、重播要算得出同樣的層數
import { describe, expect, it } from 'vitest'
import { RULES, createGame, dayKey, drop, floorsOf, offsetAt, replay, ruleOf } from '../src/play/tower.js'

const DAY = 'd:2026-12-22'

/** 每一塊都在離中間 miss 以內的時候放下 */
function play(key, floors, miss) {
  const g = createGame(key)
  while (!g.over && floorsOf(g) < floors) {
    g.cur.t = 20
    while (Math.abs(offsetAt(g)) > miss) g.cur.t++
    drop(g)
  }
  return g
}

describe('疊大樓', () => {
  it('同一個 key 每次開局都一樣，不同天不一樣', () => {
    expect(createGame(DAY).cur).toEqual(createGame(DAY).cur)
    expect(createGame(DAY).cur).not.toEqual(createGame('d:2026-12-23').cur)
  })

  it('五天輪完五種工法，自由疊固定是標準工法', () => {
    const days = ['21', '22', '23', '24', '25'].map((d) => ruleOf(`d:2026-12-${d}`).id)
    expect(new Set(days).size).toBe(RULES.length)
    expect(ruleOf('f:abc').id).toBe('calm')
  })

  it('換日照台灣時間', () => {
    expect(dayKey(Date.parse('2026-12-22T15:59:59Z'))).toBe('2026-12-22')
    expect(dayKey(Date.parse('2026-12-22T16:00:00Z'))).toBe('2026-12-23')
  })

  it.each(['21', '22', '23', '24', '25'])('12/%s：重播算出一樣的層數', (d) => {
    const g = play(`d:2026-12-${d}`, 30, 3)
    expect(floorsOf(g)).toBe(30)
    expect(replay(g.key, g.taps)).toEqual({ floors: 30, over: false, perfects: g.perfects, bestCombo: g.bestCombo })
  })

  it('完美不會切掉樓板，沒對準會切掉差的那一段', () => {
    const g = createGame(DAY)
    const { w } = g.slabs[0]
    while (Math.abs(offsetAt(g)) > 3) g.cur.t++
    expect(drop(g).type).toBe('perfect')
    expect(g.slabs[1].w).toBe(w)
    while (Math.abs(offsetAt(g)) > 30) g.cur.t++
    const off = Math.abs(offsetAt(g))
    expect(drop(g).type).toBe('cut')
    expect(g.slabs[2].d).toBeCloseTo(w - off, 1)
  })

  it('不合理的點擊紀錄不算數', () => {
    expect(replay(DAY, [])).toMatchObject({ floors: 0, over: false })
    expect(replay(DAY, [0])).toMatchObject({ floors: 0, over: true })
    expect(replay(DAY, [0, 50])).toBeNull()
    expect(replay(DAY, [1.5])).toBeNull()
    expect(replay(DAY, [-1])).toBeNull()
  })
})
