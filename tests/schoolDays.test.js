// 哪天要上課（src/utils/schoolDays.js）：用學校行事曆真的寫法測寒假、暑假和前後幾天
import { describe, expect, it } from 'vitest'
import { dayOff, nextSchoolDay } from '../src/utils/schoolDays.js'
import { bellStatus } from '../src/constants/schedule.js'

const D = (s) => new Date(`${s}T00:00:00`)
const ev = (title, type, start, end) => ({ title, type, start: D(start), end: end ? D(end) : null })
const EVENTS = [
  ev('休業式', 'activity', '2026-01-20'),
  ev('補行上課(2月11日)', 'activity', '2026-01-21'),
  ev('開學日(春節調整放假)', 'holiday', '2026-02-11'),
  ev('休業式', 'activity', '2026-06-30'),
  ev('暑假開始', 'holiday', '2026-07-01'),
  ev('開學日(正式上課)', 'activity', '2026-08-31'),
  ev('行憲紀念日', 'holiday', '2026-12-25'),
  ev('中華民國開國紀念日', 'holiday', '2027-01-01'),
  ev('休業式', 'activity', '2027-01-20'),
  ev('寒假開始', 'holiday', '2027-01-21'),
  ev('春節', 'holiday', '2027-02-06', '2027-02-10'),
  ev('開學日並正式上課', 'activity', '2027-02-11'),
  ev('休業式', 'activity', '2027-06-30'),
  ev('暑假開始', 'holiday', '2027-07-01')
]
const kind = (s) => dayOff(EVENTS, new Date(`${s}T10:15:00`))?.kind ?? 'school'
const next = (s) => {
  const n = nextSchoolDay(EVENTS, D(s))
  return n && [n.date.getMonth() + 1, n.date.getDate(), n.away]
}

describe('要不要上課', () => {
  it('寒假：休業式還要上課，隔天到開學前一天放假', () => {
    expect(['2027-01-20', '2027-01-21', '2027-01-22', '2027-02-04', '2027-02-08', '2027-02-10', '2027-02-11'].map(kind)).toEqual([
      'school', 'break', 'break', 'break', 'break', 'break', 'school'
    ])
  })
  it('暑假：行事曆上還沒有下一個開學日也算得出來', () => {
    expect(['2026-06-30', '2026-07-02', '2026-08-28', '2026-08-31', '2027-07-15', '2027-08-30', '2027-08-31'].map(kind)).toEqual([
      'school', 'break', 'break', 'school', 'break', 'break', 'school'
    ])
  })
  it('學期中的放假、週末和平日', () => {
    expect(['2026-12-25', '2026-12-26', '2026-12-31', '2027-01-01', '2027-01-04'].map(kind)).toEqual(['holiday', 'weekend', 'school', 'holiday', 'school'])
  })
  it('寒假裡補行上課的平日照常上課', () => {
    expect(['2026-01-21', '2026-01-22'].map(kind)).toEqual(['school', 'break'])
  })
  it('下一個上課日', () => {
    expect(next('2027-01-20')).toEqual([2, 11, 22])
    expect(next('2027-02-10')).toEqual([2, 11, 1])
    expect(next('2026-12-31')).toEqual([1, 4, 4])
    expect(next('2026-07-02')).toEqual([8, 31, 60])
    expect(next('2027-07-02')).toBe(null) // 還查不到開學日，不亂猜
  })
  it('作息：放寒假不看第幾節', () => {
    const at = new Date('2027-01-22T10:15:00')
    expect(bellStatus(at).state).toBe('slot') // 沒有給原因時就是以前的錯
    expect(bellStatus(at, { off: dayOff(EVENTS, at).kind }).state).toBe('break')
  })
})
