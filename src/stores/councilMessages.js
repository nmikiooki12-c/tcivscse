// 「想對科學會說的話」：Firestore councilMessages，登入的校內帳號可以寫，只有科幹以上看得到。
// 不具名：訊息裡不放 uid（科幹讀得到訊息）；uid 另外存在 councilMessageOwners/{id}，只有管理員讀得到，防濫用時查得到（送出前有說）。
// 送出時同一批寫入 councilMessageLimits/{uid}，規則用它限制同一個帳號 3 分鐘只能送一則。
// 科幹的鈴鐺會列出還沒處理（status == 'open'）的留言，見 src/stores/notifications.js。
import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '@/firebase'
import { useAuth } from './auth'

export const MSG_MAX = 1000

export async function sendCouncilMessage({ text, anon }) {
  const { state } = useAuth()
  const ref = doc(collection(db, 'councilMessages'))
  const batch = writeBatch(db)
  batch.set(ref, {
    ...(anon ? {} : { uid: state.user.uid }),
    name: anon ? '' : String(state.user.displayName || '').slice(0, 40),
    anon: !!anon,
    text: text.trim().slice(0, MSG_MAX),
    status: 'open',
    createdAt: serverTimestamp()
  })
  if (anon) batch.set(doc(db, 'councilMessageOwners', ref.id), { uid: state.user.uid })
  batch.set(doc(db, 'councilMessageLimits', state.user.uid), { lastAt: serverTimestamp(), msgId: ref.id })
  await batch.commit()
}

export async function listCouncilMessages() {
  const snap = await getDocs(query(collection(db, 'councilMessages'), orderBy('createdAt', 'desc'), limit(200)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.() ?? null }))
}
export const setCouncilMessageStatus = (id, status) => updateDoc(doc(db, 'councilMessages', id), { status })
