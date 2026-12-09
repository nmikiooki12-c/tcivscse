// 在「本機」Emulator 建立幾個測試帳號，方便測試登入和後台。
// 只會連 127.0.0.1 的 emulator（專案 demo-tcivs-cse），不會碰到正式資料，這些帳號在正式站不存在。
//
// 用法：先開 emulator（npm run emulators），再執行
//   npm run emu:accounts
// 之後在 emulator 模式的網站按「登入」，Google 登入視窗會列出這些帳號，點一下就登入。
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'

const AUTH = 'http://127.0.0.1:9099'
const PROJECT = 'demo-tcivs-cse'

export const TEST_ACCOUNTS = [
  { email: 'admin@tcivs.tc.edu.tw', name: '測試管理員', role: 'admin' },
  { email: 'officer@tcivs.tc.edu.tw', name: '測試科幹', role: 'officer' },
  { email: 'student@tcivs.tc.edu.tw', name: '測試學生', role: 'student' },
  // 校外帳號：登入後應該馬上被登出，用來測試網域限制，所以不建立 users 文件
  { email: 'outsider@gmail.com', name: '校外帳號', role: null }
]

// Auth Emulator 接受沒有簽章的 Google id_token，用它建立「用 Google 登入」的帳號
async function ensureGoogleAccount({ email, name }) {
  const idToken = JSON.stringify({ sub: `test-${email}`, email, email_verified: true, name })
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com`,
      requestUri: 'http://localhost',
      returnSecureToken: true
    })
  })
  if (!res.ok) throw new Error(`建立 ${email} 失敗：${await res.text()}`)
  return (await res.json()).localId
}

try {
  await fetch(`${AUTH}/`)
} catch {
  console.error('連不到 Auth Emulator（127.0.0.1:9099）。請先執行 npm run emulators')
  process.exit(1)
}

const env = await initializeTestEnvironment({ projectId: PROJECT, firestore: { host: '127.0.0.1', port: 8080 } })
for (const acc of TEST_ACCOUNTS) {
  const uid = await ensureGoogleAccount(acc)
  if (acc.role) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const ref = ctx.firestore().collection('users').doc(uid)
      const snap = await ref.get()
      await ref.set(
        {
          email: acc.email,
          displayName: acc.name,
          role: acc.role,
          ...(snap.exists ? {} : { createdAt: new Date() })
        },
        { merge: true }
      )
    })
  }
  console.log(`${acc.email.padEnd(26)} ${acc.role ?? '（校外，應該被擋）'}`)
}
await env.cleanup()
console.log('\n完成。在網站按「登入」，從 Google 登入視窗點選上面的帳號即可。')
