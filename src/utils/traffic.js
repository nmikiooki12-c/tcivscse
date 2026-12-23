// 瀏覽次數、即時人數、最後上線（2026-12-19，後台「數據」看）。
// - 瀏覽次數：views/{yyyymmdd}（台灣時間）n +1；同一個分頁換頁、重新整理不重複算（sessionStorage）
// - 畫面開著時每 2 分鐘寫一次伺服器時間，切到背景就停，要離開的時候再補最後一次：
//     訪客寫 presence/{sid}（sid 是這個分頁自己的亂數，不記是誰）
//     登入的人寫自己的 users/{uid}.lastSeen：後台的在線名單和「最後上線」用同一個時間，所以是準的；
//     兩種只寫一種，寫入次數跟以前一樣（以前登入的人也寫 presence，lastSeen 則是 6 小時才更新一次）
// 只在正式網址記，本機和預覽網址不記。規則在 firestore.rules 的 views、presence、users
import { watch } from 'vue'
import { doc, setDoc, updateDoc, deleteDoc, increment, serverTimestamp } from 'firebase/firestore'
import { db, auth, isFirebaseReady } from '@/firebase'
import { authReady, useAuth } from '@/stores/auth'

const HOSTS = ['tcivs-cse.web.app', 'tcivs-cse.firebaseapp.com']
const BEAT = 120000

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
  const { state } = useAuth()
  let last = 0
  let as = null // 上次用什麼身分寫：'guest' 或 uid
  let timer = 0
  const write = () => {
    const uid = auth.currentUser?.uid
    if (uid && !state.user) return // 登入到一半（還沒讀到自己的資料）
    if (uid && (state.needsTerms || state.termsUpdate)) return // 還沒同意現在這一版條款：先不記
    last = Date.now()
    if (uid) {
      if (as === 'guest') deleteDoc(ref).catch(() => {}) // 剛登入：不要同時算成訪客
      updateDoc(doc(db, 'users', uid), { lastSeen: serverTimestamp() }).catch(() => {})
    } else setDoc(ref, { at: serverTimestamp(), u: false }).catch(() => {})
    as = uid || 'guest'
  }
  const beat = () => {
    if (document.visibilityState === 'visible' && Date.now() - last >= 65000) write()
  }
  // 剛登入、剛同意條款：馬上算，不等下一輪
  watch(
    () => !!state.user && !state.needsTerms && !state.termsUpdate,
    (ok) => ok && as !== auth.currentUser?.uid && write()
  )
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
    } else {
      clearInterval(timer)
      // 離開或切到別的 App：登入的人補最後一次，「最後上線」才會是真的離開的時間
      if (as && as !== 'guest' && as === auth.currentUser?.uid && Date.now() - last > 20000) write()
    }
  })
  // 關掉分頁：盡量把自己拿掉（拿不掉也沒關係，2 分鐘後就不算在線上）
  addEventListener('pagehide', () => {
    if (as === 'guest') {
      deleteDoc(ref).catch(() => {})
      last = 0
    }
  })
}
