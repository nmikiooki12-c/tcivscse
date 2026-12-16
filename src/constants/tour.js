// 新手教學（第一次登入跳出來，頭像選單「新手教學」可以再看一次）。元件在 src/components/TourGuide.vue，
// 示意圖在 src/components/TourArt.vue（照網站實際的版面畫成簡單的圖形：淺灰底、黑灰色塊、紫色是重點）。
// 每一頁：art（哪一張圖）、標題、一句說明。手機（m）和電腦（d）版面不一樣的地方分開寫。
// only: 'm' 只在手機版出現（加到主畫面）。畫面改版時照新的位置改 TourArt.vue。
import { BETA } from '@/constants/beta'

// 教學內容大改時加一，看過舊版的人會再看到一次（看完的版本記在 users/{uid}.tourDone）。
// 正式上線（12/21 08:00，beta.js 的 OPEN_AT）之後變成 2：內測期間看過的人也要再走一次。
export const TOUR_VERSION = Date.now() >= BETA.OPEN_AT.getTime() ? 2 : 1

export const TOUR = [
  {
    art: 'home',
    title: '首頁一打開就看得到',
    text: '距離統測幾天、今天的課、這週有什麼事。點「今天」那張卡看整週課表。'
  },
  {
    art: 'nav',
    title: { m: '下面這排換頁', d: '上面這排換頁' },
    text: { m: '行事曆、公告、科學會、共學社群，中間的標誌回首頁。', d: '行事曆、公告、科學會、共學社群，左上的標誌回首頁。' }
  },
  {
    art: 'cal',
    title: '行事曆：點一天看那天的事',
    text: '紅點是考試、綠點是活動、橘點是放假。首頁的「這週」點一天也看得到。'
  },
  {
    art: 'top',
    title: '通知和解題系統',
    text: '鈴鐺裡有新公告和活動提醒。OJ 直接開解題系統，用科網帳號就能登入。'
  },
  {
    art: 'me',
    title: { m: '點左上角的頭像', d: '點右上角的頭像' },
    text: '我的帳號、整週課表、首頁要顯示什麼、深色模式都在這裡。想再看一次教學也在這裡。'
  },
  {
    art: 'more',
    title: '其他頁面也在頭像選單',
    text: '競賽成績、科費收支（收了多少、花在哪）、科系簡介、新生專區、教師團隊，都在選單下面的「資訊科」。'
  },
  {
    art: 'install',
    only: 'm',
    title: '加到主畫面，像 App 一樣打開',
    text: 'iPhone 用 Safari：按下面的分享 →「加入主畫面」→「加入」。Android 用 Chrome：右上選單 →「加到主畫面」。'
  }
]
