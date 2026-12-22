// 搜尋引擎（Google、Bing）和分享預覽用的頁面資訊：一份清單三個地方用
// - src/router/index.js：換頁時更新 <meta name="description">、canonical、要不要被收錄（noindex）
// - scripts/make-share-pages.mjs：部署時替每個公開頁面做一份 dist/{path}.html（標題、描述先寫在 HTML 裡，
//   不跑 JavaScript 的搜尋引擎和 LINE 也看得到），再做 dist/sitemap.xml
// - public/robots.txt 寫的 Sitemap 網址要跟 SITE 一樣
// title 要跟 router 的 meta.title 一樣；index: false 的頁面（要登入才有內容、後台）不放進 sitemap，打開時加上 noindex，Google 不會收錄
export const SITE = 'https://tcivs-cse.web.app'
export const SITE_NAME = '台中高工資訊科'
export const HOME_TITLE = '台中高工資訊科｜科網'
export const DEFAULT_DESC =
  '台中高工資訊科的科網，由資訊科學會維護：統測倒數、行事曆、公告、科學會、競賽成績和解題系統，一站看完。'

export const PAGES = [
  { path: '/', index: true, desc: DEFAULT_DESC },
  { path: '/calendar', title: '行事曆', index: true, desc: '台中高工資訊科行事曆：段考、統測、活動和放假日，照學校行事曆整理，可以訂閱到手機。' },
  { path: '/news', title: '公告', index: true, desc: '台中高工資訊科的最新公告：活動、考試、行政消息，以及資訊科官網的消息。' },
  { path: '/council', title: '科學會', index: true, desc: '台中高工資訊科學會：本屆科幹介紹、活動紀錄和相簿，以及歷屆科幹。' },
  { path: '/sig', title: '共學社群', index: true, desc: '台中高工資訊科共學社群：解題系統（OJ）、學習資源和共學平台，用學校帳號登入解題。' },
  { path: '/awards', title: '競賽成績', index: true, desc: '台中高工資訊科競賽成績：工科技藝競賽、全國技能競賽、臺灣國際科展的歷屆得獎名單和統計。' },
  { path: '/play', title: '疊大樓', index: true, desc: '台中高工資訊科科網的小遊戲：點一下放下樓板，對得越準蓋得越高，每天換一棟新的。' },
  { path: '/play/farm', title: '資訊科農場', index: true, desc: '台中高工資訊科科網的小遊戲：在機櫃裡種蔥、記憶體和顯示卡，關掉網頁也會繼續長，偶爾會長出怪東西。' },
  { path: '/play/fish', title: '水溝釣魚', index: true, desc: '台中高工資訊科科網的小遊戲：在學校旁邊的水溝釣魚，釣得到藍白拖、考卷和水溝蓋，關掉網頁也會繼續釣。' },
  { path: '/more', title: '關於資訊科', index: true, desc: '認識台中高工資訊科：科系簡介、課程規劃、升學、教師團隊、新生專區和常用連結。' },
  { path: '/changelog', title: '版本日誌', index: true, desc: '台中高工資訊科科網的版本日誌：每次更新改了什麼。' },
  { path: '/terms', title: '使用條款', index: true, desc: '台中高工資訊科科網的使用條款。' },
  { path: '/security', title: '資安回報', index: true, desc: '向台中高工資訊科科網回報資安問題或功能建議。' },
  { path: '/fees', index: false },
  { path: '/message', index: false },
  { path: '/login', index: false },
  { path: '/admin', index: false }
]

/** 某個路徑的頁面資訊（單篇公告、活動等沒列出來的，回傳 null） */
export const pageInfo = (path) => PAGES.find((p) => p.path === path) ?? null
