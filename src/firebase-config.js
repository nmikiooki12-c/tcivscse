// Firebase 前端設定（這不是秘密，可以 commit；真正的權限限制在 firestore.rules）。
// 來源：Firebase Console → 專案設定 → 一般 → 你的應用程式「台中高工資訊科」→ SDK 設定和配置 →「設定」。
// 網站部署在專案的預設 Hosting 網站 tcivs-cse（https://tcivs-cse.web.app），
// authDomain 用 Console 給的預設值，它本來就在授權網域和 OAuth 重新導向 URI 裡，不用另外設定。
// 沒有用 Analytics，所以 measurementId 沒放進來。
export const firebaseConfig = {
  apiKey: 'AIzaSyBKEXZM43sxtuI4tulqVWKyT1n9Krs5YCg',
  authDomain: 'tcivs-cse.firebaseapp.com',
  projectId: 'tcivs-cse',
  storageBucket: 'tcivs-cse.firebasestorage.app',
  messagingSenderId: '728175858982',
  appId: '1:728175858982:web:d079fc68d505509ec09de7'
}
