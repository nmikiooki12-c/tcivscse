// Firebase 前端設定（這不是秘密，可以 commit；真正的權限限制在 firestore.rules）。
// 來源：Firebase Console → 專案設定 → 一般 → 你的應用程式「台中高工資訊科」→ SDK 設定和配置 →「設定」。
//
// authDomain 刻意用網站自己的網址 tcivscse.web.app（Console 給的是 tcivs-cse.firebaseapp.com）：
//   這個專案的 Hosting 網站叫 tcivscse，登入視窗和網站同一個網址，比較不會被瀏覽器的隱私設定擋掉。
//   相對的要在兩個地方加上這個網址（見 HANDOVER.md「第一次上線」）：
//   1. Firebase Console → Authentication → 設定 → 授權網域：tcivscse.web.app
//   2. Google Cloud Console → API 和服務 → 憑證 → Web client → 已授權的重新導向 URI：
//      https://tcivscse.web.app/__/auth/handler
// 沒有用 Analytics，所以 measurementId 沒放進來。
export const firebaseConfig = {
  apiKey: 'AIzaSyBKEXZM43sxtuI4tulqVWKyT1n9Krs5YCg',
  authDomain: 'tcivscse.web.app',
  projectId: 'tcivs-cse',
  storageBucket: 'tcivs-cse.firebasestorage.app',
  messagingSenderId: '728175858982',
  appId: '1:728175858982:web:d079fc68d505509ec09de7'
}
