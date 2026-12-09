// 在「本機」Firestore Emulator 裡直接改某個人的 role，方便測試後台。
// 只會連 127.0.0.1:8080 的 emulator（專案 demo-tcivs-cse），不會碰到正式資料。
// （正式站的第一位管理員要到 Firebase Console 手動設定，見 HANDOVER.md）
//
// 用法：先用那個帳號在 emulator 模式的網站登入一次，再執行
//   npm run emu:role -- stu1@tcivs.tc.edu.tw admin
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'

const [email, role] = process.argv.slice(2)
const ROLES = ['student', 'officer', 'admin']

if (!email || !ROLES.includes(role)) {
  console.error('用法：npm run emu:role -- <email> <student|officer|admin>')
  process.exit(1)
}

const env = await initializeTestEnvironment({
  projectId: 'demo-tcivs-cse',
  firestore: { host: '127.0.0.1', port: 8080 }
})

let count = 0
await env.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore()
  const snap = await db.collection('users').where('email', '==', email.toLowerCase()).get()
  for (const d of snap.docs) {
    await d.ref.update({ role })
    count++
  }
})
await env.cleanup()

if (count) {
  console.log(`已把 ${email} 設成 ${role}`)
} else {
  console.error(`找不到 ${email}。請先用這個帳號在 emulator 模式的網站登入一次。`)
  process.exit(1)
}
