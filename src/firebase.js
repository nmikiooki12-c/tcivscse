import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { firebaseConfig } from './firebase-config'

// `npm run dev:emu` 會用 emulator 模式：連到本機的 Firebase Emulator，不碰正式資料
export const useEmulator = import.meta.env.MODE === 'emulator'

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
