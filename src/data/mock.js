// 示範資料。欄位名稱跟 CLAUDE.md 的 Firestore 結構一致。用在兩個地方：
//   1. 還沒填 Firebase 設定時，src/stores/content.js 用它顯示畫面
//   2. `npm run seed:emu` 把它寫進本機的 Firebase Emulator
// 日期都以「今天」往前後推算，所以任何時候打開畫面都看得到近期事項。

function day(offset, hour = 8) {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  d.setDate(d.getDate() + offset)
  return d
}

// settings/site
export const settings = {
  examDate: day(136), // 假的統測日期
  igUrl: 'https://www.instagram.com/'
}

// events/{id}
export const events = [
  { id: 'e1', title: '第三次段考', type: 'exam', start: day(5), end: day(7), note: '範圍以各科老師公告為準' },
  { id: 'e2', title: '資訊科專題成果展', type: 'activity', start: day(2), end: null, note: '地點：資訊大樓 1F 穿堂' },
  { id: 'e3', title: '行憲紀念日補假', type: 'holiday', start: day(12), end: null, note: '' },
  { id: 'e4', title: '程式設計校內賽', type: 'activity', start: day(9), end: null, note: '報名截止前一週' },
  { id: 'e5', title: '元旦連假', type: 'holiday', start: day(22), end: day(24), note: '' },
  { id: 'e6', title: '統測第三次模擬考', type: 'exam', start: day(30), end: day(31), note: '' },
  { id: 'e7', title: '科學會幹部大會', type: 'activity', start: day(-3), end: null, note: '討論成果展分工與期末活動' },
  { id: 'e8', title: '期末考', type: 'exam', start: day(40), end: day(42), note: '' },
  { id: 'e9', title: '寒假開始', type: 'holiday', start: day(45), end: day(60), note: '' },
  { id: 'e10', title: '電腦硬體裝修丙級術科', type: 'exam', start: day(-10), end: day(-9), note: '' },
  { id: 'e11', title: '科際盃籃球賽', type: 'activity', start: day(-50), end: null, note: '資訊科拿下第二名' },
  { id: 'e12', title: '迎新茶會', type: 'activity', start: day(-90), end: null, note: '帶新生認識資訊大樓與各實習工場' }
]

// announcements/{id}
export const announcements = [
  {
    id: 'a1',
    title: '第三次段考考程表公布',
    body: '第三次段考將於下週舉行，考程表已公告於教務處網站。\n\n請同學注意：\n1. 考試當天 7:50 前入座\n2. 手機請關機放在書包\n3. 缺考需於三日內補請假',
    category: '考試',
    pinned: true,
    audience: 'public',
    createdAt: day(-1),
    updatedAt: day(-1),
    authorUid: 'mock'
  },
  {
    id: 'a2',
    title: '專題成果展需要工作人員',
    body: '成果展需要 10 位工作人員協助場佈與導覽，可以抵服務時數。有興趣的同學請找各班科幹登記。',
    category: '活動',
    pinned: true,
    audience: 'school',
    createdAt: day(-2),
    updatedAt: day(-2),
    authorUid: 'mock'
  },
  {
    id: 'a3',
    title: '程式設計校內賽開放報名',
    body: '今年校內賽題目以 C++ 或 Python 作答，前三名可代表學校參加全國賽。報名表請洽科辦。',
    category: '活動',
    pinned: false,
    audience: 'public',
    createdAt: day(-4),
    updatedAt: day(-4),
    authorUid: 'mock'
  },
  {
    id: 'a4',
    title: '電腦教室開放時間調整',
    body: '自下週起，資訊大樓 3F 電腦教室放學後開放到 18:00，使用前請先登記。',
    category: '行政',
    pinned: false,
    audience: 'school',
    createdAt: day(-6),
    updatedAt: day(-6),
    authorUid: 'mock'
  },
  {
    id: 'a5',
    title: '科服收款通知',
    body: '本學期科服已到貨，請各班康樂於本週五前完成收款並交到科學會。',
    category: '其他',
    pinned: false,
    audience: 'school',
    createdAt: day(-8),
    updatedAt: day(-8),
    authorUid: 'mock'
  },
  {
    id: 'a6',
    title: '統測第三次模擬考報名',
    body: '高三同學請於期限內完成模擬考報名與繳費，逾期不受理。',
    category: '考試',
    pinned: false,
    audience: 'public',
    createdAt: day(-10),
    updatedAt: day(-10),
    authorUid: 'mock'
  }
]

// officers/{id}：第 115 屆科學會（名單來自科學會 IG 幹介貼文；負責事項、照片、貼文連結請在後台補）
export const officers = [
  { id: 'o1', name: '江丞宇', position: '總幹', duty: '', photo: '', order: 1, term: '115' },
  { id: 'o2', name: '王筌功', position: '副幹', duty: '', photo: '', order: 2, term: '115' },
  { id: 'o3', name: '陳子齊', position: '總務', duty: '', photo: '', order: 3, term: '115' },
  { id: 'o4', name: '余宇倫', position: '文美', duty: '', photo: '', order: 4, term: '115' },
  { id: 'o5', name: '黃宥忻', position: '文美', duty: '', photo: '', order: 5, term: '115' },
  { id: 'o6', name: '張俊瑋', position: '攝影', duty: '', photo: '', order: 6, term: '115' },
  { id: 'o7', name: '陳浚朋', position: '公關', duty: '', photo: '', order: 7, term: '115' },
  { id: 'o8', name: '曾子瑜', position: '公關', duty: '', photo: '', order: 8, term: '115' },
  { id: 'o9', name: '許祐禎', position: '活動', duty: '', photo: '', order: 9, term: '115' },
  { id: 'o10', name: '曾筑筠', position: '活動', duty: '', photo: '', order: 10, term: '115' },
  { id: 'o11', name: '詹曜嘉', position: '器材', duty: '', photo: '', order: 11, term: '115' },
  { id: 'o12', name: '邱年均', position: '器材', duty: '', photo: '', order: 12, term: '115' },
  { id: 'o13', name: '陳泓鈞', position: '機動', duty: '', photo: '', order: 13, term: '115' },
  { id: 'o14', name: '呂碩沂', position: '機動', duty: '', photo: '', order: 14, term: '115' }
]

// 科學會活動紀錄（資料結構第五階段再定）
