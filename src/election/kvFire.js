// 選舉資料的 Firestore 那一層（見 actions.js）。讀回來的時間一律換成 Date。
import { collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'

const back = (v) => {
  if (v && typeof v.toDate === 'function') return v.toDate()
  if (Array.isArray(v)) return v.map(back)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)]))
  return v
}
export const kvFire = (db) => ({
  now: () => serverTimestamp(),
  id: () => doc(collection(db, 'elections')).id,
  async get(path) {
    const s = await getDoc(doc(db, path))
    return s.exists() ? { ...back(s.data()), id: s.id } : null
  },
  async list(path, eq) {
    const c = collection(db, path)
    const s = await getDocs(eq ? query(c, where(eq[0], '==', eq[1])) : c)
    return s.docs.map((d) => ({ ...back(d.data()), id: d.id }))
  },
  commit(ops) {
    const batch = writeBatch(db)
    for (const [op, path, data] of ops) {
      if (op === 'set') batch.set(doc(db, path), data)
      else if (op === 'update') batch.update(doc(db, path), data)
      else batch.delete(doc(db, path))
    }
    return batch.commit()
  }
})
