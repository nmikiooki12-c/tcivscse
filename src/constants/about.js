// 「更多」頁的新生專區、科系簡介的預設內容。
// 科幹可以在後台「網站內容」分頁改（存在 Firestore 的 content/freshman、intro），後台沒改過就顯示這裡的。

// 新生專區：剛入學要做的事。action 可以省略；to 是站內頁面，href 是外部連結
export const freshmanSteps = [
  {
    title: '把本站加到手機主畫面',
    desc: 'iPhone 用 Safari 按「分享 → 加入主畫面」；Android 用 Chrome 按右上角選單 →「安裝應用程式」。打開就像 App 一樣。'
  },
  {
    title: '看一下行事曆',
    desc: '段考、活動、放假都在這裡，首頁也會提醒你接下來的事。',
    action: { label: '打開行事曆', to: '/calendar' }
  },
  {
    title: '認識科學會',
    desc: '有問題可以找科幹，活動和選舉的消息也在科學會頁。',
    action: { label: '看科幹介紹', to: '/council' }
  }
]



// 科系簡介
export const departmentIntro = {
  lead: '資訊科學的是「軟體＋硬體」：寫程式，也懂電腦和電路怎麼運作。',
  // 參考資訊科官網「我們在學甚麼?」（https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=11153）
  topics: [
    { title: '程式設計', desc: '重點是「計算性思維」：理解問題、拆解問題、找出解法、不斷試驗改進，最後用程式把問題解決。' },
    { title: '電子學', desc: '認識電子元件的特性與原理，分析二極體、電晶體、運算放大器等應用電路。' },
    { title: '單晶片微處理機', desc: '了解微處理器的架構，寫程式控制 LED、LCD、按鍵、中斷和串列傳輸，做出小型的應用系統。' },
    { title: '數位邏輯設計', desc: '二進位、布林代數、邏輯閘，組合與序向邏輯電路的設計，以及可規劃邏輯裝置的應用。' }
  ],

  // 在校可以考的證照（技術士）。⚠ 示範內容，請依科上實際開的檢定修改
  certificates: [
    { name: '電腦軟體應用', level: '丙級', when: '高一' },
    { name: '數位電子', level: '丙級', when: '高一下' },
    { name: '電腦硬體裝修', level: '丙級', when: '高二' },
    { name: '網頁設計', level: '丙級', when: '高二' },
    { name: '工業電子', level: '丙級', when: '高二' },
    { name: '電腦硬體裝修', level: '乙級', when: '高三，有興趣再考' }
  ],
  future: [
    { title: '升學', desc: '透過統測、技優甄審等管道，升讀資訊、電機、電子相關科系。' },
    { title: '證照', desc: '在校期間可以考取相關的技術士證照，升學和就業都有幫助。' },
    { title: '就業', desc: '軟體開發、網路管理、電子與硬體相關工作。' }
  ]
}


// 科史（整理自資訊科官網「歷史沿革」「技檢場地」）
export const departmentHistory = {
  founded: '民國 76 年 8 月',
  summary:
    '資訊科成立於民國 76 年，到現在已經有 25 屆以上、超過 2400 位畢業的學長姐，多數投入資訊、電子產業，也有不少人繼續升學或成為老師。96 年起另外設有實用技能學程的電腦修護科。',
  heads: [
    { name: '賴碧銓', from: '76', to: '88' },
    { name: '黃尚煜', from: '88', to: '95' },
    { name: '藍啟民', from: '95', to: '102' },
    { name: '葉水福', from: '102', to: '103' },
    { name: '林欣玥', from: '103', to: '105' },
    { name: '陳詩正', from: '105', to: '107' },
    { name: '劉政鑫', from: '107', to: '' }
  ],
  // 本科是這些技術士檢定的術科考場，在自己熟悉的教室考試
  examSites: ['電腦硬體裝修 乙級、丙級', '電腦軟體應用 乙級、丙級', '網頁設計 丙級'],
  contact: { phone: '(04)2261-3158 轉 7090', address: '臺中市南區高工路 191 號' }
}

// 以下整理自資訊科官網（https://w3.tcivs.tc.edu.tw/ischool/publish_page/20），官網更新時要跟著改

// 課程規劃：專業與實習科目，依官網「課程規劃」
export const curriculum = [
  { year: '高一', courses: ['基本電學', '基礎電子／基本電學實習', '程式設計實習', '機器學習實習'] },
  {
    year: '高二',
    courses: ['電子學', '數位邏輯', '微處理機', '電子學實習', '可程式邏輯設計實習', '單晶片微處理機實習', '機器視覺實習', '網路程式設計實習', '感測器實習', '資訊安全實習', '微電腦應用實習']
  },
  { year: '高三', courses: ['基礎電路學', '電子電路', '行動裝置應用實習', '介面電路控制實習', '專題製作', '人工智慧實習', '電子電路實習', '虛擬實境物聯網實習', '資訊物聯網實習'] }
]

// 畢業生錄取國立學校的比例（民國畢業年度），依官網「畢業生國立學校錄取率」
export const admissionRates = [
  { year: '109', rate: 93.24 },
  { year: '108', rate: 93.33 },
  { year: '107', rate: 87.14 },
  { year: '106', rate: 91.0 },
  { year: '105', rate: 88.6 },
  { year: '104', rate: 90.7 }
]
export const ADMISSION_SOURCE = 'https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=5720'

// 學習資源：官網「學習資訊網」
export const learningLinks = [
  { label: 'TCIVS Judge 科內解題系統', note: '資訊科自己的練習題，用學校帳號登入', url: 'https://judge.tcivs.org' },
  { label: 'ZeroJudge 程式解題系統', note: '練習程式題目', url: 'https://zerojudge.tw/' },
  { label: 'APCS 大學程式設計先修檢測', note: '升學可以用的程式檢測', url: 'https://apcs.csie.ntnu.edu.tw/' },
  { label: '國際運算思維挑戰賽', note: 'Bebras，不用寫程式的思考題', url: 'https://bebras.csie.ntnu.edu.tw/' }
]
