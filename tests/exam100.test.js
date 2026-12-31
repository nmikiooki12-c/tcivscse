// 統測倒數 100 天的珠子（src/exam100/motion.js）：顆數要剛好，動畫頭尾要對
import { describe, expect, it } from 'vitest'
import { frame, FROM, HIGH, LENGTH, TO, WIDE } from '../src/exam100/motion.js'

const at = { x0: 20, y0: 50, r: 6, h: 260 }
describe('100 顆珠子', () => {
  it('101 排 101 顆、100 排 100 顆，前兩個字不動', () => {
    expect(FROM.length).toBe(101)
    expect(TO.length).toBe(100)
    expect(TO.slice(0, 67)).toEqual(FROM.slice(0, 67))
    expect(new Set(TO.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`)).size).toBe(100)
  })
  it('每一顆都在數字的範圍裡，沒有兩顆疊在一起', () => {
    for (const list of [FROM, TO]) {
      list.forEach((p, i) => {
        expect(p.y).toBeGreaterThanOrEqual(0.99)
        expect(p.y).toBeLessThanOrEqual(HIGH - 0.99)
        list.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(1.3))
      })
    }
    expect(Math.max(...FROM.map((p) => p.x)) + 1).toBeCloseTo(WIDE)
    expect(Math.max(...TO.map((p) => p.x)) + 1).toBeLessThan(WIDE)
  })
  it('一開始是空的，中間停在 101，最後剩 100 顆而且站好', () => {
    expect(frame(0, at).length).toBe(0)
    expect(frame(1.7, at).length).toBe(101)
    expect(frame(LENGTH, at)).toEqual(TO.map((p) => ({ x: 20 + p.x * 6, y: 50 + p.y * 6, r: 6 })))
    const end = frame(LENGTH - 0.001, at)
    expect(end.length).toBe(100)
    end.forEach((b, i) => expect(Math.hypot(b.x - (20 + TO[i].x * 6), b.y - (50 + TO[i].y * 6))).toBeLessThan(0.5))
  })
})
