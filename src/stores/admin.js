// 後台的寫入。真正的權限和資料格式檢查都在 firestore.rules，
// 這裡只負責把表單整理成規則要求的格式。
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore'
import { db } from '@/firebase'
import { useAuth } from './auth'

/** 把 Firebase 的錯誤轉成看得懂的中文 */
export function errorMessage(err) {
  console.error(err)
  if (err?.code === 'permission-denied') return '沒有權限，或資料格式不符合規定（可能你的角色剛被改掉，請重新整理）。'
  if (err?.code === 'unavailable') return '連不上資料庫，請檢查網路後再試一次。'
  return '儲存失敗，請稍後再試。'
}

// ---------- 公告 ----------
// 規則要求：建立時 authorUid 是自己；更新時 authorUid、createdAt 不能變
export async function saveAnnouncement(id, form) {
  const data = {
    title: form.title.trim(),
    body: form.body.trim(),
    category: form.category,
    pinned: !!form.pinned,
    audience: form.audience,
    images: form.images ?? [], // 內文圖片的 id；圖片本身存在 announcements/{id}/images/{imageId}
    updatedAt: serverTimestamp()
  }
  if (id) {
    await updateDoc(doc(db, 'announcements', id), data)
    return id
  }
  const ref = await addDoc(collection(db, 'announcements'), {
    ...data,
    createdAt: serverTimestamp(),
    authorUid: useAuth().state.user.uid
  })
  return ref.id
}

export function setAnnouncementPinned(id, pinned) {
  return updateDoc(doc(db, 'announcements', id), { pinned, updatedAt: serverTimestamp() })
}

export function deleteAnnouncement(id) {
  return deleteDoc(doc(db, 'announcements', id))
}

// ---------- 行事曆 ----------
// 整份覆寫（setDoc），這樣「拿掉結束日期、備註」時欄位會真的被移除
export async function saveEvent(id, form) {
  const data = { title: form.title.trim(), type: form.type, start: form.start }
  if (form.end) data.end = form.end
  if (form.note.trim()) data.note = form.note.trim()
  if (id) {
    await setDoc(doc(db, 'events', id), data)
    return id
  }
  return (await addDoc(collection(db, 'events'), data)).id
}

export function deleteEvent(id) {
  return deleteDoc(doc(db, 'events', id))
}

// ---------- 活動紀錄 ----------
/** 新的活動紀錄先拿一個編號（上傳影片時要用，影片存在這筆紀錄底下） */
export function newActivityId() {
  return doc(collection(db, 'activities')).id
}

/**
 * 整份覆寫活動紀錄。form：{ title, date (Date), note, photo, videoUrl, video ({key,type,size,chunks} 或 null) }
 * 影片要先用 src/utils/videoChunks.js 的 uploadVideo 傳好，再把它回傳的 video 放進來。
 */
export function saveActivity(id, form) {
  const data = { title: form.title.trim(), date: form.date, updatedAt: serverTimestamp() }
  if (form.note?.trim()) data.note = form.note.trim()
  if (form.photo) data.photo = form.photo
  if (form.photos?.length) data.photos = form.photos // 照片 id；照片本身存在 activities/{id}/photos/{photoId}
  if (form.coverId) data.coverId = form.coverId
  if (form.videoUrl?.trim()) data.videoUrl = form.videoUrl.trim()
  if (form.video) data.video = form.video
  if (form.uploadKey) data.uploadKey = form.uploadKey
  return setDoc(doc(db, 'activities', id), data)
}

export function deleteActivity(id) {
  return deleteDoc(doc(db, 'activities', id))
}

// ---------- 網站設定 ----------
export function saveSettings(form) {
  const data = {}
  if (form.examDate) data.examDate = form.examDate
  if (form.igUrl.trim()) data.igUrl = form.igUrl.trim()
  return setDoc(doc(db, 'settings', 'site'), data)
}

// ---------- 科幹 ----------
export async function saveOfficer(id, form) {
  const data = {
    name: form.name.trim(),
    position: form.position.trim(),
    duty: form.duty.trim(),
    photo: form.photo.trim(),
    order: Number(form.order),
    term: String(form.term).trim(),
    postUrl: (form.postUrl ?? '').trim()
  }
  if (id) {
    await setDoc(doc(db, 'officers', id), data)
    return id
  }
  return (await addDoc(collection(db, 'officers'), data)).id
}

/** 一次新增很多位（後台「貼上名單」）。同一屆已經有同名同職位的會略過，回傳實際新增幾位 */
export async function addOfficers(list, term, existing = []) {
  const have = new Set(existing.filter((o) => o.term === term).map((o) => `${o.position}|${o.name}`))
  const batch = writeBatch(db)
  let added = 0
  for (const o of list) {
    if (have.has(`${o.position}|${o.name}`)) continue
    batch.set(doc(collection(db, 'officers')), {
      name: o.name.trim(),
      position: o.position.trim(),
      duty: (o.duty ?? '').trim(),
      photo: '',
      order: Number(o.order),
      term,
      postUrl: (o.postUrl ?? '').trim()
    })
    added++
  }
  if (added) await batch.commit()
  return added
}

export function deleteOfficer(id) {
  return deleteDoc(doc(db, 'officers', id))
}

// ---------- 權限（admin） ----------
function mapUser(snap) {
  const d = snap.data()
  return { uid: snap.id, email: d.email ?? '', displayName: d.displayName ?? '', role: d.role ?? 'student' }
}

/** 用 email 找使用者（完全相同才找得到；Google 的 email 都是小寫） */
export async function findUserByEmail(email) {
  const snap = await getDocs(query(collection(db, 'users'), where('email', '==', email.trim().toLowerCase())))
  return snap.docs.map(mapUser)
}

/** 目前所有科幹和管理員 */
export async function listStaff() {
  const snap = await getDocs(query(collection(db, 'users'), where('role', 'in', ['officer', 'admin'])))
  return snap.docs.map(mapUser).sort((a, b) => a.email.localeCompare(b.email))
}

/** 後台「學生名單」：所有登入過的人（規則只允許 admin 列出） */
// 截圖用（只在預覽網址的 ?demo=admin）：假的名單
const DEMO = /^tcivs-cse--/.test(location.hostname) && new URLSearchParams(location.search).get('demo') === 'admin'
const day = (d) => new Date(`2026-12-${String(d).padStart(2, '0')}T09:00:00+08:00`)
const demoUser = (uid, email, displayName, extra = {}) => ({ uid, email, displayName, role: 'student', photo: '', classCode: '', teacher: '', createdAt: day(10), ...extra })
const DEMO_USERS = [
  demoUser('d1', 'u310601@tcivs.tc.edu.tw', '王小明', { createdAt: day(8) }),
  demoUser('d2', 'u310715@tcivs.tc.edu.tw', '陳怡君', { role: 'officer', createdAt: day(5) }),
  demoUser('d3', 'u410603@tcivs.tc.edu.tw', '林子晴', { createdAt: day(12) }),
  demoUser('d4', 'u410722@tcivs.tc.edu.tw', '張家豪', { createdAt: day(13) }),
  demoUser('d5', 'u510608@tcivs.tc.edu.tw', '黃柏翰', { createdAt: day(14) }),
  demoUser('d6', 'chenteacher@tcivs.tc.edu.tw', '陳老師', { teacher: '陳', createdAt: day(14) }),
  demoUser('d7', 'u410112@tcivs.tc.edu.tw', '李同學', { createdAt: day(11) })
]
const DEMO_BLOCKED = [
  { uid: 'd7', email: 'u410112@tcivs.tc.edu.tw', reason: 'other', at: day(14) },
  { uid: 'd8', email: 'u410205@tcivs.tc.edu.tw', reason: 'other', at: day(14) }
]
let demoAccess = [{ uid: 'd4', state: 'banned', email: 'u410722@tcivs.tc.edu.tw', note: '', at: day(14) }]

export async function listAllUsers() {
  if (DEMO) return DEMO_USERS
  const snap = await getDocs(collection(db, 'users'))
  return snap.docs.map((s) => {
    const d = s.data()
    return { ...mapUser(s), photo: d.photo ?? '', classCode: d.classCode ?? '', teacher: typeof d.teacher === 'string' ? d.teacher : '', createdAt: d.createdAt?.toDate?.() ?? null }
  })
}

/** 內測被擋的帳號（betaBlocked，被擋的人登入時記的，只有 admin 讀得到） */
export async function listBetaBlocked() {
  if (DEMO) return DEMO_BLOCKED
  const snap = await getDocs(collection(db, 'betaBlocked'))
  return snap.docs.map((s) => {
    const d = s.data()
    return { uid: s.id, email: d.email ?? '', reason: d.reason ?? 'other', at: d.at?.toDate?.() ?? null }
  })
}

// ---------- 帳號封鎖／允許（access/{uid}，只有 admin；見 src/constants/access.js） ----------
export async function listAccess() {
  if (DEMO) return demoAccess
  const snap = await getDocs(collection(db, 'access'))
  return snap.docs.map((s) => {
    const d = s.data()
    return { uid: s.id, state: d.state ?? '', email: d.email ?? '', note: d.note ?? '', at: d.at?.toDate?.() ?? null }
  })
}

/** state：'banned' 封鎖（不管什麼身分都不能用）或 'allowed' 允許（不受內測限制） */
export function setAccess(uid, email, state, note = '') {
  if (DEMO) return Promise.resolve((demoAccess = [...demoAccess.filter((a) => a.uid !== uid), { uid, state, email, note, at: new Date() }]))
  return setDoc(doc(db, 'access', uid), {
    state,
    email: (email || '').slice(0, 200),
    note: note.trim().slice(0, 200),
    by: useAuth().state.user.uid,
    at: serverTimestamp()
  })
}

/** 解封／取消允許：刪掉文件，回到一般狀態 */
export function clearAccess(uid) {
  if (DEMO) return Promise.resolve((demoAccess = demoAccess.filter((a) => a.uid !== uid)))
  return deleteDoc(doc(db, 'access', uid))
}

export function setUserRole(uid, role) {
  return updateDoc(doc(db, 'users', uid), { role })
}

// ---------- 老師 ----------
function teacherData(form) {
  return {
    name: form.name.trim(),
    title: (form.title ?? '').trim(),
    education: (form.education ?? '').trim(),
    certificates: (form.certificates ?? '').trim(),
    photo: (form.photo ?? '').trim(),
    order: Number(form.order),
    retired: !!form.retired
  }
}

export async function saveTeacher(id, form) {
  if (id) {
    await setDoc(doc(db, 'teachers', id), teacherData(form))
    return id
  }
  return (await addDoc(collection(db, 'teachers'), teacherData(form))).id
}

export function deleteTeacher(id) {
  return deleteDoc(doc(db, 'teachers', id))
}

/** 把預設名單（src/constants/teachers.js）一次存進 Firestore，之後就在後台改 */
export async function importTeachers(list) {
  const batch = writeBatch(db)
  for (const t of list) batch.set(doc(collection(db, 'teachers')), teacherData(t))
  await batch.commit()
  return list.length
}

// ---------- 網站內容 ----------
/** section：bell / links / freshman / intro；fields：該區塊的欄位（items、steps…） */
export function saveContent(section, fields) {
  const { state } = useAuth()
  return setDoc(doc(db, 'content', section), {
    ...fields,
    updatedAt: serverTimestamp(),
    updatedBy: state.user?.uid ?? ''
  })
}

/** 刪掉 Firestore 裡的這個區塊，網站就回到程式裡的預設內容 */
export function resetContent(section) {
  return deleteDoc(doc(db, 'content', section))
}

// ---------- 通知（notifications，只有 admin 能發、能刪；見 src/stores/notifications.js） ----------
let demoSent = [
  { id: 'd1', title: '明天第 5、6 節改到資訊大樓 3 樓上課', body: '電腦教室冷氣維修，資訊二甲、二乙這兩節改到 3 樓 301。', kind: 'important', audLabel: '資訊二甲、資訊二乙', count: 62, link: '/calendar', createdAt: new Date(Date.now() - 1080000) },
  { id: 'd2', title: '二段考範圍已經公告', body: '各科範圍整理在公告頁，記得看自己班的。', kind: 'exam', audLabel: '全部', count: 1, link: '/news', createdAt: new Date(Date.now() - 18000000) }
]
export async function listNotifications() {
  if (DEMO) return demoSent
  const snap = await getDocs(collection(db, 'notifications'))
  return snap.docs
    .map((s) => {
      const d = s.data()
      return {
        id: s.id,
        title: d.title ?? '',
        body: d.body ?? '',
        kind: d.kind ?? 'notice',
        audLabel: d.audLabel ?? '',
        count: Array.isArray(d.aud) ? d.aud.length : 0,
        link: d.link ?? '',
        createdAt: d.createdAt?.toDate?.() ?? null
      }
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
}

/** aud：收件對象代碼（'all'、'staff'、'role:officer'、'u:{uid}'…），audLabel：給後台看的說明 */
export function sendNotification({ title, body, kind, link, aud, audLabel }) {
  if (DEMO) return Promise.resolve((demoSent = [{ id: `d${Date.now()}`, title, body, kind, audLabel, count: aud.length, link, createdAt: new Date() }, ...demoSent]))
  return addDoc(collection(db, 'notifications'), {
    title: title.trim().slice(0, 60),
    body: (body ?? '').trim().slice(0, 500),
    kind,
    aud: [...new Set(aud)].slice(0, 300),
    audLabel: (audLabel ?? '').slice(0, 100),
    link: (link ?? '').trim(),
    createdAt: serverTimestamp(),
    by: useAuth().state.user.uid
  })
}

export function deleteNotification(id) {
  if (DEMO) return Promise.resolve((demoSent = demoSent.filter((n) => n.id !== id)))
  return deleteDoc(doc(db, 'notifications', id))
}
