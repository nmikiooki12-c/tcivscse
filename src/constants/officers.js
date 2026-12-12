// 第 115 屆科學會名單（科學會提供；幹介貼文連結來自科學會 IG @tcivs_cse）。
// Firestore 的 officers 還沒有資料時，前台先顯示這份；後台「科幹資料」可以一鍵匯入，之後就以後台為準。
// 換屆時不用改這裡：直接在後台用「貼上名單」新增新一屆。
export const OFFICERS_IG = 'https://www.instagram.com/tcivs_cse/'

const ig = (code) => `https://www.instagram.com/p/${code}/`

export const defaultOfficers = [
  { name: '江丞宇', position: '總幹', postUrl: ig('DgK78lXk5ku') },
  { name: '王筌功', position: '副幹', postUrl: ig('Df7exqsGeBF') },
  { name: '陳子齊', position: '總務', postUrl: ig('Dew0ZPVmYa8') },
  { name: '余宇倫', position: '文美', postUrl: ig('DfUkMErBAN9') },
  { name: '黃宥忻', position: '文美', postUrl: ig('DfUkMErBAN9') },
  { name: '張俊瑋', position: '攝影', postUrl: ig('Dew0ZPVmYa8') },
  { name: '陳浚朋', position: '公關', postUrl: ig('DfC4bDpmd75') },
  { name: '曾子瑜', position: '公關', postUrl: ig('DfC6XwfGX5P') },
  { name: '許祐禎', position: '活動', postUrl: ig('Dd6w-AsEwBG') },
  { name: '曾筑筠', position: '活動', postUrl: ig('Dd6w-AsEwBG') },
  { name: '詹曜嘉', position: '器材', postUrl: ig('DeMxHf-z63u') },
  { name: '邱年均', position: '器材', postUrl: ig('DeMyPEvE2Hp') },
  { name: '陳泓鈞', position: '機動', postUrl: ig('DdotgjazqRB') },
  { name: '呂碩沂', position: '機動', postUrl: ig('Ddq8RVSGbQX') }
].map((o, i) => {
  const n = String(i + 1).padStart(2, '0')
  // 照片：科學會提供的個人照（public/images/officers/），去背後裁切、調亮，透明背景跟著網站底色
  return { ...o, duty: '', photo: `/images/officers/115-${n}.webp`, order: i + 1, term: '115' }
})

/** 個人頁的大張去背照：/images/officers/115-01.webp → /images/officers/115-01-full.webp；其他照片沒有大張版 */
export function portraitOf(photo) {
  return /^\/images\/officers\/\d+-\d+\.webp$/.test(photo ?? '') ? photo.replace(/\.webp$/, '-full.webp') : ''
}

/** 後台存的科幹如果沒有照片，用預設名單裡同屆同名的照片 */
export function defaultPhotoFor(o) {
  return defaultOfficers.find((d) => d.term === String(o.term) && d.name === o.name)?.photo ?? ''
}

// 歷屆科學會：名單和照片都取自科學會 IG 當年的幹介貼文（照片是貼文封面）。
// 一篇幹介可能介紹好幾位，所以以「一篇貼文」為單位。
const pastPost = (position, names, code) => ({
  position,
  names,
  postUrl: ig(code),
  image: `/images/officers/past/${code}.jpg`
})

export const pastTerms = [
  {
    term: '114',
    posts: [
      pastPost('總幹', ['陳子弘'], 'DO7DhKXk7-u'),
      pastPost('副幹', ['林子誠'], 'DO3-xEEE5Wy'),
      pastPost('總務', ['鍾侑邦'], 'DO1cYVxiJEb'),
      pastPost('文宣・美宣', ['陳冠伶', '陳姮羽'], 'DOwTGSEiMgD'),
      pastPost('攝影', ['陳則安', '郭畊毅'], 'DOrIN4bCAT4'),
      pastPost('公關', ['姚詠恩', '劉嘉騏'], 'DOojJ41CAe-'),
      pastPost('活動', ['陳世軒', '黃浩宸'], 'DOltIsdCNBU'),
      pastPost('器材', ['何冠毅', '陳懷恩'], 'DOy1zRjCMcN'),
      pastPost('機動', ['林慕恩', '賴楷諺'], 'DOtpsIQCMRs')
    ]
  },
  {
    term: '113',
    posts: [
      pastPost('總幹', ['魏可恩'], 'DABKF97yxvL'),
      pastPost('副總幹', ['紀翔文'], 'C_-rZL8ybce'),
      pastPost('公關・總務', ['蔡竣程'], 'C_7-DwQyP5h'),
      pastPost('美宣', ['黃子欣'], 'C_xrDlPPUKq'),
      pastPost('攝影', ['林晉丞'], 'C_5f_Hxy-K5'),
      pastPost('活動', ['陳重亦', '簡榆叡', '陳右珊'], 'C_0hcsSz4H0'),
      pastPost('器材', ['陳映辰'], 'C_vbKILvrF5'),
      pastPost('機動', ['張凱泰'], 'C_29JrJSKxh')
    ]
  },
  {
    term: '112',
    posts: [
      pastPost('總幹', ['李軒妤'], 'CxXz18XyPOO'),
      pastPost('副總幹', ['趙志傑'], 'CxVRDIcyc49'),
      pastPost('總務', ['蕭順陽'], 'CxN1JzMyFBX'),
      pastPost('文宣・美宣', ['王郁棋', '陳秀霓'], 'CxLKCyqSryL'),
      pastPost('公關', ['黃鈺喬', '陳歆霓'], 'CxQFVSqyO3z'),
      pastPost('活動', ['柯冠伶', '楊浚熙', '林澤洋'], 'CxSefYUyF37'),
      pastPost('器材', ['蔡承哲', '呂承諭'], 'CxGCtVhyCEw'),
      pastPost('機動', ['林逸凡', '張倢綸'], 'CxIdlXmSQQ5')
    ]
  }
]

// 團體照（public/images/council/），科學會頁最上面
export const groupPhotos = [2, 1, 3].map((n) => ({
  src: `/images/council/115-group-${n}.jpg`,
  small: `/images/council/115-group-${n}-s.jpg`
}))
