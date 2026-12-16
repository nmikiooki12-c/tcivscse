// 後台「備份」分頁用：在瀏覽器裡把整個資料庫讀出來做成備份，或從備份檔把刪掉、改壞的資料寫回去。
// 用的是管理員自己的登入，所以一切照 firestore.rules 檢查（不需要改規則，也不需要伺服器）。
// 檔案格式和加密在 backupFormat.js（每週自動備份的程式也用同一套）。
import { collection, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, Timestamp } from 'firebase/firestore'
import { db } from '@/firebase'
import { BACKUP_APP, toPlain, fromPlain } from '@/utils/backupFormat'

// 要備份的集合，和底下放圖片的子集合（id 清單記在上層文件的哪個欄位）
export const COLLECTIONS = ['announcements', 'events', 'officers', 'activities', 'teachers', 'content', 'settings', 'users']
const SUBS = { announcements: { sub: 'images', field: 'images' }, activities: { sub: 'photos', field: 'photos' } }

export const COLLECTION_LABELS = {
  announcements: '公告',
  events: '行事曆',
  officers: '科幹資料',
  activities: '活動紀錄',
  teachers: '老師',
  content: '網站內容',
  settings: '網站設定',
  users: '權限'
}
const CONTENT_LABELS = { bell: '作息時間', links: '常用連結', freshman: '新生專區', building: '資訊大樓', intro: '科系簡介', sig: '共學社群', awards: '競賽成績' }

/** 讀出整個資料庫。onProgress(讀了幾份, 目前知道的總份數) */
export async function collectBackup(onProgress = () => {}) {
  const docs = {}
  let done = 0
  let total = 0
  const pending = []
  for (const name of COLLECTIONS) {
    const snap = await getDocs(collection(db, name))
    total += snap.size
    for (const d of snap.docs) {
      const data = d.data()
      docs[`${name}/${d.id}`] = toPlain(data)
      done++
      const sub = SUBS[name]
      for (const id of sub ? (data[sub.field] ?? []) : []) {
        if (typeof id === 'string') pending.push([name, d.id, sub.sub, id])
      }
    }
    onProgress(done, total + pending.length)
  }
  total += pending.length
  // 圖片一張一份文件，一次讀 6 張
  for (let i = 0; i < pending.length; i += 6) {
    await Promise.all(
      pending.slice(i, i + 6).map(async ([name, parentId, sub, id]) => {
        const snap = await getDoc(doc(db, name, parentId, sub, id))
        if (snap.exists()) docs[`${name}/${parentId}/${sub}/${id}`] = toPlain(snap.data())
        done++
      })
    )
    onProgress(done, total)
  }
  return { app: BACKUP_APP, v: 1, createdAt: new Date().toISOString(), source: 'admin', docs }
}

/** 備份大約多大（位元組），也拿來估計資料庫用了多少空間 */
export function backupSize(backup) {
  return new Blob([JSON.stringify(backup.docs)]).size
}

// 比較兩份文件內容是否一樣（不管欄位順序；最後修改時間、修改人不算）
const IGNORE = new Set(['updatedAt', 'updatedBy'])
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .filter((k) => !IGNORE.has(k))
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

function label(name, id, d) {
  if (name === 'content') return CONTENT_LABELS[id] ?? id
  if (name === 'settings') return '統測日期、IG 連結'
  if (name === 'officers') return `${d.term ?? ''} 屆　${d.position ?? ''}　${d.name ?? ''}`
  if (name === 'users') return d.email || id
  return d.title || d.name || id
}

/**
 * 跟現在的資料庫比，列出備份裡「現在沒有了」和「內容不一樣」的資料（只看上層文件；圖片跟著上層一起還原）。
 * 使用者只比權限（role）。回傳 [{ key, name, id, label, status: 'missing' | 'changed', note }]
 */
export async function diffBackup(backup, myUid) {
  const current = {}
  for (const name of COLLECTIONS) {
    const snap = await getDocs(collection(db, name))
    for (const d of snap.docs) current[`${name}/${d.id}`] = toPlain(d.data())
  }
  const roleLabel = { student: '學生', officer: '科幹', admin: '管理員' }
  const out = []
  for (const [key, data] of Object.entries(backup.docs)) {
    const parts = key.split('/')
    if (parts.length !== 2 || !COLLECTIONS.includes(parts[0])) continue
    const [name, id] = parts
    const now = current[key]
    if (name === 'users') {
      // 使用者文件是本人登入時建立的，不能替別人建立；只能把權限改回備份時的樣子（自己的不能改）
      if (!now || id === myUid || now.role === data.role) continue
      out.push({ key, name, id, label: label(name, id, data), status: 'changed', note: `${roleLabel[now.role] ?? now.role} → ${roleLabel[data.role] ?? data.role}` })
      continue
    }
    if (!now) out.push({ key, name, id, label: label(name, id, data), status: 'missing', note: '現在沒有了' })
    else if (stable(now) !== stable(data)) out.push({ key, name, id, label: label(name, id, data), status: 'changed', note: '內容跟備份時不一樣' })
  }
  const order = (x) => COLLECTIONS.indexOf(x.name)
  return out.sort((a, b) => order(a) - order(b) || a.label.localeCompare(b.label))
}

const toFirestore = (plain) => fromPlain(plain, (date) => Timestamp.fromDate(date))

/** 把一筆資料（和它的圖片）寫回備份時的樣子。規則有些欄位要求特定的值，這裡配合規則調整 */
export async function restoreItem(backup, item, myUid) {
  const { name, id } = item
  const data = toFirestore(backup.docs[item.key])
  const ref = doc(db, name, id)

  if (name === 'users') return updateDoc(ref, { role: data.role })

  if (name === 'announcements') {
    // 規則：新建時作者一定是自己；修改時作者和建立時間不能變
    const now = await getDoc(ref)
    if (now.exists()) {
      data.authorUid = now.data().authorUid
      data.createdAt = now.data().createdAt
    } else {
      data.authorUid = myUid
    }
  }
  if (name === 'activities') {
    // 舊影片的資料沒有備份（2026-12 起不放影片），還原時不帶回來
    delete data.video
    delete data.uploadKey
    data.updatedAt = serverTimestamp()
  }
  if (name === 'content') {
    data.updatedAt = serverTimestamp()
    data.updatedBy = myUid
  }
  await setDoc(ref, data)

  // 圖片：上層文件先寫回去（登記了圖片 id），圖片才寫得進去
  const sub = SUBS[name]
  if (sub) {
    for (const imageId of data[sub.field] ?? []) {
      const img = backup.docs[`${name}/${id}/${sub.sub}/${imageId}`]
      if (img) await setDoc(doc(db, name, id, sub.sub, imageId), toFirestore(img))
    }
  }
}
