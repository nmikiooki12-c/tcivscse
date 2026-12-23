// 後台的寫入。真正的權限和資料格式檢查都在 firestore.rules，
// 這裡只負責把表單整理成規則要求的格式。
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore'
import { db } from '@/firebase'
import { useAuth } from './auth'
import { BOARDS, boardYear } from './scores'

/** 把 Firebase 的錯誤轉成看得懂的中文 */
export function errorMessage(err) {
  console.error(err)
  if (err?.code === 'permission-denied') return '沒有權限，或資料格式不符合規定（可能你的角色剛被改掉，請重新整理）。'
  if (err?.code === 'unavailable') return '連不上資料庫，請檢查網路後再試一次。'
  return '儲存失敗，請稍後再試。'
}

// ---------- 操作紀錄（adminLogs，2026-12-19） ----------
// 後台寫入成功後順便記一筆：誰、做了什麼（action，例如 'announcement.save'）、對象（target）。
// 記不進去也不影響原本的操作；只有管理員看得到（後台「操作紀錄」）。
export function logAction(action, target = '', detail = '') {
  const user = useAuth().state.user
  if (!user) return
  addDoc(collection(db, 'adminLogs'), {
    by: user.uid,
    email: user.email,
    action,
    target: String(target ?? '').slice(0, 200),
    detail: String(detail ?? '').slice(0, 500),
    at: serverTimestamp()
  }).catch(() => {})
}
/** 等寫入成功再記，回傳原本的結果 */
export async function logged(promise, action, target = '', detail = '') {
  const result = await promise
  logAction(action, target, detail)
  return result
}

export const LOG_ACTIONS = {
  'announcement.save': '儲存公告',
  'announcement.pin': '置頂公告',
  'announcement.delete': '刪除公告',
  'event.save': '儲存行事曆',
  'event.delete': '刪除行事曆',
  'activity.save': '儲存活動紀錄',
  'activity.delete': '刪除活動紀錄',
  'control.save': '改網站開關',
  'settings.save': '改統測日期／IG',
  'officer.save': '儲存科幹',
  'officer.import': '貼上科幹名單',
  'officer.delete': '刪除科幹',
  'teacher.save': '儲存老師',
  'teacher.import': '匯入老師',
  'teacher.delete': '刪除老師',
  'content.save': '改網站內容',
  'content.reset': '網站內容恢復預設',
  'notif.send': '發通知',
  'notif.delete': '刪除通知',
  'fee.save': '儲存科費',
  'fee.delete': '刪除科費',
  'fee.import': '匯入科費帳本',
  'report.status': '改回報狀態',
  'report.delete': '刪除回報',
  'user.role': '改權限',
  'user.perms': '改科幹分頁權限',
  'user.note': '改備註',
  'user.delete': '清除帳號資料',
  'access.set': '封鎖／允許',
  'access.clear': '恢復一般狀態',
  'data.export': '匯出資料',
  'backup.restore': '從備份還原'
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
    logAction('announcement.save', data.title)
    return id
  }
  const ref = await addDoc(collection(db, 'announcements'), {
    ...data,
    createdAt: serverTimestamp(),
    authorUid: useAuth().state.user.uid
  })
  logAction('announcement.save', data.title, '新增')
  return ref.id
}

export function setAnnouncementPinned(id, pinned) {
  return logged(updateDoc(doc(db, 'announcements', id), { pinned, updatedAt: serverTimestamp() }), 'announcement.pin', id, pinned ? '置頂' : '取消置頂')
}

export function deleteAnnouncement(id, title = '') {
  return logged(deleteDoc(doc(db, 'announcements', id)), 'announcement.delete', title || id)
}

// ---------- 行事曆 ----------
// 整份覆寫（setDoc），這樣「拿掉結束日期、備註」時欄位會真的被移除
export async function saveEvent(id, form) {
  const data = { title: form.title.trim(), type: form.type, start: form.start }
  if (form.end) data.end = form.end
  if (form.note.trim()) data.note = form.note.trim()
  if (id) {
    await setDoc(doc(db, 'events', id), data)
    logAction('event.save', data.title)
    return id
  }
  const newId = (await addDoc(collection(db, 'events'), data)).id
  logAction('event.save', data.title, '新增')
  return newId
}

export function deleteEvent(id, title = '') {
  return logged(deleteDoc(doc(db, 'events', id)), 'event.delete', title || id)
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
  if (form.igUrl?.trim()) data.igUrl = form.igUrl.trim()
  return logged(setDoc(doc(db, 'activities', id), data), 'activity.save', data.title)
}

export function deleteActivity(id, title = '') {
  return logged(deleteDoc(doc(db, 'activities', id)), 'activity.delete', title || id)
}

// ---------- 網站開關（只有管理員；settings/control） ----------
export function saveControl(form) {
  const { state } = useAuth()
  const closed = [...new Set(form.closedPages)]
  return logged(
    setDoc(doc(db, 'settings', 'control'), {
      maintenance: !!form.maintenance,
      maintenanceNote: (form.maintenanceNote || '').trim().slice(0, 200),
      closedPages: closed,
      messagesOff: !!form.messagesOff,
      updatedAt: serverTimestamp(),
      updatedBy: state.user.uid
    }),
    'control.save',
    form.maintenance ? '維護模式開' : '維護模式關',
    `關閉的頁面：${closed.join('、') || '無'}；留言${form.messagesOff ? '暫停' : '開放'}`
  )
}

// ---------- 網站設定 ----------
export function saveSettings(form) {
  const data = {}
  if (form.examDate) data.examDate = form.examDate
  if (form.igUrl.trim()) data.igUrl = form.igUrl.trim()
  return logged(setDoc(doc(db, 'settings', 'site'), data), 'settings.save')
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
    logAction('officer.save', `${data.position} ${data.name}`)
    return id
  }
  const newId = (await addDoc(collection(db, 'officers'), data)).id
  logAction('officer.save', `${data.position} ${data.name}`, '新增')
  return newId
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
  if (added) {
    await batch.commit()
    logAction('officer.import', `第 ${term} 屆`, `新增 ${added} 位`)
  }
  return added
}

export function deleteOfficer(id, name = '') {
  return logged(deleteDoc(doc(db, 'officers', id)), 'officer.delete', name || id)
}

// ---------- 權限（admin） ----------
function mapUser(snap) {
  const d = snap.data()
  return {
    uid: snap.id,
    email: d.email ?? '',
    displayName: d.displayName ?? '',
    role: d.role ?? 'student',
    perms: Array.isArray(d.perms) ? d.perms : null,
    lastSeen: d.lastSeen?.toDate?.() ?? null
  }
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
export async function listAllUsers() {
  const snap = await getDocs(collection(db, 'users'))
  moveLegacyNotes(snap.docs).catch(() => {})
  return snap.docs.map(fullUser)
}
function fullUser(s) {
  const d = s.data()
  return { ...mapUser(s), photo: d.photo ?? '', googlePhoto: typeof d.googlePhoto === 'string' ? d.googlePhoto : '', classCode: d.classCode ?? '', teacher: typeof d.teacher === 'string' ? d.teacher : '', createdAt: d.createdAt?.toDate?.() ?? null }
}

// v0.82.0 上線那段時間，備註寫在 users/{uid}.adminNote（本人讀得到）。管理員打開學生名單時搬到 adminNotes、把舊欄位刪掉
async function moveLegacyNotes(docs) {
  const me = useAuth().state.user?.uid
  const legacy = docs.filter((s) => s.id !== me && typeof s.data().adminNote === 'string').slice(0, 200)
  if (!legacy.length) return
  const notes = await listAdminNotes()
  const batch = writeBatch(db)
  for (const s of legacy) {
    const note = s.data().adminNote.trim().slice(0, 300)
    if (note && !notes[s.id]) batch.set(doc(db, 'adminNotes', s.id), { note, by: me, at: serverTimestamp() })
    batch.update(s.ref, { adminNote: deleteField() })
  }
  await batch.commit()
}

/** 內測被擋的帳號（betaBlocked，被擋的人登入時記的，只有 admin 讀得到） */
export async function listBetaBlocked() {
  const snap = await getDocs(collection(db, 'betaBlocked'))
  return snap.docs.map((s) => {
    const d = s.data()
    return { uid: s.id, email: d.email ?? '', reason: d.reason ?? 'other', at: d.at?.toDate?.() ?? null }
  })
}

// ---------- 帳號封鎖／允許（access/{uid}，只有 admin；見 src/constants/access.js） ----------
export async function listAccess() {
  const snap = await getDocs(collection(db, 'access'))
  return snap.docs.map((s) => {
    const d = s.data()
    return { uid: s.id, state: d.state ?? '', email: d.email ?? '', note: d.note ?? '', at: d.at?.toDate?.() ?? null, until: d.until?.toDate?.() ?? null }
  })
}

/** state：'banned' 封鎖（不管什麼身分都不能用）、'allowed' 允許（不受內測限制）或 'teacher' 認證過的資訊科老師 */
// until：限時封鎖的到期時間（Date，只有 banned 用；沒給 = 永久）
const ACCESS_NAME = { banned: '封鎖', allowed: '允許使用', teacher: '認證老師' }
export function setAccess(uid, email, state, note = '', until = null) {
  const data = {
    state,
    email: (email || '').slice(0, 200),
    note: note.trim().slice(0, 200),
    by: useAuth().state.user.uid,
    at: serverTimestamp()
  }
  if (state === 'banned' && until) data.until = Timestamp.fromDate(until)
  const how = state === 'banned' && until ? `到 ${until.getMonth() + 1}/${until.getDate()} ${until.getHours()}:${String(until.getMinutes()).padStart(2, '0')}` : ''
  return logged(setDoc(doc(db, 'access', uid), data), 'access.set', email, [ACCESS_NAME[state] ?? state, how, data.note].filter(Boolean).join('・'))
}

/** 解封／取消允許：刪掉文件，回到一般狀態 */
export function clearAccess(uid, email = '') {
  return logged(deleteDoc(doc(db, 'access', uid)), 'access.clear', email || uid)
}

const ROLE_NAME = { student: '學生', officer: '科幹', admin: '管理員' }
export function setUserRole(uid, role, email = '') {
  return logged(updateDoc(doc(db, 'users', uid), { role }), 'user.role', email || uid, `改成${ROLE_NAME[role] ?? role}`)
}

/** 細分科幹權限：perms = null 代表全部分頁（把欄位拿掉） */
export function setUserPerms(uid, perms, email = '', text = '') {
  return logged(
    updateDoc(doc(db, 'users', uid), { perms: Array.isArray(perms) ? [...new Set(perms)] : deleteField() }),
    'user.perms',
    email || uid,
    text
  )
}

// 管理員備註放在 adminNotes/{uid}（只有管理員讀寫）。不放 users，因為本人讀得到自己的 users 文件
export function setAdminNote(uid, note, email = '') {
  const v = (note || '').trim().slice(0, 300)
  const ref = doc(db, 'adminNotes', uid)
  const write = v ? setDoc(ref, { note: v, by: useAuth().state.user.uid, at: serverTimestamp() }) : deleteDoc(ref)
  return logged(write, 'user.note', email || uid, v ? '已更新' : '已刪除')
}

/** 所有備註：uid → 文字 */
export async function listAdminNotes() {
  try {
    const snap = await getDocs(collection(db, 'adminNotes'))
    return Object.fromEntries(snap.docs.map((s) => [s.id, s.data().note ?? '']))
  } catch {
    return {}
  }
}

/** 用戶詳情：完整的 users 文件、帳號狀態、送過幾則回報 */
export async function getUserDetail(uid) {
  const [u, a, n] = await Promise.all([
    getDoc(doc(db, 'users', uid)),
    getDoc(doc(db, 'access', uid)),
    getDoc(doc(db, 'adminNotes', uid)).catch(() => null)
  ])
  const count = async (coll) => {
    try {
      return (await getCountFromServer(query(collection(db, coll), where('uid', '==', uid)))).data().count
    } catch {
      return null
    }
  }
  const [reports, security, eggs] = await Promise.all([
    count('reports'),
    count('securityReports'),
    getDocs(collection(db, 'users', uid, 'eggs'))
      .then((s) => Object.fromEntries(s.docs.map((d) => [d.id, d.data().at?.toDate?.() ?? null])))
      .catch(() => null)
  ])
  const d = u.exists() ? u.data() : null
  return {
    exists: !!d,
    termsAt: d?.termsAt?.toDate?.() ?? null,
    lastSeen: d?.lastSeen?.toDate?.() ?? null,
    createdAt: d?.createdAt?.toDate?.() ?? null,
    perms: Array.isArray(d?.perms) ? d.perms : null,
    adminNote: n?.exists() ? n.data().note ?? '' : '',
    access: a.exists() ? { ...a.data(), at: a.data().at?.toDate?.() ?? null, until: a.data().until?.toDate?.() ?? null } : null,
    reports,
    security,
    eggs
  }
}

/**
 * 清除帳號資料：彩蛋紀錄、排行榜成績、帳號狀態、內測被擋紀錄、users 文件。學校 Google 帳號不受影響，
 * 他之後再登入會重新同意條款、變回學生。回報、留言不會一起刪。
 */
export async function deleteUserData(uid, email = '') {
  const eggs = await getDocs(collection(db, 'users', uid, 'eggs'))
  const devices = await getDocs(collection(db, 'users', uid, 'push'))
  const batch = writeBatch(db)
  eggs.forEach((e) => batch.delete(e.ref))
  devices.forEach((e) => batch.delete(e.ref))
  batch.delete(doc(db, 'betaBlocked', uid))
  batch.delete(doc(db, 'adminNotes', uid))
  // 排行榜從 115 學年度開始，舊學年的也一起刪
  for (const b of BOARDS) for (let y = 115; y <= boardYear(); y++) batch.delete(doc(db, 'boards', `${b.id}-${y}`, 'scores', uid))
  batch.delete(doc(db, 'users', uid))
  await batch.commit()
  logAction('user.delete', email || uid)
}

// ---------- 批次操作（學生名單勾選多人） ----------
/** list：[{ uid, email }]；一次最多 400 人（一批寫入的上限是 500） */
export async function batchAccess(list, state, until = null) {
  const me = useAuth().state.user.uid
  const targets = list.filter((p) => p.uid !== me).slice(0, 400)
  const batch = writeBatch(db)
  for (const p of targets) {
    if (!state) batch.delete(doc(db, 'access', p.uid))
    else {
      const data = { state, email: (p.email || '').slice(0, 200), note: '', by: me, at: serverTimestamp() }
      if (state === 'banned' && until) data.until = Timestamp.fromDate(until)
      batch.set(doc(db, 'access', p.uid), data)
    }
  }
  await batch.commit()
  logAction(state ? 'access.set' : 'access.clear', `${targets.length} 人`, `批次${state ? ACCESS_NAME[state] : '恢復一般狀態'}：${targets.map((p) => p.email).join('、')}`)
  return targets.length
}

export async function batchRole(list, role) {
  const me = useAuth().state.user.uid
  const targets = list.filter((p) => p.uid !== me && !p.noAccount).slice(0, 400)
  const batch = writeBatch(db)
  targets.forEach((p) => batch.update(doc(db, 'users', p.uid), { role }))
  await batch.commit()
  logAction('user.role', `${targets.length} 人`, `批次改成${ROLE_NAME[role]}：${targets.map((p) => p.email).join('、')}`)
  return targets.length
}

// ---------- 數據（後台「數據」「操作紀錄」） ----------
export async function listAdminLogs(max = 300) {
  const snap = await getDocs(query(collection(db, 'adminLogs'), orderBy('at', 'desc'), limit(max)))
  return snap.docs.map((s) => {
    const d = s.data()
    return { id: s.id, by: d.by ?? '', email: d.email ?? '', action: d.action ?? '', target: d.target ?? '', detail: d.detail ?? '', at: d.at?.toDate?.() ?? null }
  })
}

/** 每天的瀏覽次數：[{ day: '20261219', n }] */
export async function listViews() {
  const snap = await getDocs(collection(db, 'views'))
  return snap.docs.map((s) => ({ day: s.id, n: Number(s.data().n) || 0 })).sort((a, b) => a.day.localeCompare(b.day))
}

/** 即時人數：最近 3 分鐘有回報的分頁；順便清掉一天前的舊資料 */
export async function readPresence() {
  const since = Timestamp.fromMillis(Date.now() - 3 * 60000)
  // 最多讀 1000 份：presence 訪客也能寫，避免有人灌大量假資料時後台一次讀爆
  const snap = await getDocs(query(collection(db, 'presence'), where('at', '>=', since), limit(1000)))
  const live = snap.docs.map((s) => s.data())
  cleanPresence().catch(() => {})
  // 新版網頁只有訪客寫 presence；u 是 true 的是還沒更新到新版的分頁，看得到人數、看不到是誰
  const old = live.filter((d) => d.u).length
  return { guests: live.length - old, old }
}

/**
 * 登入的人誰在線上：即時監聽最近 10 分鐘內有回報的 users，有人上線或更新才會讀那一份。回傳取消監聽的函式。
 * 「現在還在不在」由畫面算（src/utils/lastSeen.js）
 */
export function watchOnline(cb, onError) {
  const since = Timestamp.fromMillis(Date.now() - 10 * 60000)
  return onSnapshot(
    query(collection(db, 'users'), where('lastSeen', '>=', since), orderBy('lastSeen', 'desc'), limit(300)),
    (snap) => cb(snap.docs.map(fullUser)),
    onError
  )
}
async function cleanPresence() {
  const old = await getDocs(query(collection(db, 'presence'), where('at', '<', Timestamp.fromMillis(Date.now() - 86400000)), limit(400)))
  if (old.empty) return
  const batch = writeBatch(db)
  old.forEach((s) => batch.delete(s.ref))
  await batch.commit()
}

/** 數量（回報、資安回報、留言還沒處理的幾則） */
export async function countOpen(coll) {
  try {
    const [all, open] = await Promise.all([
      getCountFromServer(collection(db, coll)),
      getCountFromServer(query(collection(db, coll), where('status', '==', 'open')))
    ])
    return { all: all.data().count, open: open.data().count }
  } catch {
    return null
  }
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
    logAction('teacher.save', form.name)
    return id
  }
  const newId = (await addDoc(collection(db, 'teachers'), teacherData(form))).id
  logAction('teacher.save', form.name, '新增')
  return newId
}

export function deleteTeacher(id, name = '') {
  return logged(deleteDoc(doc(db, 'teachers', id)), 'teacher.delete', name || id)
}

/** 把預設名單（src/constants/teachers.js）一次存進 Firestore，之後就在後台改 */
export async function importTeachers(list) {
  const batch = writeBatch(db)
  for (const t of list) batch.set(doc(collection(db, 'teachers')), teacherData(t))
  await batch.commit()
  logAction('teacher.import', `${list.length} 位`)
  return list.length
}

// ---------- 網站內容 ----------
/** section：bell / links / freshman / intro；fields：該區塊的欄位（items、steps…） */
export function saveContent(section, fields) {
  const { state } = useAuth()
  return logged(
    setDoc(doc(db, 'content', section), {
      ...fields,
      updatedAt: serverTimestamp(),
      updatedBy: state.user?.uid ?? ''
    }),
    'content.save',
    section
  )
}

/** 刪掉 Firestore 裡的這個區塊，網站就回到程式裡的預設內容 */
export function resetContent(section) {
  return logged(deleteDoc(doc(db, 'content', section)), 'content.reset', section)
}

// ---------- 通知（notifications，只有 admin 能發、能刪；見 src/stores/notifications.js） ----------
export async function listNotifications() {
  const [snap, log] = await Promise.all([
    getDocs(collection(db, 'notifications')),
    getDocs(collection(db, 'pushLog')).catch(() => null) // 推播紀錄讀不到也不影響列表
  ])
  const pushed = new Map(log?.docs.map((s) => [s.id, s.data().sent]) ?? [])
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
        pushed: pushed.get(`n-${s.id}`) ?? null, // 手機推播送到幾台
        createdAt: d.createdAt?.toDate?.() ?? null
      }
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
}

/** aud：收件對象代碼（'all'、'staff'、'role:officer'、'u:{uid}'…），audLabel：給後台看的說明 */
export function sendNotification({ title, body, kind, link, aud, audLabel }) {
  return logged(
    addDoc(collection(db, 'notifications'), {
      title: title.trim().slice(0, 60),
      body: (body ?? '').trim().slice(0, 500),
      kind,
      aud: [...new Set(aud)].slice(0, 300),
      audLabel: (audLabel ?? '').slice(0, 100),
      link: (link ?? '').trim(),
      createdAt: serverTimestamp(),
      by: useAuth().state.user.uid
    }),
    'notif.send',
    title.trim().slice(0, 60),
    `對象：${audLabel ?? ''}`
  )
}

export function deleteNotification(id, title = '') {
  return logged(deleteDoc(doc(db, 'notifications', id)), 'notif.delete', title || id)
}
