// 科學會選舉：用網站真的那份程式（src/election/actions.js）去撞 firestore.rules，走完整場，再試每一種不該成功的事。
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { makeActions } from '../src/election/actions'
import { kvFire } from '../src/election/kvFire'
import { countProblem, defaultElection, headline, stageOf, totals, tw } from '../src/election/logic'

const EID = '116'
const ROOT = `elections/${EID}`
const HOUR = 3600000
const ago = (h) => new Date(Date.now() - h * HOUR)
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
let env

const people = {
  admin: { email: 'admin9@tcivs.tc.edu.tw', role: 'admin' },
  officer: { email: 'officer9@tcivs.tc.edu.tw', role: 'officer' },
  limited: { email: 'officer8@tcivs.tc.edu.tw', role: 'officer', perms: ['events'] },
  lead: { email: 'u510691@tcivs.tc.edu.tw' },
  vice: { email: 'u510792@tcivs.tc.edu.tw' },
  lead2: { email: 'u510793@tcivs.tc.edu.tw' },
  vice2: { email: 'u510694@tcivs.tc.edu.tw' },
  second: { email: 'u410695@tcivs.tc.edu.tw' }, // 二年級，不能參選
  other: { email: 'u510191@tcivs.tc.edu.tw' }, // 其他科
  rep: { email: 'u510696@tcivs.tc.edu.tw' }, // 一甲班長
  rep2: { email: 'u510797@tcivs.tc.edu.tw' }, // 一乙班長
  candidateOfficer: { email: 'u510698@tcivs.tc.edu.tw', role: 'admin' }
}
const acct = (k) => people[k].email.split('@')[0]
const dbOf = (k) => (k ? env.authenticatedContext(k, { email: people[k].email, email_verified: true, firebase: { sign_in_provider: 'google.com' } }) : env.unauthenticatedContext()).firestore()
const as = (k) => makeActions(kvFire(dbOf(k)), EID, () => ({ uid: k, email: people[k]?.email, acct: acct(k) }))
const free = (fn) => env.withSecurityRulesDisabled((c) => fn(c.firestore()))
const at = (k, path) => doc(dbOf(k), `${ROOT}/${path}`)

const face = (name, cls = 'C305101') => ({ name, cls, photo: JPG })
const form = (vice, over = {}) => ({ ...face('測試正'), vice: acct(vice), platform: '範例政見', ...over })
const settings = (over = {}) => ({ ...defaultElection(EID), applyFrom: ago(2), applyTo: ago(-2), listDay: ago(-3), voteDay: ago(-20), reportFrom: ago(-24), reportTo: ago(-30), classes: ['C305101', 'C305102'], ...over })
/** 直接改時間（正式站是時間自己走） */
const setE = (d) => free((db) => updateDoc(doc(db, ROOT), d))
const closeApply = () => setE({ applyFrom: ago(48), applyTo: ago(24) })
const openReport = () => setE({ applyFrom: ago(48), applyTo: ago(24), reportFrom: ago(1), reportTo: ago(-5), voteDay: ago(1) })
const election = () => as('officer').election()

async function join(l, v, over) {
  await as(l).savePair(null, form(v, over))
  const { invites } = await as(v).mine()
  await as(v).accept(invites.find((p) => p.id === acct(l)), face('測試副', 'C305102'))
}
async function publishTwo() {
  await join('lead', 'vice')
  await join('lead2', 'vice2', { name: '測試正二' })
  const boss = as('officer')
  let o = await boss.office()
  for (const p of o.pairs) await boss.review(p, 'ok')
  await closeApply()
  o = await boss.office()
  await boss.publishList(o.e, o.pairs, false)
  await boss.setReporter('C305101', acct('rep'))
  await boss.setReporter('C305102', acct('rep2'))
}
const COUNT = { size: 36, cast: 35, invalid: 1, votes: [20, 14], note: '' }

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-tcivs-cse', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(() => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await free(async (db) => {
    for (const [uid, p] of Object.entries(people)) {
      await setDoc(doc(db, 'users', uid), { email: p.email, displayName: uid, role: p.role ?? 'student', createdAt: ago(9999), ...(p.perms ? { perms: p.perms } : {}) })
    }
  })
  await as('officer').saveElection(true, settings())
})

describe('選舉：走完整場', () => {
  it('登記 → 同意 → 審核 → 公布 → 回報 → 核准 → 公布結果 → 清資料', async () => {
    await publishTwo()
    // 公布後同學看得到，訪客看不到（預設只給校內）
    const seen = await as('second').published(await as('second').election())
    expect(seen.list.map((c) => c.no)).toEqual([1, 2])
    await assertFails(getDocs(collection(dbOf(null), `${ROOT}/list`)))

    await openReport()
    await as('rep').sendReport('C305101', null, COUNT, [JPG])
    await as('rep2').sendReport('C305102', null, { ...COUNT, votes: [15, 19] }, [JPG, JPG])
    const boss = as('admin')
    let o = await boss.office()
    expect(o.reports.length).toBe(2)
    expect(await boss.shots('C305102', 1, 2)).toEqual([JPG, JPG])
    for (const r of o.reports) await boss.checkReport(r, true)
    o = await boss.office()
    await boss.publishResult(o.e, o.reports, 1, '')

    const pub = await as('second').published(await as('second').election())
    expect(pub.result.elected).toBe(1)
    expect(totals(o.e, pub.result.classes).votes).toEqual([35, 33])

    await boss.cleanup()
    o = await boss.office()
    expect(o.pairs).toEqual([])
    expect(o.reporters).toEqual([])
    expect(o.list.map((c) => c.lead.photo + c.vice.photo)).toEqual(['', ''])
    expect(o.list[0].lead.name).toBe('測試正')
    expect(await boss.shots('C305101', 1, 1)).toEqual([''])
    expect(o.log.length).toBeGreaterThan(6)
  })

  it('收回結果 → 退回一班 → 更正 → 重新公布', async () => {
    await publishTwo()
    await openReport()
    await as('rep').sendReport('C305101', null, COUNT, [JPG])
    await as('rep2').sendReport('C305102', null, COUNT, [JPG])
    const boss = as('officer')
    let o = await boss.office()
    for (const r of o.reports) await boss.checkReport(r, true)
    o = await boss.office()
    await boss.publishResult(o.e, o.reports, 1, '')
    await assertFails(boss.checkReport(o.reports[0], false, '公布後不能退'))
    await boss.unpublishResult()
    await assertFails(getDoc(at('second', 'docs/result')))
    await boss.checkReport(o.reports[0], false, '1 號多算一票')
    await setE({ reportTo: ago(0.5) }) // 回報時間過了，被退回的還是能改
    const { report } = await as('rep').myReport()
    await as('rep').sendReport('C305101', report, { ...COUNT, votes: [19, 15] }, [JPG])
    o = await boss.office()
    await assertFails(boss.publishResult(o.e, o.reports, 1, '')) // 還沒核准
    await boss.checkReport(o.reports[0], true)
    o = await boss.office()
    await boss.publishResult(o.e, o.reports, 1, '')
    expect((await as('rep').history('C305101')).map((h) => h.ver)).toEqual([2, 1])
  })
})

describe('選舉：登記參選', () => {
  it('沒公布前，登記內容只有自己、被找的搭檔和有權限的科幹看得到', async () => {
    await as('lead').savePair(null, form('vice'))
    const path = `pairs/${acct('lead')}`
    await assertSucceeds(getDoc(at('lead', path)))
    await assertSucceeds(getDoc(at('vice', path)))
    await assertSucceeds(getDoc(at('officer', path)))
    for (const k of ['lead2', 'second', 'rep', 'limited', null]) await assertFails(getDoc(at(k, path)))
    await assertFails(getDocs(collection(dbOf('second'), `${ROOT}/pairs`)))
    await assertFails(getDocs(collection(dbOf('limited'), `${ROOT}/pairs`)))
  })

  it('二年級、其他科不能登記，也不能找他們當搭檔；搭檔不能是自己', async () => {
    await assertFails(as('second').savePair(null, form('vice')))
    await assertFails(as('other').savePair(null, form('vice')))
    await assertFails(as('lead').savePair(null, form('second')))
    await assertFails(as('lead').savePair(null, form('lead')))
  })

  it('不能替別人登記，不能自己寫審核通過或搭檔已同意', async () => {
    const good = { ...form('vice'), viceOk: false, viceName: '', viceCls: '', vicePhoto: '', status: 'new', note: '', no: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    await assertFails(setDoc(at('lead', `pairs/${acct('lead2')}`), good))
    await assertFails(setDoc(at('lead', `pairs/${acct('lead')}`), { ...good, status: 'ok' }))
    await assertFails(setDoc(at('lead', `pairs/${acct('lead')}`), { ...good, viceOk: true, viceName: '測試副', viceCls: 'C305102', vicePhoto: JPG }))
    await assertSucceeds(setDoc(at('lead', `pairs/${acct('lead')}`), good))
    await assertFails(updateDoc(at('lead', `pairs/${acct('lead')}`), { status: 'ok', updatedAt: serverTimestamp() }))
  })

  it('一個人只能在一組：同意當搭檔後不能自己登記，也不能再同意別組；自己登記了不能當別人的搭檔', async () => {
    await join('lead', 'vice')
    await assertFails(as('vice').savePair(null, form('vice2')))
    await as('lead2').savePair(null, form('vice'))
    const { invites } = await as('vice').mine()
    await assertFails(as('vice').accept(invites.find((p) => p.id === acct('lead2')), face('測試副')))
    await as('vice2').savePair(null, form('lead'))
    const mine = await as('lead').mine()
    await assertFails(as('lead').accept(mine.invites[0], face('測試正')))
  })

  it('換搭檔：舊搭檔的資料會拿掉、新搭檔要重新同意；搭檔可以退出；可以撤回', async () => {
    await join('lead', 'vice')
    let { pair } = await as('lead').mine()
    await as('lead').savePair(pair, form('vice2'))
    pair = (await as('lead').mine()).pair
    expect([pair.viceOk, pair.viceName, pair.vicePhoto]).toEqual([false, '', ''])
    expect((await as('vice').mine()).seat).toBe(null)
    await as('vice2').accept(pair, face('測試副二'))
    pair = (await as('vice2').mine()).invites[0]
    await as('vice2').decline(pair)
    pair = (await as('lead').mine()).pair
    expect(pair.vice).toBe('')
    await as('lead').savePair(pair, form('vice'))
    await as('vice').accept((await as('vice').mine()).invites[0], face('測試副'))
    await as('lead').withdraw((await as('lead').mine()).pair)
    expect((await as('lead').mine()).pair).toBe(null)
    expect((await as('vice').mine()).seat).toBe(null)
  })

  it('審核過又改內容，會變回待審；搭檔沒同意不能審核通過', async () => {
    await as('lead').savePair(null, form('vice'))
    let o = await as('officer').office()
    await assertFails(as('officer').review(o.pairs[0], 'ok'))
    await as('vice').accept(o.pairs[0], face('測試副'))
    o = await as('officer').office()
    await as('officer').review(o.pairs[0], 'ok')
    await as('lead').savePair((await as('lead').mine()).pair, form('vice', { platform: '改過的政見' }))
    expect((await as('lead').mine()).pair.status).toBe('new')
  })

  it('開始前、截止後不能登記、不能改、不能撤回；科學會請補件的可以改', async () => {
    await setE({ applyFrom: ago(-1) })
    await assertFails(as('lead').savePair(null, form('vice')))
    await setE({ applyFrom: ago(2) })
    await join('lead', 'vice')
    await closeApply()
    let { pair } = await as('lead').mine()
    await assertFails(as('lead').savePair(pair, form('vice', { platform: '截止後偷改' })))
    await assertFails(as('lead').withdraw(pair))
    await assertFails(as('lead2').savePair(null, form('vice2')))
    await as('officer').review(pair, 'fix', '照片太暗')
    pair = (await as('lead').mine()).pair
    await as('lead').savePair(pair, form('vice', { platform: '補好了' }))
    await assertFails(as('lead').savePair((await as('lead').mine()).pair, form('vice', { platform: '補完又改' })))
  })

  it('科幹不能改登記的內容，審核一定要留紀錄', async () => {
    await join('lead', 'vice')
    const path = `pairs/${acct('lead')}`
    await assertFails(updateDoc(at('officer', path), { platform: '科幹改的' }))
    await assertFails(updateDoc(at('officer', path), { status: 'ok', checkedBy: 'officer', checkedAt: serverTimestamp() }))
    await assertFails(updateDoc(at('officer', path), { status: 'ok', checkedBy: 'officer', checkedAt: serverTimestamp(), log: 'nothing' }))
  })
})

describe('選舉：科幹自己參選', () => {
  it('登記後看不到別組、票數、紀錄，也不能審核和公布', async () => {
    await join('lead', 'vice')
    await assertSucceeds(getDoc(at('candidateOfficer', `pairs/${acct('lead')}`)))
    await as('candidateOfficer').savePair(null, form('vice2'))
    await assertFails(getDoc(at('candidateOfficer', `pairs/${acct('lead')}`)))
    await assertFails(as('candidateOfficer').office())
    await assertFails(getDocs(collection(dbOf('candidateOfficer'), `${ROOT}/log`)))
    const { pairs } = await as('officer').office()
    await assertFails(as('candidateOfficer').review(pairs[0], 'out'))
    await assertFails(as('candidateOfficer').setReporter('C305101', acct('rep')))
  })
})

describe('選舉：公布', () => {
  it('簡章草稿、候選人、結果公布前直接讀也讀不到', async () => {
    const boss = as('officer')
    await boss.saveBrief(await election(), { text: '草稿', link: '' }, false)
    await assertFails(getDoc(at('second', 'docs/brief')))
    await assertFails(getDoc(at('second', 'docs/result')))
    await assertFails(getDoc(at('second', 'list/1')))
    await boss.saveBrief(await election(), { text: '簡章', link: '' }, true)
    await assertSucceeds(getDoc(at(null, 'docs/brief')))
    await boss.saveBrief(await election(), { text: '簡章', link: '' }, false)
    await assertFails(getDoc(at(null, 'docs/brief')))
  })

  it('沒有權限的科幹和同學不能改設定、公布', async () => {
    for (const k of ['limited', 'second', 'lead']) {
      await assertFails(as(k).saveElection(false, settings()))
      await assertFails(as(k).saveBrief(await election(), { text: 'x', link: '' }, true))
      await assertFails(updateDoc(doc(dbOf(k), ROOT), { resultOut: true }))
    }
  })

  it('設成所有人都能看，訪客就看得到候選人', async () => {
    await publishTwo()
    await setE({ audience: 'public' })
    await assertSucceeds(getDocs(collection(dbOf(null), `${ROOT}/list`)))
  })

  it('開始回報後不能收回名單、不能換號次', async () => {
    await publishTwo()
    await openReport()
    const o = await as('officer').office()
    await assertFails(as('officer').unpublishList())
    await assertFails(as('officer').publishList(o.e, [...o.pairs].reverse(), false))
  })

  it('只有一組時可以投同意／不同意', async () => {
    await join('lead', 'vice')
    const boss = as('officer')
    await boss.review((await boss.office()).pairs[0], 'ok')
    const o = await boss.office()
    await boss.publishList(o.e, o.pairs, true)
    await boss.setReporter('C305101', acct('rep'))
    await openReport()
    await assertFails(as('rep').sendReport('C305101', null, { ...COUNT, votes: [34] }, [JPG]))
    await as('rep').sendReport('C305101', null, { ...COUNT, votes: [30, 4] }, [JPG])
  })
})

describe('選舉：回報票數', () => {
  beforeEach(async () => {
    await publishTwo()
    await openReport()
  })

  it('只有指定的人能回報自己那一班', async () => {
    await assertFails(as('second').sendReport('C305101', null, COUNT, [JPG]))
    await assertFails(as('rep').sendReport('C305102', null, COUNT, [JPG]))
    await assertFails(as('officer').sendReport('C305101', null, COUNT, [JPG]))
    await as('rep').sendReport('C305101', null, COUNT, [JPG])
    for (const k of ['rep2', 'second', 'lead', 'limited', null]) {
      await assertFails(getDoc(at(k, 'reports/C305101')))
      await assertFails(getDoc(at(k, 'reports/C305101/shots/1-0')))
      await assertFails(getDoc(at(k, 'reports/C305101/history/1')))
    }
  })

  it('加起來不對、投票比全班多、負的、沒照片都送不出去', async () => {
    const send = (over, photos = [JPG]) => as('rep').sendReport('C305101', null, { ...COUNT, ...over }, photos)
    await assertFails(send({ votes: [21, 14] }))
    await assertFails(send({ size: 30 }))
    await assertFails(send({ votes: [36, -2] }))
    await assertFails(send({ votes: [34] }))
    await assertFails(send({}, []))
    await assertSucceeds(send({}))
  })

  it('時間還沒到、過了都不能回報', async () => {
    await setE({ reportFrom: ago(-1) })
    await assertFails(as('rep').sendReport('C305101', null, COUNT, [JPG]))
    await setE({ reportFrom: ago(5), reportTo: ago(1) })
    await assertFails(as('rep').sendReport('C305101', null, COUNT, [JPG]))
  })

  it('科幹不能改票數；核准要是看到的那一版；核准後班長不能再改', async () => {
    await as('rep').sendReport('C305101', null, COUNT, [JPG])
    const old = (await as('officer').office()).reports[0]
    await as('rep').sendReport('C305101', old, { ...COUNT, votes: [19, 15] }, [JPG])
    await assertFails(as('officer').checkReport(old, true))
    await assertFails(updateDoc(at('officer', 'reports/C305101'), { votes: [34, 0] }))
    const now = (await as('officer').office()).reports[0]
    await as('officer').checkReport(now, true)
    await assertFails(as('rep').sendReport('C305101', now, COUNT, [JPG]))
    await assertFails(deleteDoc(at('officer', 'reports/C305101')))
    await assertFails(deleteDoc(at('officer', 'reports/C305101/shots/1-0')))
  })

  it('不能核准自己回報的；參選的人不能回報', async () => {
    await free((db) => updateDoc(doc(db, 'users', 'rep'), { role: 'officer' }))
    await as('rep').sendReport('C305101', null, COUNT, [JPG])
    await assertFails(as('rep').checkReport((await as('rep').office()).reports[0], true))
    await as('officer').setReporter('C305102', acct('lead'), acct('rep2'))
    await assertFails(as('lead').sendReport('C305102', null, COUNT, [JPG]))
  })

  it('沒有全部核准、或數字跟核准的不一樣，都公布不出去', async () => {
    await as('rep').sendReport('C305101', null, COUNT, [JPG])
    await as('rep2').sendReport('C305102', null, COUNT, [JPG])
    const boss = as('officer')
    let o = await boss.office()
    await boss.checkReport(o.reports[0], true)
    o = await boss.office()
    await assertFails(boss.publishResult(o.e, o.reports, 1, ''))
    await boss.checkReport(o.reports[1], true)
    o = await boss.office()
    await assertFails(boss.publishResult(o.e, o.reports.map((r) => ({ ...r, votes: [0, 34] })), 2, ''))
    await assertFails(as('officer').cleanup()) // 還沒公布不能清
    await boss.publishResult(o.e, o.reports, 0, '同票，照簡章補選')
  })

  it('紀錄不能改、不能刪、不能用別人的名字寫', async () => {
    const { log } = await as('officer').office()
    await assertFails(updateDoc(at('admin', `log/${log[0].id}`), { what: '改掉' }))
    await assertFails(deleteDoc(at('admin', `log/${log[0].id}`)))
    await assertFails(setDoc(at('officer', 'log/fake'), { what: 'x', who: people.admin.email, by: 'admin', at: serverTimestamp() }))
  })
})

describe('選舉：滿四個班、名單最多的時候規則查得完', () => {
  it('四個班都核准後公布得出去', async () => {
    await setE({ classes: ['C305101', 'C305102', 'C305201', 'C305202'] })
    await publishTwo()
    const boss = as('officer')
    const reps = { C305201: 'second', C305202: 'other' }
    await free((db) => setDoc(doc(db, `${ROOT}/reporters/${acct('other')}`), { cls: 'C305202' }))
    await boss.setReporter('C305201', acct('second'))
    await openReport()
    await as('rep').sendReport('C305101', null, COUNT, [JPG])
    await as('rep2').sendReport('C305102', null, COUNT, [JPG])
    for (const [cls, k] of Object.entries(reps)) await as(k).sendReport(cls, null, COUNT, [JPG, JPG, JPG])
    for (const r of (await boss.office()).reports) await boss.checkReport(r, true)
    const o = await boss.office()
    await boss.publishResult(o.e, o.reports, 1, '')
    expect((await as('second').published(await as('second').election())).result.elected).toBe(1)
  })
})

describe('選舉：階段和票數', () => {
  const e = defaultElection(EID)
  it('照日期走', () => {
    expect(stageOf(e, tw(2027, 3, 31, 23, 59))).toBe('soon')
    expect(stageOf(e, tw(2027, 4, 1))).toBe('apply')
    expect(stageOf(e, tw(2027, 4, 16, 23, 59))).toBe('apply')
    expect(stageOf(e, tw(2027, 4, 17))).toBe('review')
    expect(headline(e, tw(2027, 4, 8, 12))).toBe('登記參選到 4/16（五），還有 8 天')
    expect(headline(e, tw(2027, 4, 16, 8))).toBe('登記參選今天截止')
    expect(e.entries).toEqual(['5'])
  })
  it('票數檢查和同票', () => {
    expect(countProblem(COUNT, 2)).toBe('')
    expect(countProblem({ ...COUNT, votes: [20, 13] }, 2)).toBe('還少 1 票，跟黑板再對一次')
    expect(countProblem({ ...COUNT, votes: [20, 15] }, 2)).toBe('多了 1 票，跟黑板再對一次')
    const t = totals({ ...e, pairs: 2 }, { C305101: { ...COUNT, votes: [17, 17] } })
    expect([t.tie, t.done, t.all]).toEqual([true, 1, 4])
  })
})
