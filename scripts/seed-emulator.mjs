// 把 src/data/mock.js 的示範資料寫進「本機」的 Firestore Emulator，方便測試第三階段。
// 只會連 127.0.0.1:8080 的 emulator（專案 demo-tcivs-cse），不會碰到正式資料。
//
// 用法：
//   1. 另開一個終端機跑 `npm run emulators`
//   2. `npm run seed:emu`
//   3. `npm run dev:emu`，打開網站就會看到這些資料
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { settings, events, announcements, officers } from '../src/data/mock.js'

const PROJECT_ID = 'demo-tcivs-cse'

// Firestore 不接受 undefined；null 和空字串的選填欄位直接拿掉，符合 firestore.rules 的格式
function clean(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null && v !== undefined && v !== ''))
}

const env = await initializeTestEnvironment({
  projectId: PROJECT_ID,
  firestore: { host: '127.0.0.1', port: 8080 }
})

await env.clearFirestore()

await env.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore()
  const batch = db.batch()

  batch.set(db.doc('settings/site'), clean(settings))
  for (const { id, ...e } of events) batch.set(db.doc(`events/${id}`), clean(e))
  for (const { id, ...a } of announcements) batch.set(db.doc(`announcements/${id}`), a)
  for (const { id, ...o } of officers) batch.set(db.doc(`officers/${id}`), { ...o, photo: o.photo ?? '' })

  await batch.commit()
})

await env.cleanup()

console.log(
  `已寫入 emulator：設定 1 筆、行事曆 ${events.length} 筆、公告 ${announcements.length} 筆（其中校內 ${
    announcements.filter((a) => a.audience === 'school').length
  } 筆）、科幹 ${officers.length} 筆`
)
console.log('注意：這會清空 emulator 裡原本的 Firestore 資料（包含 users）。')
