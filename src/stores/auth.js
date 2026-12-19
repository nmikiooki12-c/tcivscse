import { reactive, computed } from 'vue'
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut
} from 'firebase/auth'
import { doc, getDoc, setDoc, updateDoc, onSnapshot, serverTimestamp } from 'firebase/firestore'
import { auth, db, isFirebaseReady, useEmulator } from '@/firebase'
import { SCHOOL_DOMAIN, isSchoolEmail } from '@/constants/school'
import { isStaffEmail, isCseStudentEmail } from '@/utils/studentClass'
import { betaBlock } from '@/utils/betaAccess'
import { BETA, launchSim } from '@/constants/beta'
import { TERMS_VERSION } from '@/constants/terms'
import { ACCESS_CONTACT, effectiveAccess } from '@/constants/access'

// 這裡的檢查只影響畫面，真正的權限一律由 firestore.rules 決定。
const state = reactive({
  user: null, // { uid, email, displayName（自己改過就用改過的）, googleName, googlePhoto }
  role: null, // 'student' | 'officer' | 'admin'；未登入為 null
  photo: '', // 自己換的頭像（users/{uid}.photo，data:image）；沒換就用 Google 頭像
  classCode: '', // 自己選的班級（users/{uid}.classCode）；空的就從帳號看
  teacher: '', // 老師帳號第一次登入時選的「我是哪位老師」（users/{uid}.teacher）；'none' = 不是老師；空的 = 還沒選
  termsUpdate: false, // 已經有帳號，但同意的是舊版條款：TermsAsk.vue 會請他重新同意
  needsTerms: false, // 新帳號：還沒同意使用條款、還沒建立 users 文件（src/components/TermsAsk.vue 會問）
  notifReadAt: null, // 通知「全部已讀」的時間（users/{uid}.notifReadAt）；這之前的都算讀過
  notifRead: [], // 之後一則一則讀過的通知 id（'n:通知 id'、'a:公告 id'），見 src/stores/notifications.js
  createdAt: null, // 帳號建立時間：沒按過已讀的人，從這之前一週開始算未讀
  perms: null, // 細分科幹權限（users/{uid}.perms）：null = 全部分頁
  tourDone: 0, // 看完的新手教學版本（users/{uid}.tourDone），比 TOUR_VERSION 小就要看，見 src/components/TourGuide.vue
  prefs: null, // 自己的設定（users/{uid}.prefs：首頁倒數、首頁要顯示哪些區塊），見 src/stores/prefs.js
  access: '', // 管理員在後台設的（access/{uid}.state）：'allowed' 不受內測限制；'teacher' 認證過的資訊科老師（也不受內測限制）；'banned' 會被登出
  blocked: readBlocked(), // 被擋下來的帳號：{ reason: 'banned' | 'other' | 'late', email }，App.vue 顯示說明頁
  ready: false, // 第一次確認登入狀態完成
  justCreated: 0, // 這次建立新帳號（同意條款）的時間：開放兩天後，歡迎畫面只在這時候播（WelcomeScreen.vue）
  simPick: false, // 模擬上線（預覽站 ?launch）時按登入：打開假的「選擇帳號」（SimSignIn.vue），不連 Google
  justSignedIn: 0, // 自己按登入成功的時間：登入過場（src/components/AuthTransition.vue）只在這時候播
  busy: false,
  error: ''
})

const RANK = { student: 1, officer: 2, admin: 3 }

// 內測只開放資訊科（src/constants/beta.js 的 CSE_ONLY），名單在 MEMBERS_UNTIL 凍結。
// 真正的限制在 firestore.rules 的 cseOnly()，這裡負責把人登出、說明原因和聯絡人
const contactLine = `有問題請聯絡 ${BETA.CONTACT}。`
const BLOCK_MESSAGE = {
  other: `內部測試只開放資訊科，這個帳號目前不能使用。${contactLine}`,
  late: `內部測試的名單已經確定，這個帳號要等正式開放才能使用。${contactLine}`,
  banned: `這個帳號已被網站管理員封鎖，不能使用科網。有問題請聯絡 ${ACCESS_CONTACT}。`
}

// 被擋下來時記在這個分頁（sessionStorage），重新整理後說明頁還在；按「換一個帳號登入」或「我知道了」就清掉
function readBlocked() {
  try {
    const b = JSON.parse(sessionStorage.getItem('cse-blocked') || 'null')
    return b && typeof b.reason === 'string' && typeof b.email === 'string' ? b : null
  } catch {
    return null
  }
}
function setBlocked(b) {
  state.blocked = b
  try {
    if (b) sessionStorage.setItem('cse-blocked', JSON.stringify(b))
    else sessionStorage.removeItem('cse-blocked')
  } catch {
    /* 無痕模式等存不了就算了 */
  }
}
export const clearBlocked = () => setBlocked(null)

// 讀自己的 access/{uid}（規則讓自己一定讀得到）
async function readAccess(uid) {
  try {
    const snap = await getDoc(doc(db, 'access', uid))
    return snap.exists() ? effectiveAccess(snap.data()) : ''
  } catch {
    return ''
  }
}
// 被擋的人記一筆在 betaBlocked/{uid}（只有自己能寫、admin 能看），後台學生名單的「內測被擋」用
async function recordBlocked(user, reason) {
  try {
    await setDoc(doc(db, 'betaBlocked', user.uid), { email: user.email, reason, at: serverTimestamp() })
  } catch (err) {
    console.error(err)
  }
}
async function kickOut(user, reason) {
  unsubscribeUserDoc?.()
  unsubscribeUserDoc = null
  unsubscribeAccess?.()
  unsubscribeAccess = null
  if (reason !== 'banned') await recordBlocked(user, reason)
  await firebaseSignOut(auth)
  state.error = BLOCK_MESSAGE[reason] || BLOCK_MESSAGE.other
  setBlocked({ reason, email: user.email })
}

// 管理員在後台封鎖或允許：即時反映（登入中被封鎖就馬上登出）
let unsubscribeAccess = null
function watchAccess(uid, email) {
  unsubscribeAccess = onSnapshot(
    doc(db, 'access', uid),
    (snap) => {
      state.access = snap.exists() ? effectiveAccess(snap.data()) : ''
      if (state.access === 'banned') kickOut({ uid, email }, 'banned')
    },
    () => {}
  )
}

let resolveReady
const readyPromise = new Promise((resolve) => (resolveReady = resolve))
let unsubscribeUserDoc = null
let lastSeenWritten = false

function markReady() {
  if (!state.ready) {
    state.ready = true
    resolveReady()
  }
}

// 第一次登入：先看有沒有 users/{uid}；沒有的話要先同意使用條款（TermsAsk.vue → acceptTerms）才建立
async function ensureUserDoc(user) {
  const snap = await getDoc(doc(db, 'users', user.uid))
  state.needsTerms = !snap.exists()
  state.termsUpdate = snap.exists() && snap.data()?.termsVersion !== TERMS_VERSION
}

/** 同意使用條款並建立帳號：role 固定是 student，記下同意的條款版本和時間（規則也會檢查） */
export async function acceptTerms() {
  if (isSimUser()) {
    state.createdAt = new Date()
    return created()
  }
  const user = auth.currentUser
  if (!isFirebaseReady || !user) return
  if (state.termsUpdate) {
    await updateDoc(doc(db, 'users', user.uid), { termsVersion: TERMS_VERSION, termsAt: serverTimestamp() })
    state.termsUpdate = false
    return
  }
  await setDoc(doc(db, 'users', user.uid), {
    email: user.email,
    displayName: user.displayName || user.email,
    role: 'student',
    createdAt: serverTimestamp(),
    termsVersion: TERMS_VERSION,
    termsAt: serverTimestamp()
  })
  return created()
}
// 帳號建好了：先讓歡迎畫面接手（welcomeOpen），下一輪才關條款面板，新手教學才不會搶在歡迎畫面前面
async function created() {
  state.justCreated = Date.now()
  await new Promise((r) => setTimeout(r))
  state.needsTerms = false
}

// ── 上線完整模擬（只有預覽站加 ?launch 時）──────────────────────────
// 預覽站不能用 Google 登入，而且不能動到正式資料，所以按登入時改用假帳號，當成第一次登入的新帳號：
// 確認資料 → 使用條款 → 建立帳號（都不寫進資料庫）→ 歡迎畫面（開放兩天後）→ 新手教學。
export const SIM_USER = { uid: 'demo-student', email: 'u410612@tcivs.tc.edu.tw', displayName: '王小明', googleName: '王小明', googlePhoto: '' }
export const isSimUser = () => state.user?.uid === SIM_USER.uid
/** 在假的「選擇帳號」選了帳號 */
export function simSignIn() {
  state.simPick = false
  state.error = ''
  state.user = { ...SIM_USER }
  state.role = 'student'
  state.tourDone = 0
  state.createdAt = null
  state.needsTerms = true
  state.justSignedIn = Date.now()
}

// 持續監聽自己的 users 文件，管理員改了 role 會即時反映
function watchRole(uid) {
  return new Promise((resolve) => {
    unsubscribeUserDoc = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        const d = snap.data() ?? {}
        state.role = d.role ?? null
        state.photo = d.photo ?? ''
        state.classCode = d.classCode ?? ''
        state.teacher = typeof d.teacher === 'string' ? d.teacher : ''
        state.prefs = d.prefs && typeof d.prefs === 'object' ? d.prefs : {}
        state.notifReadAt = d.notifReadAt?.toDate?.() ?? null
        state.notifRead = Array.isArray(d.notifRead) ? d.notifRead.filter((x) => typeof x === 'string') : []
        state.createdAt = d.createdAt?.toDate?.() ?? null
        state.tourDone = Number.isInteger(d.tourDone) ? d.tourDone : 0
        // 細分科幹權限：null = 全部分頁（見 src/constants/perms.js）
        state.perms = Array.isArray(d.perms) ? d.perms.filter((x) => typeof x === 'string') : null
        // 最後上線：超過 6 小時才更新一次，後台用戶詳情和數據用
        const seen = d.lastSeen?.toDate?.()
        if (snap.exists() && !lastSeenWritten && (!seen || Date.now() - seen.getTime() > 6 * 3600000)) {
          lastSeenWritten = true
          updateDoc(doc(db, 'users', uid), { lastSeen: serverTimestamp() }).catch(() => {})
        }
        // Google 頭貼網址記在自己的 users 文件（後台的人員清單才看得到大家的頭貼）；變了才寫
        const gp = state.user?.googlePhoto
        if (snap.exists() && gp && gp.length <= 600 && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(gp) && d.googlePhoto !== gp) {
          updateDoc(doc(db, 'users', uid), { googlePhoto: gp }).catch(() => {})
        }
        if (state.user) state.user.displayName = (typeof d.displayName === 'string' && d.displayName.trim()) || state.user.googleName
        // 老師格式的帳號選了「不是老師」，或科幹被改回學生：內測期間登出
        const block = state.user && betaBlock(state.user.email, d, state.access)
        if (block) {
          kickOut({ uid, email: state.user.email }, block)
          return resolve()
        }
        resolve()
      },
      (err) => {
        console.error(err)
        state.role = null
        state.photo = ''
        state.classCode = ''
        state.teacher = ''
        state.prefs = null
        state.notifReadAt = null
        state.notifRead = []
        state.createdAt = null
        resolve()
      }
    )
  })
}

export function initAuth() {
  if (!isFirebaseReady) {
    markReady()
    return
  }
  // emulator 用轉址登入（見 signIn）；轉址回來後如果登入失敗，錯誤只會從這裡拿到
  if (useEmulator) {
    getRedirectResult(auth).catch((err) => {
      console.error(err)
      state.error = '登入失敗，請稍後再試。'
    })
  }
  onAuthStateChanged(auth, async (user) => {
    unsubscribeUserDoc?.()
    unsubscribeUserDoc = null
    unsubscribeAccess?.()
    unsubscribeAccess = null

    if (!user) {
      state.user = null
      state.role = null
      state.photo = ''
      state.classCode = ''
      state.teacher = ''
      state.prefs = null
      state.notifReadAt = null
      state.notifRead = []
      state.createdAt = null
      state.tourDone = 0
      state.needsTerms = false
      state.access = ''
      markReady()
      return
    }

    // 網域不對就馬上登出（登出後會再觸發一次，走上面 !user 的分支）
    if (!isSchoolEmail(user.email)) {
      state.error = `只能用 @${SCHOOL_DOMAIN} 的學校帳號登入，請換一個帳號。`
      await firebaseSignOut(auth)
      return
    }

    // 管理員封鎖的帳號：不管什麼身分、有沒有內測都登出並說明（規則也擋）
    state.access = await readAccess(user.uid)
    if (state.access === 'banned') {
      await kickOut(user, 'banned')
      return
    }

    // 內測只開放資訊科、名單已凍結：先讀自己的 users 文件（規則讓自己一定讀得到），不能用就登出並說明
    if (BETA.CSE_ONLY) {
      let data = null
      try {
        const snap = await getDoc(doc(db, 'users', user.uid))
        data = snap.exists() ? snap.data() : null
      } catch {
        data = null
      }
      const block = betaBlock(user.email, data, state.access)
      if (block) {
        await kickOut(user, block)
        return
      }
    }

    state.error = ''
    setBlocked(null)
    // 先看是不是新帳號，再設 state.user：登入過場（AuthTransition）要知道新帳號不播「歡迎回來」
    let docError = null
    await ensureUserDoc(user).catch((e) => (docError = e))
    state.user = {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName || user.email,
      googleName: user.displayName || user.email,
      // Google 帳號本身的大頭貼（只放 https 網址）；自己換過頭像就用 state.photo
      googlePhoto: /^https:\/\//.test(user.photoURL || '') ? user.photoURL : ''
    }
    try {
      if (docError) throw docError
      watchAccess(user.uid, user.email)
      await watchRole(user.uid)
    } catch (err) {
      console.error(err)
      state.error = '讀取帳號資料失敗，請重新整理再試一次。'
    }
    markReady()
  })
}

export async function signIn() {
  if (launchSim()) return void (state.simPick = true)
  if (!isFirebaseReady || state.busy) return
  state.error = ''
  state.busy = true
  try {
    const provider = new GoogleAuthProvider()
    // hd 只是讓 Google 優先顯示學校帳號，不是安全檢查
    provider.setCustomParameters({ hd: SCHOOL_DOMAIN, prompt: 'select_account' })
    if (useEmulator) {
      // emulator 模式用轉址登入：Claude 內建瀏覽器、部分瀏覽器的彈出視窗找不到原本的網頁
      // （window.opener 是 null），emulator 會顯示「No matching frame」。
      // 正式站維持彈出視窗：網站（web.app）和登入網域（firebaseapp.com）不同站，
      // 轉址登入會被 Chrome／Safari 的第三方儲存限制擋掉。
      await signInWithRedirect(auth, provider)
      return
    }
    await signInWithPopup(auth, provider)
    state.justSignedIn = Date.now() // 給登入過場（AuthTransition）用：這次是自己按登入的
  } catch (err) {
    if (err.code === 'auth/popup-blocked') {
      state.error = '登入視窗被瀏覽器擋住了，請允許彈出視窗後再試一次。'
    } else if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
      console.error(err)
      state.error = '登入失敗，請稍後再試。'
    }
  } finally {
    state.busy = false
  }
}

export async function signOut() {
  if (isSimUser()) {
    Object.assign(state, { user: null, role: null, perms: null, needsTerms: false, createdAt: null, tourDone: 0, error: '' })
    return
  }
  if (!isFirebaseReady) return
  state.error = ''
  await firebaseSignOut(auth)
}

/**
 * 換自己的頭像：dataUrl 是在瀏覽器裁成正方形、壓好的 JPEG（data:image/jpeg;base64,…）；
 * 空字串 = 不用自己的，改回 Google 頭像。規則只允許改自己的 photo，大小有上限。
 * 頭像只有自己（右上角）和管理員（後台學生名單）看得到。
 */
/** 我的帳號：改自己的名字和班級（規則只讓自己改 displayName、photo、classCode） */
export async function updateMyProfile({ displayName, classCode }) {
  if (!isFirebaseReady || !state.user) return
  await updateDoc(doc(db, 'users', state.user.uid), { displayName: displayName.trim(), classCode })
}

/** 我的帳號：自己的設定（規則只接受 prefs.countdowns、prefs.hide 兩個字串清單） */
export async function updateMyPrefs(prefs) {
  if (!isFirebaseReady || !state.user) return
  await updateDoc(doc(db, 'users', state.user.uid), { prefs })
}

/**
 * 老師帳號（不是 u＋數字開頭）：選「我是哪位老師」，首頁和我的帳號就照這位老師的課表。
 * 'none' = 不是老師（其他職員），之後不再問。規則只讓老師格式的帳號改這個欄位，權限跟學生一樣。
 */
export async function setMyTeacher(name) {
  if (!isFirebaseReady || !state.user) return
  await updateDoc(doc(db, 'users', state.user.uid), { teacher: name })
}

/** 通知：把幾則標成已讀。清單滿了（規則最多 100 個）就改成「全部已讀」 */
export async function markNotifRead(ids) {
  if (!isFirebaseReady || !state.user || !ids.length) return
  const next = [...new Set([...state.notifRead, ...ids])]
  if (next.length > 100) return markAllNotifRead()
  state.notifRead = next // 先在畫面上變成已讀
  await updateDoc(doc(db, 'users', state.user.uid), { notifRead: next })
}

/** 通知：全部已讀（記現在的時間，清單清空） */
export async function markAllNotifRead() {
  if (!isFirebaseReady || !state.user) return
  state.notifReadAt = new Date()
  state.notifRead = []
  await updateDoc(doc(db, 'users', state.user.uid), { notifReadAt: serverTimestamp(), notifRead: [] })
}

/** 新手教學看完了（記版本，換裝置也不用再看） */
export async function markTourDone(version) {
  if (!state.user) return
  state.tourDone = version
  if (!isFirebaseReady || state.user.uid === 'demo-student') return
  await updateDoc(doc(db, 'users', state.user.uid), { tourDone: version }).catch((e) => console.error(e))
}

/** 'none' = 不要頭像（顯示空的頭像圖示，也不用 Google 頭像） */
export async function setMyPhoto(dataUrl) {
  if (!isFirebaseReady || !state.user) return
  await updateDoc(doc(db, 'users', state.user.uid), { photo: dataUrl })
}

export function authReady() {
  return readyPromise
}

export function hasRole(min) {
  return (RANK[state.role] ?? 0) >= (RANK[min] ?? 99)
}

export function useAuth() {
  return {
    state,
    isAvailable: isFirebaseReady,
    isSignedIn: computed(() => !!state.user),
    isSchoolMember: computed(() => !!state.user),
    isStaff: computed(() => !!state.user && isStaffEmail(state.user.email)),
    /** 選好了是哪位老師（'none' 和空的都不算） */
    teacherName: computed(() => (state.user && isStaffEmail(state.user.email) && state.teacher && state.teacher !== 'none' ? state.teacher : '')),
    /** 資訊科的人：資訊科學生、科幹以上、管理員認證過的老師帳號（access 是 'teacher'）。
     *  跟 firestore.rules 的 isCseMember 一樣，用在科費收支。老師自己選名字不算數（誰都能選）。 */
    isCseMember: computed(
      () =>
        !!state.user &&
        (isCseStudentEmail(state.user.email) ||
          hasRole('officer') ||
          (isStaffEmail(state.user.email) && state.access === 'teacher'))
    ),
    isOfficer: computed(() => hasRole('officer')),
    /** 能不能改某個後台分頁（細分科幹權限）。真正的限制在 firestore.rules 的 can() */
    canEdit: (key) => hasRole('admin') || (hasRole('officer') && (state.perms === null || state.perms.includes(key))),
    isAdmin: computed(() => hasRole('admin'))
  }
}
