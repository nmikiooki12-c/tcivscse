// 問題回報（/security 最下面的「功能回報」；內部測試期間是網站上方的「回報問題」）。存在 Firestore 的 reports，
// 規則：校內帳號才能送、只能用自己的名字；科幹以上看得到、能標成已處理；admin 能刪（firestore.rules）。
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '@/firebase'
import { useAuth } from './auth'
import { logAction, logged } from './admin'
import { compressPhoto, deleteImage, newImageId, saveImage } from '@/utils/imageDocs'

export const MAX_SHOTS = 3
/** 截圖在瀏覽器壓好（長邊 1600 的 JPEG），送出前先做，失敗就不送 */
export const prepareShot = (file) => compressPhoto(file)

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

/** shots：prepareShot 做好的 data 網址（最多 3 張）。先存回報，再一張一張存截圖 */
export async function sendReport({ kind, text, page, shots = [] }) {
  const { state } = useAuth()
  const ref = doc(collection(db, 'reports'))
  const ids = shots.slice(0, MAX_SHOTS).map(() => newImageId())
  // 同一批寫入 reportLimits/{uid}：規則用它限制同一個帳號 1 分鐘只能送一則
  const batch = writeBatch(db)
  batch.set(ref, {
    uid: state.user.uid,
    email: state.user.email,
    kind,
    text: text.trim().slice(0, 2000),
    page: String(page || '').slice(0, 300),
    device: deviceInfo(),
    status: 'open',
    createdAt: serverTimestamp(),
    shots: ids
  })
  batch.set(doc(db, 'reportLimits', state.user.uid), { lastAt: serverTimestamp(), reportId: ref.id })
  await batch.commit()
  await Promise.all(ids.map((id, i) => saveImage('reports', ref.id, 'shots', id, shots[i])))
}

export async function listReports() {
  const snap = await getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(300)))
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate?.() ?? null }))
}

export const setReportStatus = (id, status) => logged(updateDoc(doc(db, 'reports', id), { status }), 'report.status', id, status === 'done' ? '已處理' : '未處理')
export async function deleteReport(r) {
  await Promise.all((r.shots || []).map((id) => deleteImage('reports', r.id, 'shots', id)))
  await deleteDoc(doc(db, 'reports', r.id))
  logAction('report.delete', (r.text || '').slice(0, 40))
}
