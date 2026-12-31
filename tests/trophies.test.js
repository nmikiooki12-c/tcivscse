// 玻璃獎座（src/trophies/data.js）：哪些成績有一座、底座上的字放不放得下
import { describe, expect, it } from 'vitest'
import { craftResults, skillResults } from '../src/constants/competitions.js'
import { PLINTH, plinthText, stageLayout, trophiesOf } from '../src/trophies/data.js'

const all = trophiesOf({ craftResults, skillResults })

describe('哪些成績有獎座', () => {
  it('全國性比賽前三名才有，兩人一組算一座', () => {
    expect(all).toHaveLength(24)
    expect(all.every((t) => t.rank >= 1 && t.rank <= 3)).toBe(true)
    expect(all.find((t) => t.year === 110 && t.cat === '網路安全').names).toEqual(['周柏諺', '林宥廷'])
  })
  it('新的在前，同一年名次好的在前', () => {
    expect(all[0]).toMatchObject({ year: 115, rank: 1, name: '范揚健', cat: '網路安全', event: '全國技能競賽第 56 屆' })
    for (let i = 1; i < all.length; i++) {
      expect(all[i - 1].year).toBeGreaterThanOrEqual(all[i].year)
      if (all[i - 1].year === all[i].year) expect(all[i - 1].rank).toBeLessThanOrEqual(all[i].rank)
    }
  })
  it('分區賽、佳作、沒寫名次的沒有', () => {
    const none = trophiesOf({
      craftResults: [{ year: 120, entries: [{ category: '電腦修護', name: '甲', rank: '' }, { category: '電腦修護', name: '乙', rank: 4 }] }],
      skillResults: [
        { edition: 61, year: 120, stage: 'regional', entries: [{ category: 'web', name: '丙', rank: 1 }] },
        { edition: 61, year: 120, stage: 'national', entries: [{ category: 'web', name: '丁', rank: '佳作' }] }
      ]
    })
    expect(none).toEqual([])
    expect(trophiesOf()).toEqual([])
  })
  it('每一座的 id 都不一樣', () => expect(new Set(all.map((t) => t.id)).size).toBe(all.length))
})

describe('底座的字', () => {
  const wide = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 0x250 ? 0.58 : 1), 0)
  it('都放得下', () => {
    for (const t of [...all, { rank: 3, name: '王小明、陳大華、林美美、張三', year: 120, cat: '一個名字非常非常長的職類' }])
      for (const l of plinthText(t).slice(1)) expect(l.x + wide(l.text) * l.size).toBeLessThanOrEqual(PLINTH.w)
  })
})

describe('名字和獎座的位置', () => {
  const sizes = [[320, 380, 20], [390, 610, 20], [700, 420, 42], [1240, 560, 74], [1440, 760, 86], [1900, 760, 96]]
  it('每個人的名字和獎座都在畫面裡', () => {
    for (const [w, h, edge] of sizes)
      for (const t of all) {
        const { box, words } = stageLayout(w, h, t.name, edge)
        expect(box.x).toBeGreaterThanOrEqual(-1)
        expect(box.x + box.w).toBeLessThanOrEqual(w + 1)
        expect(box.y).toBeGreaterThanOrEqual(0)
        for (const l of words) {
          expect(l.x).toBeGreaterThanOrEqual(edge - l.size * 0.05)
          expect(l.x + l.size * [...l.text].length).toBeLessThanOrEqual(w - edge + 1)
          expect(l.y).toBeLessThanOrEqual(h)
        }
      }
  })
  it('兩人一組分兩行，手機的單人名字直排', () => {
    expect(stageLayout(1240, 560, '甲乙丙、丁戊己', 40).words.map((l) => l.text)).toEqual(['甲乙丙', '丁戊己'])
    expect(stageLayout(390, 560, '甲乙丙', 16).words.map((l) => l.text)).toEqual(['甲', '乙', '丙'])
  })
})
