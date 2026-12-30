// 學期回顧（src/recap/）：用學校行事曆真的寫法測天數、考試、開放時間，和珠子有沒有排好
import { describe, expect, it } from 'vitest'
import calendar from '../src/data/school-calendar.json'
import { bigDaysOf, eggsOf, examsOf, recapOpen, recapTerm, schoolDaysOf, topSubject } from '../src/recap/data.js'
import { pagesOf, placeLabels } from '../src/recap/pages.js'
import { between, bloom, GAMES, pack, path, ring, shell } from '../src/recap/layouts.js'
import { geometry } from '../src/recap/scene.js'

const D = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const ev = (title, type, start, end) => ({ title, type, start: D(start), end: end ? D(end) : null, note: '' })
// 兩週的小學期：10 個平日，其中 1 天放假、2 天段考、1 天高二才有的活動
const SMALL = [
  ev('開學日', 'activity', '2026-08-31'),
  ev('放假', 'holiday', '2026-09-04'),
  ev('第1次期中評量', 'exam', '2026-09-08', '2026-09-09'),
  ev('高三第1次模擬考', 'exam', '2026-09-10'),
  ev('高二啦啦隊比賽', 'activity', '2026-09-02'),
  ev('休業式', 'activity', '2026-09-11'),
  ev('開學日', 'activity', '2026-10-01')
]
const at = (s) => new Date(`${s}:00`)

describe('學期回顧的資料', () => {
  const term = recapTerm(SMALL, at('2026-09-03T10:00'))
  const days = schoolDaysOf(SMALL, term)
  it('休業式中午才打開，下學期開學那天收起來；放假時看的是剛結束的學期', () => {
    expect(recapOpen(term, at('2026-09-11T11:59'))).toBe(false)
    expect(recapOpen(term, at('2026-09-11T12:00'))).toBe(true)
    expect(recapTerm(SMALL, at('2026-09-20T10:00')).key).toBe(term.key)
    expect(recapOpen(term, at('2026-09-30T23:00'))).toBe(true)
    expect(recapOpen(term, at('2026-10-01T00:00'))).toBe(false)
  })
  it('上課天數不算週末和放假；模擬考只算高三', () => {
    expect(days.length).toBe(9)
    expect(examsOf(SMALL, days, 2).at.length).toBe(2)
    expect(examsOf(SMALL, days, 3).at.length).toBe(3)
    expect(bigDaysOf(SMALL, days, 2).map((x) => x.text)).toEqual(['啦啦隊比賽'])
    expect(bigDaysOf(SMALL, days, 1)).toEqual([])
  })
  it('最多節的科目不算考試日和課輔', () => {
    const l = (period, subject) => ({ period, subject, teachers: ['甲班'] })
    const week = { 1: [l(1, '數學'), l(2, '數學')], 2: [l(1, '專業課輔'), l(2, '專業課輔'), l(3, '專業課輔'), l(4, '國文')] }
    const s = topSubject(week, days, examsOf(SMALL, days, 2).at)
    expect([s.name, s.weekly, s.total, s.at.length]).toEqual(['數學', 2, 4, 2])
    expect(topSubject(null, days, [])).toBe(null)
  })
  it('沒有的資料那一頁不出現，分享圖不寫彩蛋和遊戲的名字', () => {
    const base = { term, days, exams: examsOf(SMALL, days), big: [], subject: null, eggs: [], eggTotal: 12, scores: [] }
    expect(pagesOf(base).ids).toEqual(['cover', 'days', 'path', 'card'])
    const eggs = eggsOf({ snake: '2026-09-05T12:00:00+08:00', old: '2026-01-01T00:00:00+08:00' }, term)
    const full = pagesOf({ ...base, eggs, scores: [{ id: 'snake', name: '貪吃蛇', score: 52 }, { id: 'merge', name: '科幹合成', score: 0 }] })
    expect(full.ids).toEqual(['cover', 'days', 'path', 'eggs', 'games', 'card'])
    expect(eggs.length).toBe(1)
    expect(JSON.stringify(full.rows)).not.toMatch(/貪吃蛇|科幹合成/)
  })
})

describe('珠子的排法', () => {
  const n = 98
  const inside = (list, box, slack = 1) => list.every((p) => p.x - p.r >= box.x - slack && p.x + p.r <= box.x + box.w + slack && p.y - p.r >= box.y - slack && p.y + p.r <= box.y + box.h + slack)
  const sizes = [[320, 568], [390, 844], [430, 932], [768, 1024], [1280, 720], [1920, 1080]]
  it.each(sizes)('%i × %i：每一種排法都是 n 顆，而且在範圍裡', (w, h) => {
    const { stage, card } = geometry(w, h)
    const lists = { path: path(n, stage), bloom: bloom(n, stage, [1, 2, 3, 50]), shell: shell(n, stage), ...Object.fromEntries(Object.entries(GAMES).map(([k, f]) => [k, f(n, stage, 0)])) }
    for (const [k, list] of Object.entries(lists)) {
      expect(list.length, k).toBe(n)
      expect(list.every((p) => Number.isFinite(p.x + p.y + p.r) && p.r > 0), k).toBe(true)
      expect(inside(list, stage, 14), k).toBe(true)
    }
    expect(ring(n, { x: 0, y: 0, w, h }).length).toBe(n)
    expect(card.w).toBeGreaterThan(120)
    expect(card.x >= 0 && card.x + card.w <= w && card.y + card.h <= h).toBe(true)
  })
  it('換頁的頭尾就是那兩頁的位置', () => {
    const a = path(n, { x: 0, y: 0, w: 300, h: 400 })
    const b = shell(n, { x: 0, y: 0, w: 300, h: 400 })
    const pick = (l) => l.map((p) => [p.x, p.y, p.r].map((v) => Math.round(v * 100)))
    expect(pick(between(a, b, 0))).toEqual(pick(a))
    expect(pick(between(a, b, 1))).toEqual(pick(b))
  })
  it('塞珠子：數量對、不重疊', () => {
    const pts = []
    for (let y = 0; y < 60; y += 2) for (let x = 0; x < 100; x += 2) pts.push({ x, y })
    const { sites, r } = pack(pts, 40)
    expect(sites.length).toBe(40)
    expect(r).toBeGreaterThan(4)
  })
  it('路上的字不會疊在一起，也不超出範圍', () => {
    const events = calendar.events.map((e) => ({ ...e, start: D(e.start), end: e.end ? D(e.end) : null, note: '' }))
    const term = recapTerm(events, new Date(2026, 11, 30))
    const days = schoolDaysOf(events, term)
    for (const grade of [0, 1, 2, 3])
      for (const [w, h] of sizes) {
        const { stage, wide } = geometry(w, h)
        const book = pagesOf({ term, days, exams: examsOf(events, days, grade), big: bigDaysOf(events, days, grade), subject: null, eggs: [], eggTotal: 12, scores: [] })
        const put = placeLabels(book.labels, path(days.length, stage), stage, wide ? 16 : 13)
        expect(put.length).toBeGreaterThan(3)
        for (const a of put) {
          expect(a.x - a.w / 2).toBeGreaterThanOrEqual(stage.x - 1)
          expect(a.x + a.w / 2).toBeLessThanOrEqual(stage.x + stage.w + 1)
        }
      }
  })
})
