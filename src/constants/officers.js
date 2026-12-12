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
].map((o, i) => ({ ...o, duty: '', photo: '', order: i + 1, term: '115' }))
