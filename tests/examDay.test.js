// 考試日（src/utils/examDay.js）：用學校行事曆真的寫法測哪天算考試、誰要考、考程備註怎麼讀
import { describe, expect, it } from 'vitest'
import { examOn, parseExamNote } from '../src/utils/examDay.js'

const D = (s) => new Date(`${s}T00:00:00`)
const ev = (title, start, end, note = '') => ({ title, type: 'exam', start: D(start), end: end ? D(end) : null, note })
const EVENTS = [
  ev('高一二學業競試', '2026-12-31'),
  ev('期末評量', '2027-01-15'),
  ev('期末評量', '2027-01-18', '2027-01-20'),
  ev('第1次期中評量', '2027-03-29', '2027-03-30'),
  ev('第2次期中評量成績輸入截止', '2027-05-26'),
  ev('高三第3次模擬考', '2027-02-22', '2027-02-23'),
  ev('學科補考', '2027-02-03')
]
const at = (s, grade = 2) => {
  const x = examOn(EVENTS, D(s), grade)
  return x && [x.title, x.day, x.days]
}

describe('哪天是考試日', () => {
  it('期中、期末評量，跨好幾天算得出第幾天', () => {
    expect(at('2027-01-15')).toEqual(['期末評量', 1, 1])
    expect(at('2027-01-19')).toEqual(['期末評量', 2, 3])
    expect(at('2027-03-30')).toEqual(['第1次期中評量', 2, 2])
    expect(at('2027-01-21')).toBe(null)
  })
  it('成績截止、補考不算', () => {
    expect(at('2027-05-26')).toBe(null)
    expect(at('2027-02-03')).toBe(null)
  })
  it('只有某個年級考的，別的年級和訪客照平常', () => {
    expect([1, 2, 3, 0].map((g) => !!at('2026-12-31', g))).toEqual([true, true, false, false])
    expect([1, 2, 3, 0].map((g) => !!at('2027-02-22', g))).toEqual([false, false, true, false])
  })
})

describe('考程備註', () => {
  const NOTE = '1/18 高二\n9:30-10:40 數學\n08:10~09:20 國文\n1/18（一）高三 08:10-09:20 英文\n1/19\n08:10–09:20：電子學\n記得帶 2B 鉛筆'
  const read = (s, g) => parseExamNote(NOTE, D(s), g).map((x) => `${x.start} ${x.label}`)
  it('照日期、年級挑，照時間排，看不懂的行略過', () => {
    expect(read('2027-01-18', 2)).toEqual(['08:10 國文', '09:30 數學'])
    expect(read('2027-01-18', 3)).toEqual(['08:10 英文'])
    expect(read('2027-01-18', 0)).toEqual([])
    expect(read('2027-01-19', 0)).toEqual(['08:10 電子學'])
    expect(read('2027-01-20', 2)).toEqual([])
  })
  it('沒寫日期就是每天都算；時間寫反的不收', () => {
    expect(parseExamNote('08:10-09:20 國文；10:00-09:00 英文', D('2027-01-15'), 2)).toHaveLength(1)
  })
})
