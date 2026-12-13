// 共學社群（SIG）頁 /sig 的內容。SIG 底下有三塊：學習資源、共學平台、解題系統（OJ）。
// 解題系統 2026-12 上線（https://judge.tcivs.org），另外兩塊還是「即將推出」。
// 網址空白的顯示「即將推出」；平台上線後把 url 填上正式網址，push 到 main 就會變成連結。
// 架構原則見 CLAUDE.md「之後的平台」：
// - 解題系統由另一組製作，架在別台機器，跟科網的 Firebase 專案完全分開；科網只放連結
// - 共學平台開放學生登入後使用，權限要重新設計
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
