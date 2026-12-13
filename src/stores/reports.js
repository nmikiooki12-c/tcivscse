// 問題回報（內部測試期間，網站上方的「回報問題」）。存在 Firestore 的 reports，
// 規則：校內帳號才能送、只能用自己的名字；科幹以上看得到、能標成已處理；admin 能刪（firestore.rules）。
import { addDoc, collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '@/firebase'
import { useAuth } from './auth'

export const REPORT_KINDS = [
  { value: 'bug', label: '壞掉了' },
  { value: 'idea', label: '建議' },
  { value: 'other', label: '其他' }
]

// 回報時順便記下是什麼裝置、畫面多寬，比較好重現（不記 IP 之類的）
function deviceInfo() {
  const ua = navigator.userAgent
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : '其他'
  const browser = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '其他'
  const pwa = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '・主畫面 App' : ''
  const theme = document.documentElement.dataset.theme === 'dark' ? '黑底' : '白底'
  return `${os}・${browser}・${window.innerWidth}×${window.innerHeight}・${theme}${pwa}`.slice(0, 300)
}

export function sendReport({ kind, text, page }) {
  const { state } = useAuth()
  return addDoc(collection(db, 'reports'), {
    uid: state.user.uid,
    email: state.user.email,
    kind,
    text: text.trim().slice(0, 2000),
    page: String(page || '').slice(0, 300),
    device: deviceInfo(),
    status: 'open',
    createdAt: serverTimestamp()
  })
}

export async function listReports() {
  const snap = await getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(300)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.() ?? null }))
}

export const setReportStatus = (id, status) => updateDoc(doc(db, 'reports', id), { status })
export const deleteReport = (id) => deleteDoc(doc(db, 'reports', id))
