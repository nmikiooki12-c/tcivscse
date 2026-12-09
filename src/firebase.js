import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { firebaseConfig } from './firebase-config'

// `npm run dev:emu` 會用 emulator 模式：連到本機的 Firebase Emulator，不碰正式資料
export const useEmulator = import.meta.env.MODE === 'emulator'

// emulator 模式一定要用 127.0.0.1 開網站，不能用 localhost。
// 登入彈出視窗在 127.0.0.1:9099，網站如果在 localhost，瀏覽器會把兩邊當成不同網站、資料分開存，
// 彈出視窗就找不到網站裡的 emulator 框架，出現「Auth Emulator Internal Error: No matching frame」。
if (useEmulator && location.hostname === 'localhost') {
  location.replace(location.href.replace('//localhost', '//127.0.0.1'))
}

const DEMO_CONFIG = {
  apiKey: 'demo-key',
  authDomain: 'demo-tcivs-cse.firebaseapp.com',
  projectId: 'demo-tcivs-cse',
  appId: 'demo-app'
}

export const isFirebaseReady = useEmulator || !!firebaseConfig.apiKey

let app = null
let auth = null
let db = null

if (isFirebaseReady) {
  app = initializeApp(useEmulator ? DEMO_CONFIG : firebaseConfig)
  auth = getAuth(app)
  db = getFirestore(app)
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
  }
}

export { app, auth, db }
