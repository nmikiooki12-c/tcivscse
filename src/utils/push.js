// 手機推播通知：這台裝置要不要收。打開時把 Google 給的裝置代碼存在 users/{uid}/push/{裝置 id}，
// 發送在 GitHub Actions（.github/workflows/push.yml → scripts/send-push.mjs），顯示在 public/push-sw.js。
// iPhone 要先把科網加到主畫面、從主畫面打開才收得到（iOS 16.4 以上）。
import { computed, ref } from 'vue'
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { app, db, isFirebaseReady, useEmulator } from '@/firebase'
import { installMode, installed } from '@/utils/install'
import { canForce } from '@/utils/mobileApp'

const KEY = 'cse-push' // { uid, id, token, at }：這台裝置替哪個帳號開了通知
const RENEW = 7 * 86400000 // 代碼會過期，一週更新一次

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null')
  } catch {
    return null
  }
}
const saved = ref(read())
function save(v) {
  saved.value = v
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v))
    else localStorage.removeItem(KEY)
  } catch {
    /* 存不了就只影響這次 */
  }
}

const hasPush = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const permission = ref(hasPush ? Notification.permission : 'denied')

/** 'ok' 可以開｜'install' iPhone 要先加到主畫面｜'blocked' 使用者擋掉了｜'none' 這個瀏覽器收不到 */
export const pushSupport = computed(() => {
  if (!installed.value && installMode() === 'ios') return 'install'
  if (!hasPush) return 'none'
  return permission.value === 'denied' ? 'blocked' : 'ok'
})
export const pushOnFor = (uid) => !!uid && saved.value?.uid === uid && permission.value === 'granted'

// 預覽網址不能登入：沒登入也看得到開關，打開只跳一則測試通知，不存資料
export const pushDemo = canForce

const registration = () =>
  Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('no-sw')), 10000))])

async function getDeviceToken() {
  const { getMessaging, getToken } = await import('firebase/messaging')
  return getToken(getMessaging(app), { serviceWorkerRegistration: await registration() })
}
const deviceDoc = (v) => doc(db, 'users', v.uid, 'push', v.id)

async function store(uid) {
  const token = await getDeviceToken()
  const id = (saved.value?.uid === uid && saved.value.id) || crypto.randomUUID().replaceAll('-', '')
  await setDoc(deviceDoc({ uid, id }), { token, at: serverTimestamp() })
  save({ uid, id, token, at: Date.now() })
}

export const pushAsking = ref(false) // 正在等使用者按「允許」

/** 打開。uid 空的 = 預覽示範。回傳錯誤訊息，成功是空字串 */
export async function enablePush(uid) {
  // 要在按下去的當下問，不能先等別的事情，不然 iPhone 不會跳出詢問
  pushAsking.value = Notification.permission === 'default'
  permission.value = await Notification.requestPermission()
  pushAsking.value = false
  if (permission.value !== 'granted') return permission.value === 'denied' ? '' : '沒有允許通知，所以還沒開。'
  try {
    if (uid) {
      if (!isFirebaseReady || useEmulator) return '這裡不能開手機通知。'
      await store(uid)
    } else save({ uid: 'demo', id: 'demo', token: '', at: Date.now() })
    const reg = await registration()
    await reg.showNotification('手機通知開好了', {
      body: '有新公告時會像這樣跳出來。',
      icon: '/icons/icon-192.png',
      tag: 'push-on',
      data: { url: '/news' }
    })
    return ''
  } catch (err) {
    console.error(err)
    return '沒有開成功，請檢查網路後再試一次。'
  }
}

/** 關掉；登出時也會呼叫，同一台裝置換人用才不會收到上一個人的通知 */
export async function disablePush() {
  const v = saved.value
  if (!v) return
  save(null)
  if (v.uid === 'demo') return
  const work = Promise.allSettled([
    deleteDoc(deviceDoc(v)),
    import('firebase/messaging').then(({ getMessaging, deleteToken }) => deleteToken(getMessaging(app)))
  ])
  await Promise.race([work, new Promise((r) => setTimeout(r, 3000))]) // 沒網路時不要卡住登出
}

/** 登入後：開過的裝置一週更新一次代碼 */
export async function renewPush(uid) {
  if (!pushOnFor(uid) || Date.now() - saved.value.at < RENEW) return
  try {
    await store(uid)
  } catch (err) {
    console.error(err)
  }
}
