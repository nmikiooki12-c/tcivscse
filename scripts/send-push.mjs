// 手機推播：看最近有沒有新公告或後台發的通知，送到開了「手機通知」的裝置。
// GitHub Actions（.github/workflows/push.yml）每 10 分鐘跑一次，不用另外裝套件、不用付費方案。
//
// 需要環境變數 SA_JSON：部署網站用的同一把服務帳號金鑰。那個服務帳號要另外有兩個角色（設定方法見 HANDOVER.md「手機推播」）：
//   Cloud Datastore 使用者（讀公告、通知、裝置代碼，記下送過的）、Firebase Cloud Messaging API 管理員（送推播）
// 還沒給權限時只留一行警告、不算失敗，免得每 10 分鐘寄一封失敗信。
//
// 每一則只送一次：送之前先建立 pushLog/{a-公告 id 或 n-通知 id}，已經有了就跳過。
import { createSign } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const WINDOW = 12 * 3600000 // 只看最近 12 小時的，半夜發的早上 7 點送
const MAX_DEVICES = 10 // 一個人最多送幾台
const HOURS = [7, 23] // 台灣時間 7:00–23:00 才送

export const isQuiet = (now) => {
  const h = new Date(now + 8 * 3600000).getUTCHours()
  return h < HOURS[0] || h >= HOURS[1]
}

/** 這個帳號收得到的對象代碼，跟 firestore.rules 的 myAudience() 一樣 */
export function audienceOf({ uid, role, email }) {
  const staff = !/^u[0-9]/i.test(email ?? '')
  return ['all', `u:${uid}`, `role:${role}`, ...(staff ? ['staff'] : [])]
}

// ---------- Firestore REST 的值 ⇄ 一般的值 ----------
function plain(v) {
  if (!v) return null
  if ('stringValue' in v) return v.stringValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('booleanValue' in v) return v.booleanValue
  if ('timestampValue' in v) return new Date(v.timestampValue)
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(plain)
  return null
}
const fields = (d) => Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, plain(v)]))
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const oneLine = (s) => String(s ?? '').replace(/\[圖\d+\]/g, '').replace(/\s+/g, ' ').trim()

export async function run({ firestore, fcm, project, headers, now = Date.now(), log = console.log }) {
  const root = `projects/${project}/databases/(default)/documents`
  async function call(url, method, body) {
    const r = await fetch(url, { method, headers: { ...headers, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
    const json = await r.json().catch(() => ({}))
    if (r.ok) return json
    const err = new Error(`${r.status} ${json.error?.message ?? json[0]?.error?.message ?? ''}`)
    err.status = r.status
    err.code = (json.error?.details ?? []).find((x) => x.errorCode)?.errorCode ?? ''
    throw err
  }
  const query = async (from, where) => {
    const rows = await call(`${firestore}/v1/${root}:runQuery`, 'POST', { structuredQuery: { from: [from], ...(where && { where }) } })
    return rows.filter((r) => r.document).map((r) => ({ path: r.document.name.slice(r.document.name.indexOf('/documents/') + 11), ...fields(r.document) }))
  }
  const getMany = async (paths) => {
    const out = new Map()
    for (let i = 0; i < paths.length; i += 100) {
      const rows = await call(`${firestore}/v1/${root}:batchGet`, 'POST', { documents: paths.slice(i, i + 100).map((p) => `${root}/${p}`) })
      for (const r of rows) if (r.found) out.set(r.found.name.slice(r.found.name.indexOf('/documents/') + 11), fields(r.found))
    }
    return out
  }

  // 1. 最近的公告和通知，拿掉送過的
  const recent = { fieldFilter: { field: { fieldPath: 'createdAt' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: new Date(now - WINDOW).toISOString() } } }
  const [news, notices] = await Promise.all([query({ collectionId: 'announcements' }, recent), query({ collectionId: 'notifications' }, recent)])
  const idOf = (d) => d.path.split('/').pop()
  const items = [
    ...news.map((d) => ({ id: `a-${idOf(d)}`, title: d.title, body: d.body, url: `/news/${idOf(d)}`, aud: ['all'], at: d.createdAt })),
    ...notices.map((d) => ({ id: `n-${idOf(d)}`, title: d.title, body: d.body, url: d.link || '/', aud: d.aud ?? [], at: d.createdAt }))
  ].sort((a, b) => a.at - b.at)
  const done = items.length ? await getMany(items.map((i) => `pushLog/${i.id}`)) : new Map()
  const todo = items.filter((i) => !done.has(`pushLog/${i.id}`))
  if (!todo.length) return log('沒有新的公告或通知')

  // 2. 誰開了手機通知。同一台裝置換過帳號時只算最後那個人；被封鎖或帳號已清除的不送
  const byToken = new Map()
  for (const d of await query({ collectionId: 'push', allDescendants: true })) {
    const old = byToken.get(d.token)
    if (d.token && (!old || old.at < d.at)) byToken.set(d.token, { path: d.path, token: d.token, at: d.at, uid: d.path.split('/')[1] })
  }
  const uids = [...new Set([...byToken.values()].map((d) => d.uid))]
  const people = await getMany(uids.flatMap((u) => [`users/${u}`, `access/${u}`]))
  const devices = []
  for (const uid of uids) {
    const user = people.get(`users/${uid}`)
    const access = people.get(`access/${uid}`)
    if (!user || (access?.state === 'banned' && !(access.until && access.until.getTime() <= now))) continue
    const keys = audienceOf({ uid, role: user.role, email: user.email })
    const mine = [...byToken.values()].filter((d) => d.uid === uid).sort((a, b) => b.at - a.at).slice(0, MAX_DEVICES)
    devices.push(...mine.map((d) => ({ ...d, keys })))
  }

  // 3. 一則一則送
  const dead = new Set()
  for (const item of todo) {
    const logUrl = `${firestore}/v1/${root}/pushLog/${item.id}`
    try {
      await call(`${logUrl}?currentDocument.exists=false`, 'PATCH', { fields: { at: { timestampValue: new Date(now).toISOString() } } })
    } catch (err) {
      if (err.status === 409 || err.status === 400) continue // 別的一次執行已經在送了
      throw err
    }
    const targets = devices.filter((d) => !dead.has(d.token) && item.aud.some((k) => d.keys.includes(k)))
    let sent = 0
    let failure = null
    for (let i = 0; i < targets.length; i += 20) {
      await Promise.all(
        targets.slice(i, i + 20).map(async (d) => {
          const data = { id: item.id, title: clip(oneLine(item.title), 60), body: clip(oneLine(item.body), 90), url: item.url }
          try {
            await call(`${fcm}/v1/projects/${project}/messages:send`, 'POST', {
              message: { token: d.token, data, webpush: { headers: { TTL: '43200', Urgency: 'high' } } }
            })
            sent++
          } catch (err) {
            // 裝置已經移除或代碼過期：刪掉，之後不再送
            if (err.code === 'UNREGISTERED' || err.status === 404 || (err.status === 400 && /registration token/i.test(err.message))) {
              dead.add(d.token)
              await call(`${firestore}/v1/${root}/${d.path}`, 'DELETE').catch(() => {})
            } else failure = err
          }
        })
      )
    }
    if (failure && !sent) {
      await call(logUrl, 'DELETE').catch(() => {}) // 一台都沒送到（例如還沒給權限）：下次再試
      throw failure
    }
    await call(logUrl, 'PATCH', { fields: { at: { timestampValue: new Date(now).toISOString() }, sent: { integerValue: String(sent) } } })
    log(`送出 ${item.id}：${sent} 台裝置${failure ? `，有些沒送到（${failure.message}）` : ''}`)
  }
}

async function accessToken(sa) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const iat = Math.floor(Date.now() / 1000)
  const scope = 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging'
  const head = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 600 })}`
  const assertion = `${head}.${createSign('RSA-SHA256').update(head).sign(sa.private_key, 'base64url')}`
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  })
  if (!r.ok) throw new Error(`拿不到 Google 的存取權杖（${r.status}）`)
  return (await r.json()).access_token
}

async function main() {
  if (isQuiet(Date.now())) return console.log('晚上 11 點到早上 7 點不送')
  if (!process.env.SA_JSON) return console.log('::warning::沒有設定服務帳號金鑰，這次沒有送')
  const sa = JSON.parse(process.env.SA_JSON)
  try {
    await run({
      firestore: 'https://firestore.googleapis.com',
      fcm: 'https://fcm.googleapis.com',
      project: sa.project_id,
      headers: { Authorization: `Bearer ${await accessToken(sa)}` }
    })
  } catch (err) {
    if (err.status !== 403) throw err
    console.log(`::warning::服務帳號還沒有權限，這次沒有送（設定方法見 HANDOVER.md「手機推播」）：${err.message}`)
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`推播失敗：${err.message}`)
    process.exit(1)
  })
}
