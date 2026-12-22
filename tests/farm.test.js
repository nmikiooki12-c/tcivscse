// 農場的規則（src/play/farm.js）和像素圖（src/play/farmArt.js）
import { describe, expect, it } from 'vitest'
import { BOOK, CROPS, ODDS, PLOTS, cleanFarm, cropOf, look, newFarm, pity, plant, pull, shortTime, stop, summary, tap } from '../src/play/farm.js'
import { ART, INKS, pathsOf } from '../src/play/farmArt.js'

const T0 = Date.parse('2026-12-22T08:00:00+08:00')
const NORMAL = () => 0.99 // 不變怪、沒有蟲
const ODD = () => 0 // 一定變怪（也一定有蟲，長到 25% 出現）

/** 全部解鎖的農場 */
const open = () => ({ ...newFarm(), total: 100 })
/** 種一顆怪的、沒有蟲的 */
function odd(f, i, id, now = T0) {
  plant(f, i, id, now, ODD)
  f.plots[i].bug = 0
  return now + cropOf(id).ms
}

describe('農場', () => {
  it('第一顆蔥 10 秒就好，之後照原本的時間長', () => {
    const f = newFarm()
    expect(plant(f, 0, 'onion', T0, ODD)).toBe(true)
    expect(look(f, 0, T0 + 9999).kind).toBe('growing')
    expect(tap(f, 0, T0 + 10000)).toMatchObject({ type: 'harvest', id: 'onion', first: true })
    plant(f, 0, 'onion', T0, NORMAL)
    expect(look(f, 0, T0 + 59999).kind).toBe('growing')
    expect(look(f, 0, T0 + 60000).kind).toBe('ready')
  })

  it('沒解鎖的、有東西的格子種不下去；收成夠了會說解鎖了什麼', () => {
    const f = newFarm()
    expect(plant(f, 0, 'radish', T0)).toBe(false)
    plant(f, 0, 'onion', T0, NORMAL)
    expect(plant(f, 0, 'onion', T0)).toBe(false)
    expect(plant(f, PLOTS, 'onion', T0)).toBe(false)
    f.total = 2
    expect(tap(f, 0, T0 + 60000).unlocked.map((c) => c.id)).toEqual(['radish'])
    expect(plant(f, 0, 'radish', T0)).toBe(true)
  })

  it('關掉很久再回來也是熟的，不會枯死', () => {
    const f = open()
    plant(f, 0, 'gpu', T0, NORMAL)
    expect(look(f, 0, T0 + 30 * 864e5)).toMatchObject({ kind: 'ready', p: 1, left: 0 })
  })

  it('有蟲要先抓掉才能收；放到熟了才抓會變醜', () => {
    const f = open()
    plant(f, 0, 'onion', T0, ODD)
    expect(look(f, 0, T0 + 10000).bug).toBe(false)
    expect(look(f, 0, T0 + 20000).bug).toBe(true)
    expect(tap(f, 0, T0 + 20000)).toEqual({ type: 'bug' })
    expect(look(f, 0, T0 + 60000)).toMatchObject({ bug: false, ugly: false })
    plant(f, 1, 'onion', T0, ODD)
    expect(tap(f, 1, T0 + 70000)).toEqual({ type: 'bug' })
    expect(tap(f, 1, T0 + 70000)).toMatchObject({ type: 'harvest', ugly: true })
    expect(f.bugs).toBe(2)
  })

  it('少一個分號：整排枯掉，點錯的沒事，找到那顆才會好', () => {
    const f = open()
    plant(f, 0, 'onion', T0, NORMAL)
    plant(f, 3, 'onion', T0, NORMAL)
    const t = odd(f, 1, 'bean')
    expect(look(f, 0, t - 1).down).toBe(false)
    expect([look(f, 0, t).down, look(f, 1, t).down, look(f, 3, t).down]).toEqual([true, true, false])
    expect(tap(f, 0, t)).toEqual({ type: 'wrong' })
    expect(tap(f, 1, t)).toMatchObject({ type: 'harvest', id: 'semicolon' })
    expect(tap(f, 0, t)).toMatchObject({ type: 'harvest', id: 'onion' })
  })

  it('同一排不會有兩顆少分號的豆子', () => {
    const f = open()
    for (let i = 0; i < PLOTS; i++) plant(f, i, 'bean', T0, ODD)
    expect(f.plots.map((p) => p.odd)).toEqual([true, false, false, true, false, false])
  })

  it('無限迴圈藤卡在 99%，點它收不了，要停掉才算收成', () => {
    const f = open()
    const t = odd(f, 0, 'ram')
    expect(look(f, 0, t + 864e5)).toMatchObject({ kind: 'stuck', p: 0.99 })
    expect(tap(f, 0, t)).toEqual({ type: 'stuck' })
    expect(stop(f, 0, t)).toMatchObject({ type: 'harvest', id: 'loop' })
    expect(f.plots[0]).toBe(null)
    expect(stop(f, 0, t)).toBe(null)
  })

  it('沒存檔番薯：收成後變回種子，下一次一定是普通的顯示卡', () => {
    const f = open()
    const t = odd(f, 0, 'gpu')
    expect(tap(f, 0, t)).toMatchObject({ type: 'harvest', id: 'unsaved', odd: true })
    expect(f.plots[0]).toMatchObject({ c: 'gpu', at: t, odd: false })
    expect(tap(f, 0, t + cropOf('gpu').ms)).toMatchObject({ id: 'gpu', odd: false })
  })

  it('運氣再差也有保底', () => {
    for (const c of CROPS) {
      const f = open()
      let n = 0
      for (let last; last !== c.odd; n++) {
        plant(f, 0, c.id, T0, NORMAL)
        last = (tap(f, 0, T0 + c.ms).id ?? stop(f, 0, T0 + c.ms)?.id)
        expect(n).toBeLessThanOrEqual(pity(c))
      }
      expect(n).toBe(pity(c) + 1)
    }
  })

  it('還在長的可以拔掉，熟了就不行', () => {
    const f = open()
    plant(f, 0, 'gpu', T0, NORMAL)
    expect(pull(f, 0, T0 + cropOf('gpu').ms)).toBe(false)
    expect(pull(f, 0, T0 + 1000)).toBe(true)
    expect(f.plots[0]).toBe(null)
    expect(f.total).toBe(100)
  })

  it('概況算得對', () => {
    const f = open()
    expect(summary(f, T0)).toEqual({ planted: 0, ready: 0, next: null })
    plant(f, 0, 'onion', T0, NORMAL)
    plant(f, 1, 'radish', T0, NORMAL)
    expect(summary(f, T0 + 60000)).toEqual({ planted: 2, ready: 1, next: 240000 })
  })

  it('存檔壞掉、時間往回調都不會當掉', () => {
    for (const bad of [null, 'x', 1, [], { plots: 'no', total: -5, book: [], seed: 'gpu' }]) expect(cleanFarm(bad, T0)).toEqual(newFarm())
    const f = open()
    plant(f, 0, 'onion', T0, NORMAL)
    f.plots[1] = { c: 'nope', at: T0, ms: 1 }
    f.plots[2] = { c: 'onion', at: 'x', ms: 60000 }
    f.book = { onion: 3, nope: 9 }
    const back = cleanFarm(JSON.parse(JSON.stringify(f)), T0 - 5000)
    expect(back.plots[0].at).toBe(T0 - 5000)
    expect(back.plots.slice(1)).toEqual(Array(PLOTS - 1).fill(null))
    expect(back.book).toEqual({ onion: 3 })
  })

  it('存檔讀回來跟存進去的一樣', () => {
    const f = open()
    CROPS.forEach((c, i) => plant(f, i, c.id, T0, ODD))
    tap(f, 0, T0 + 60000)
    expect(cleanFarm(JSON.parse(JSON.stringify(f)), T0 + 60000)).toEqual(f)
  })

  it('時間寫法', () => {
    expect([0, 1, 42000, 60000, 61000, 3000000, 3600000, 3601000, 28800000].map(shortTime)).toEqual(['0 秒', '1 秒', '42 秒', '1 分', '2 分', '50 分', '60 分', '2 小時', '8 小時'])
  })

  it('每一種都有圖，尺寸和顏色都對', () => {
    expect(BOOK.length).toBe(12)
    expect(new Set(CROPS.map((c) => c.odd))).toEqual(new Set(ODDS.map((o) => o.id)))
    for (const id of [...BOOK.map((b) => b.id), 'sprout', 'wilted']) {
      expect(ART[id].length, id).toBe(16)
      for (const row of ART[id]) expect(row, id).toMatch(/^[.gdwvrbkmytT]{16}$/)
      expect(pathsOf(id).paths.length, id).toBeGreaterThan(0)
    }
    for (const row of ART.bug) expect(row.length).toBe(8)
    for (const rows of Object.values(ART)) for (const c of rows.join('').replaceAll('.', '')) expect(INKS[c]).toBeTruthy()
  })
})
