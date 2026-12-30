// 考試日（src/utils/examDay.js）：用學校行事曆和考程真的寫法測哪天算考試、誰要考、哪幾節換成考科
import { describe, expect, it } from 'vitest'
import { BELL } from '../src/constants/schedule.js'
import { bellWithExam, examOn, parseExamNote } from '../src/utils/examDay.js'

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
const at = (s, grade = 2) => examOn(EVENTS, D(s), grade)
const subjects = (s, grade) => at(s, grade)?.slots.map((x) => x.subject)

describe('哪天是考試日', () => {
  it('期中、期末評量算，跨好幾天也算；成績截止、補考不算', () => {
    expect(['2027-01-15', '2027-01-19', '2027-03-30', '2027-01-21', '2027-05-26', '2027-02-03'].map((s) => at(s)?.title ?? '')).toEqual([
      '期末評量', '期末評量', '第1次期中評量', '', '', ''
    ])
  })
  it('只有某個年級考的，別的年級和訪客照平常', () => {
    expect([1, 2, 3, 0].map((g) => !!at('2026-12-31', g))).toEqual([true, true, false, false])
    expect([1, 2, 3, 0].map((g) => !!at('2027-02-22', g))).toEqual([false, false, true, false])
  })
  it('115-1 的考程照年級拿；還沒有考程的考試是空的', () => {
    expect(subjects('2026-12-31', 1)).toEqual(['國語文', '英語文', '數學', '專業科目'])
    expect([1, 2, 3].map((g) => subjects('2027-01-15', g))).toEqual([['物理', '健康與護理'], ['數位邏輯設計'], ['基礎電路學', '生涯規劃']])
    expect(subjects('2027-01-18', 2)).toEqual(['英語文', '生物', '數學', '基礎英文閱讀與寫作'])
    expect([1, 2, 3].map((g) => subjects('2027-01-19', g).length)).toEqual([3, 1, 2])
    expect([1, 2, 3].map((g) => subjects('2027-01-20', g))).toEqual([['國語文'], ['國語文'], ['國語文']])
    expect([at('2027-01-18').noTutor, at('2026-12-31').noTutor]).toEqual([true, false])
    expect(subjects('2027-03-29', 2)).toEqual([])
    expect(subjects('2027-01-18', 0)).toEqual([])
  })
  it('後台備註寫了考程就用後台的', () => {
    const own = [ev('期末評量', '2027-01-15', null, '高二 08:00-09:40 國語文')]
    expect(examOn(own, D('2027-01-15'), 2).slots).toEqual([{ subject: '國語文', start: '08:00', end: '09:40' }])
    expect(examOn(own, D('2027-01-15'), 1).slots.map((x) => x.subject)).toEqual(['物理', '健康與護理'])
  })
})

describe('備註的讀法', () => {
  it('照日期、年級挑，照時間排，看不懂的行略過', () => {
    const note = '1/18 高二\n9:30-10:40 數學\n08:10~09:20 國文\n1/18（一）高三 08:10-09:20 英文\n1/19\n08:10–09:20：電子學\n記得帶 2B 鉛筆\n10:00-09:00 寫反了'
    const read = (s, g) => parseExamNote(note, D(s), g).map((x) => `${x.start} ${x.subject}`)
    expect(read('2027-01-18', 2)).toEqual(['08:10 國文', '09:30 數學'])
    expect(read('2027-01-18', 3)).toEqual(['08:10 英文'])
    expect(read('2027-01-18', 0)).toEqual([])
    expect(read('2027-01-19', 0)).toEqual(['08:10 電子學'])
  })
})

describe('作息表換上考試', () => {
  it('連考兩節合成一段，其他節不動', () => {
    const list = bellWithExam(BELL, at('2027-01-18').slots)
    expect(list.map((s) => `${s.start} ${s.label}${s.exam ? ' ' + s.exam : ''}`)).toEqual([
      '08:00 第 1 節 英語文', '09:10 第 2 節 生物', '10:20 第 3–4 節 數學', '12:00 午餐', '12:40 午休', '13:10 第 5 節', '14:10 第 6 節 基礎英文閱讀與寫作', '15:10 第 7 節', '16:10 第 8 節'
    ])
    expect(list[2].covers).toEqual([3, 4])
  })
})
