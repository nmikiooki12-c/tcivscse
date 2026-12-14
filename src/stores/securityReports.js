// 資安回報：存在 Firestore 的 securityReports（只有 admin 看得到）。
// 送出時同一批寫入 securityReportLimits/{uid}（lastAt＝伺服器時間），規則用它限制同一個帳號 10 分鐘只能送一則。
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '@/firebase'
import { useAuth } from './auth'
import { SECURITY } from '@/constants/security'

function deviceInfo() {
  const ua = navigator.userAgent
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : '其他'
  const browser = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '其他'
  return `${os}・${browser}・${window.innerWidth}×${window.innerHeight}`.slice(0, 300)
}

/** 上一次送出的時間（沒送過是 null），用來提早告訴他要等多久 */
export async function myLastSecurityReport() {
  const { state } = useAuth()
  try {
    const snap = await getDoc(doc(db, 'securityReportLimits', state.user.uid))
    return snap.exists() ? snap.data().lastAt?.toDate?.() ?? null : null
  } catch {
    return null
  }
}

export async function sendSecurityReport({ where, text }) {
  const { state } = useAuth()
  const ref = doc(collection(db, 'securityReports'))
  const batch = writeBatch(db)
  batch.set(ref, {
    uid: state.user.uid,
    email: state.user.email,
    where: String(where || '').trim().slice(0, 300),
    text: text.trim().slice(0, SECURITY.MAX_TEXT),
    device: deviceInfo(),
    status: 'open',
    createdAt: serverTimestamp()
  })
  batch.set(doc(db, 'securityReportLimits', state.user.uid), { lastAt: serverTimestamp(), reportId: ref.id })
  await batch.commit()
}

export async function listSecurityReports() {
  const snap = await getDocs(query(collection(db, 'securityReports'), orderBy('createdAt', 'desc'), limit(300)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.() ?? null }))
}
export const setSecurityReportStatus = (id, status) => updateDoc(doc(db, 'securityReports', id), { status })
export const deleteSecurityReport = (id) => deleteDoc(doc(db, 'securityReports', id))
