// 共學社群（SIG）頁 /sig 的內容。SIG 底下有三塊：學習資源、共學平台、解題系統（OJ）。
// 解題系統 2026-12 上線（https://judge.tcivs.org），另外兩塊還是「即將推出」。
// 網址空白的顯示「即將推出」；平台上線後把 url 填上正式網址，push 到 main 就會變成連結。
// 架構原則見 CLAUDE.md「之後的平台」：
// - 解題系統由另一組製作，架在別台機器；帳號跟科網共用（學校 Google 帳號），除此之外跟科網分開；科網只放連結
// - 共學平台開放學生登入後使用，權限要重新設計
// 解題系統的網址：上方導覽列的「解題系統」、共學社群頁都用這個
export const OJ_URL = 'https://judge.tcivs.org'

// 以下是預設內容：後台「共學社群」分頁改過就用 Firestore 的 content/sig（說明、三塊、教學步驟、常見問題）
export const SIG_LEAD =
  '資訊科的 SIG（興趣小組）：一起學、一起解題。解題系統已經可以用了，用科網的帳號（學校 Google 帳號）就能登入；學習資源和共學平台還在準備。'

export const SIG_MODULES = [
  {
    id: 'resources',
    label: '學習資源',
    tag: 'Resources',
    lead: '科內整理的學習路線和教材，從入門到比賽',
    points: ['程式、網路、硬體的入門路線', '學長姐整理的筆記和講義', '檢定、檢測和比賽的準備方向'],
    url: ''
  },
  {
    id: 'community',
    label: '共學平台',
    tag: 'Community',
    lead: '依興趣分組一起學，有問題就問、學到了就分享',
    points: ['興趣小組：程式、資安、硬體、設計…', '學業和程式討論區，學長姐回答', '讀書會、筆記和解題心得分享'],
    url: ''
  },
  {
    id: 'oj',
    label: '解題系統',
    tag: 'Online Judge',
    lead: '資訊科自己的程式解題網站，寫完馬上知道對不對',
    points: ['C、C++、Python、JavaScript 線上作答，每筆測資即時評分', '入門、基礎、進階三種難度的題目', '提交紀錄和排行榜，看看自己進步多少'],
    url: 'https://judge.tcivs.org'
  }
]

// 共學社群頁「解題系統怎麼用」的教學。解題系統的畫面改了就更新這裡。
export const OJ_GUIDE = {
  steps: [
    { title: '打開解題系統', text: '到 judge.tcivs.org，右上角按「登入」。' },
    { title: '用學校 Google 帳號登入', text: '按「用學校 Google 帳號登入」，選 @tcivs.tc.edu.tw 的帳號。跟科網是同一個帳號，不用註冊。' },
    { title: '第一次登入會自動建立帳號', text: '名稱是信箱 @ 前面那段。以前用學校信箱註冊過的，提交紀錄會自動接上。' },
    { title: '挑一題，選語言寫程式', text: '題庫分入門、基礎、進階。可以用 C、C++、Python、JavaScript，程式從標準輸入讀、輸出到標準輸出。' },
    { title: '送出，看每一筆測資的結果', text: '全部對才算 AC。錯了就看是哪一筆、哪一種錯，改完再送，提交紀錄和排行榜都看得到。' }
  ],
  verdicts: [
    { code: 'AC', label: '答對', text: '每一筆測資都對' },
    { code: 'WA', label: '答案錯', text: '輸出跟答案不一樣，注意空白、換行和邊界情況' },
    { code: 'TLE', label: '超過時間', text: '跑太久，想想有沒有更快的做法' },
    { code: 'RE', label: '執行錯誤', text: '程式當掉了，例如陣列超出範圍、除以 0' },
    { code: 'CE', label: '編譯錯誤', text: '程式編譯不過，檢查語法和選的語言' }
  ],
  faq: [
    { q: '登入視窗跳不出來', a: '瀏覽器擋了彈出視窗，允許 judge.tcivs.org 開啟彈出視窗再按一次。' },
    { q: '說只能用學校帳號', a: '換成 @tcivs.tc.edu.tw 的帳號登入；Google 視窗裡可以選「使用其他帳戶」。' },
    { q: '以前註冊的帳號不見了', a: '用同一個學校信箱登入就會接上。還是不行的話找科學會。' }
  ]
}
