// 瀏覽次數和即時人數（2026-12-19，後台「數據」看）。只記數字，不記是誰。
// - 瀏覽次數：views/{yyyymmdd}（台灣時間）n +1；同一個分頁換頁、重新整理不重複算（sessionStorage）
// - 即時人數：presence/{sid}，sid 是這個分頁自己的亂數；畫面開著時每 5 分鐘寫一次伺服器時間，切到背景就停
// 只在正式網址記，本機和預覽網址不記。規則在 firestore.rules 的 views、presence
import { doc, setDoc, deleteDoc, increment, serverTimestamp } from 'firebase/firestore'
import { db, auth, isFirebaseReady } from '@/firebase'
import { authReady } from '@/stores/auth'

const HOSTS = ['tcivs-cse.web.app', 'tcivs-cse.firebaseapp.com']
const BEAT = 300000 // 每天免費寫入 2 萬次，開著網站一小時就寫 12 次；改這裡，src/stores/admin.js 的 readPresence 也要改

function taiwanDayKey(now = Date.now()) {
  const t = new Date(now + 8 * 3600000)
  return `${t.getUTCFullYear()}${String(t.getUTCMonth() + 1).padStart(2, '0')}${String(t.getUTCDate()).padStart(2, '0')}`
}

function sessionId() {
  let sid = ''
  try {
    sid = sessionStorage.getItem('cse-sid') || ''
  } catch {}
  if (!/^[A-Za-z0-9]{16,32}$/.test(sid)) {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    const bytes = crypto.getRandomValues(new Uint8Array(20))
    sid = Array.from(bytes, (b) => abc[b % abc.length]).join('')
    try {
      sessionStorage.setItem('cse-sid', sid)
    } catch {}
  }
  return sid
}

export function initTraffic() {
  if (!isFirebaseReady || !HOSTS.includes(location.hostname)) return
  authReady().then(start)
}

function start() {
  // 瀏覽次數：這個分頁第一次打開才算
  let counted = false
  try {
    counted = sessionStorage.getItem('cse-viewed') === '1'
    sessionStorage.setItem('cse-viewed', '1')
  } catch {}
  if (!counted) setDoc(doc(db, 'views', taiwanDayKey()), { n: increment(1) }, { merge: true }).catch(() => {})

  const ref = doc(db, 'presence', sessionId())
  let last = 0
  let timer = 0
  const beat = () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < 65000) return
    last = Date.now()
    setDoc(ref, { at: serverTimestamp(), u: !!auth.currentUser }).catch(() => {})
  }
  const loop = () => {
    clearInterval(timer)
    timer = setInterval(beat, BEAT)
  }
  beat()
  loop()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      beat()
      loop()
    } else clearInterval(timer)
  })
  // 關掉分頁：盡量把自己拿掉（拿不掉也沒關係，6 分鐘後就不算在線上）
  addEventListener('pagehide', () => {
    deleteDoc(ref).catch(() => {})
    last = 0
  })
}
