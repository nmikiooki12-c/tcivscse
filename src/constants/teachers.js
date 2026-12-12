// 老師介紹的預設名單：資訊科官網「教師團隊」頁（https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=11157）
// 2026/12 抄錄的公開資料。
//
// Firestore 的 teachers 還是空的時候，「更多」頁顯示這份；
// 科幹在後台「老師」分頁按「匯入預設名單」就會存進 Firestore，之後都在後台改（新老師、職稱、退休）。
export const TEACHERS_SOURCE = 'https://w3.tcivs.tc.edu.tw/ischool/publish_page/20?cid=11157'

export const defaultTeachers = [
  { name: '劉政鑫', title: '科主任', education: '國立臺北科技大學自動化所碩士、國立彰化師範大學工業教育學系', certificates: '電腦硬體裝修乙級' },
  { name: '藍啟民', title: '教務主任', education: '國立中興大學資訊科學研究所、國立彰化師範大學工業教育學系', certificates: '電腦硬體裝修乙級、數位電子乙級' },
  { name: '吳桐其', title: '設備組長', education: '國立中興大學資訊科學研究所博士、國立中興大學電機工程研究所、逢甲大學資訊工程系', certificates: '電腦軟體應用乙級、數位電子乙級' },
  { name: '林欣玥', title: '社團活動組長', education: '國立中正大學光機電整合研究所碩士、國立雲林科技大學電子工程系', certificates: '電腦硬體裝修乙級、電腦軟體應用乙級' },
  { name: '程日良', title: '老師', education: '國立彰化師範大學四十學分班、國立彰化師範大學工業教育系', certificates: '電腦硬體裝修乙級、數位電子乙級' },
  { name: '葉水福', title: '老師', education: '國立彰化師範大學工教所、國立彰化師範大學四十學分班、國立彰化師範大學工業教育系', certificates: '電腦硬體裝修乙級、數位電子乙級' },
  { name: '林源富', title: '老師', education: '國立中興大學四十學分班、國立臺灣師範大學工業教育系', certificates: '儀表電子甲級、數位電子乙級' },
  { name: '陳詩正', title: '老師', education: '國立彰化師範大學工業教育研究所、國立中正大學資訊工程系四十學分班、國立臺灣師範大學工業教育系', certificates: '數位電子乙級' },
  { name: '林居利', title: '老師', education: '國立彰化師範大學四十學分班、國立彰化師範大學工業教育學系', certificates: '電腦硬體裝修乙級' },
  { name: '陳龍昇', title: '老師', education: '國立彰化師範大學機電工程研究所、國立彰化師範大學工業教育學系', certificates: '電腦硬體裝修乙級、電腦軟體應用乙級' },
  { name: '劉珈綺', title: '老師', education: '國立中山大學資訊管理研究所、國立臺灣師範大學工業教育學系', certificates: '電腦硬體裝修乙級、電腦軟體應用乙級' },
  { name: '吳友仁', title: '老師', education: '', certificates: '' },
  { name: '林瑞堅', title: '技士', education: '國立空中大學', certificates: '資訊類科' }
].map((t, i) => ({ ...t, photo: '', order: i + 1, retired: false }))
