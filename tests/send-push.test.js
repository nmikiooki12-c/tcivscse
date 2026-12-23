// 手機推播的發送程式：Firestore 用 Emulator，FCM 用假的伺服器收
import { createServer } from 'node:http'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore'
import { isQuiet, run } from '../scripts/send-push.mjs'

const project = 'demo-tcivs-cse'
const firestore = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'}`
let env, server, fcm
let got = []
let mode = 'ok'

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: project, firestore: {} })
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const { message } = JSON.parse(raw)
      const fail = (status, error) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error }))
      if (mode === 'denied') return fail(403, { message: 'denied' })
      if (message.token === 'dead') return fail(404, { message: 'gone', details: [{ errorCode: 'UNREGISTERED' }] })
      got.push(message)
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"name":"x"}')
    })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  fcm = `http://127.0.0.1:${server.address().port}`
})
afterAll(async () => {
  server.close()
  await env.cleanup()
})

const ago = (min) => Timestamp.fromMillis(Date.now() - min * 60000)
const seed = (docs) => env.withSecurityRulesDisabled((c) => Promise.all(Object.entries(docs).map(([p, d]) => setDoc(doc(c.firestore(), p), d))))
const exists = async (p) => {
  let r
  await env.withSecurityRulesDisabled(async (c) => (r = (await getDoc(doc(c.firestore(), p))).exists()))
  return r
}
const send = () => run({ firestore, fcm, project, headers: { Authorization: 'Bearer owner' }, log: () => {} })
const tokens = () => got.map((m) => `${m.data.id}>${m.token}`).sort()

beforeEach(async () => {
  got = []
  mode = 'ok'
  await env.clearFirestore()
  await seed({
    'users/s1': { role: 'student', email: 'u410612@tcivs.tc.edu.tw' },
    'users/s1/push/d1': { token: 't-s1', at: ago(5) },
    'users/s1/push/d2': { token: 'dead', at: ago(6) },
    'users/t1': { role: 'student', email: 'linjl@tcivs.tc.edu.tw' },
    'users/t1/push/d1': { token: 't-t1', at: ago(5) },
    'users/b1': { role: 'student', email: 'u410613@tcivs.tc.edu.tw' },
    'users/b1/push/d1': { token: 't-b1', at: ago(5) },
    'access/b1': { state: 'banned' },
    'announcements/n1': { title: '期末考時間', body: '第一段\n[圖1] 第二段', createdAt: ago(3) },
    'announcements/old': { title: '舊的', body: '', createdAt: ago(60 * 24) }
  })
})

describe('手機推播', () => {
  it('新公告送給開通知的人一次；舊的、被封鎖的不送，過期的裝置刪掉', async () => {
    await send()
    expect(tokens()).toEqual(['a-n1>t-s1', 'a-n1>t-t1'])
    expect(got[0].data).toEqual({ id: 'a-n1', title: '期末考時間', body: '第一段 第二段', url: '/news/n1' })
    expect(await exists('users/s1/push/d2')).toBe(false)
    expect(await exists('users/s1/push/d1')).toBe(true)
    await send()
    expect(got.length).toBe(2)
  })

  it('後台發的通知照對象送；同一台裝置換過帳號只算最後那個人', async () => {
    await seed({
      'pushLog/a-n1': { at: ago(1) },
      'notifications/x1': { title: '老師請看', body: '', aud: ['staff'], link: '/calendar', createdAt: ago(1) },
      'notifications/x2': { title: '給你', body: '', aud: ['u:s1'], link: '', createdAt: ago(1) },
      'users/s1/push/d3': { token: 't-t1', at: ago(100) }
    })
    await send()
    expect(tokens()).toEqual(['n-x1>t-t1', 'n-x2>t-s1'])
    expect(got.find((m) => m.data.id === 'n-x1').data.url).toBe('/calendar')
  })

  it('還沒給權限時不會記成送過，之後會補送', async () => {
    mode = 'denied'
    await expect(send()).rejects.toMatchObject({ status: 403 })
    expect(await exists('pushLog/a-n1')).toBe(false)
    mode = 'ok'
    await send()
    expect(got.length).toBe(2)
  })

  it('晚上 11 點到早上 7 點不送', () => {
    const at = (h) => Date.parse(`2026-12-24T${h}:30:00+08:00`)
    expect([at('06'), at('07'), at('22'), at('23')].map(isQuiet)).toEqual([true, false, false, true])
  })
})
