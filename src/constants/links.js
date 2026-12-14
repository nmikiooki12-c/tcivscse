// 常用連結的預設內容。科幹可以在後台「網站內容」分頁改（存在 Firestore 的 content/links），
// 後台沒改過就顯示這裡的。
// （IG 網址存在 Firestore 的 settings/site.igUrl，在後台「行事曆」分頁的首頁設定改）
export const links = {
  common: [
    { label: '學校首頁', url: 'https://tcivs.tc.edu.tw/' },
    { label: '資訊科官網', url: 'https://w3.tcivs.tc.edu.tw/ischool/publish_page/20' },
    { label: '學校行事曆', url: 'https://tcivs.tc.edu.tw/p/404-1081-41138.php' }
  ]
}

// 固定的常用連結分組（首頁、「關於資訊科」都會顯示）。「學校」那組用上面的 common（後台可改），
// 其他組寫死在這裡；要加網站直接改這裡。
export const linkGroups = [
  {
    id: 'exam',
    title: '升學與考試',
    items: [
      { label: '技專校院入學測驗中心', note: '統測報名、成績、考古題', url: 'https://www.tcte.edu.tw/' },
      { label: '四技二專甄選委員會', note: '甄選入學、聯合登記分發', url: 'https://www.jctv.ntut.edu.tw/' },
      { label: '勞動部技能檢定中心', note: '丙級、乙級檢定的題庫和公告', url: 'https://www.wdasec.gov.tw/' }
    ]
  },
  {
    id: 'science',
    title: '科學與競賽',
    items: [
      { label: '國立臺灣科學教育館', note: '科教館：展覽、科學活動', url: 'https://www.ntsec.gov.tw/' },
      { label: '臺灣國際科學展覽會', note: '科教館辦的科展，報名和歷屆作品', url: 'https://twsf.ntsec.gov.tw/' }
    ]
  }
]
