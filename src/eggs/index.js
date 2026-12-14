// 全站彩蛋：清單、解鎖紀錄、全站共用的觸發（Konami、F12 主控台、連點 logo、狂切主題、半夜來逛）。
//
// - 解鎖紀錄依帳號記（2026-12-14 起，舊的紀錄全部重來）：users/{uid}/eggs/{彩蛋 id}，at = 伺服器時間。
//   一個彩蛋一份文件、只能新增（規則擋掉改時間和刪除），換裝置也一樣。
// - 沒登入時效果照樣會出現，但不會記錄（提示會說登入才算）；這次開著網站的期間記在記憶體，
//   只用來讓終端機的 snake、konami 指令可以重玩，不算進收集進度。
// - 以前存在這台裝置 localStorage 'cse-eggs' 的紀錄不再使用，載入時清掉。
// - 解鎖時送出 'egg-unlocked' 事件，EggToast 會跳出提示；終端機的 eggs 指令可以看收集進度。
// - 網頁上不寫出彩蛋怎麼觸發；hint 只在終端機打 eggs hint 時，隨機給一個還沒找到的提示。
// - 新增彩蛋：在 EGGS 加一筆，firestore.rules 的彩蛋 id 清單也要加，觸發的地方呼叫 unlock('id')。
// - 開遊戲的彩蛋（貪吃蛇、點亮聖誕樹）由 App.vue 聽事件打開：openXmas() 送 'xmas-egg'。
import { ref, watch } from 'vue'
import { collection, doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { useAuth } from '@/stores/auth'
import { dizzy, glitch, nightSky } from './effects'

export const EGGS = [
  { id: 'snake', name: '貪吃蛇', hint: '網站載入的那兩秒，中間那個圖案好像可以點' },
  { id: 'merge', name: '科幹合成', hint: '科學會頁最上面的團體照，多滑幾次' },
  { id: 'konami', name: '綠色終端機', hint: '↑ ↑ ↓ ↓ ……一段很有名的密技（要用鍵盤）' },
  { id: 'console', name: '開發者', hint: '按 F12，打開開發者工具的主控台' },
  { id: 'breakout', name: '打磚塊', hint: '迷路的時候，把那個 404 敲掉' },
  { id: 'secret', name: '隱藏檔案', hint: 'ls 沒有列出全部的檔案' },
  { id: 'sudo', name: '權限不足', hint: '在終端機裡假裝自己是管理員' },
  { id: 'matrix', name: '代碼雨', hint: '終端機裡有一個電影名字的指令' },
  { id: 'teapot', name: '418', hint: '叫終端機泡杯咖啡' },
  { id: 'logo', name: '暈頭轉向', hint: '上面的 logo 連點好多下' },
  { id: 'theme', name: '眼睛還好嗎', hint: '太陽、月亮，切個不停' },
  { id: 'night', name: '夜貓子', hint: '凌晨還在逛科網' },
  { id: 'standee', name: '立牌', hint: '教師團隊裡，帶頭的那一位好像可以點' },
  { id: 'xmas', name: '點亮聖誕樹', hint: '聖誕節前後，首頁報頭多了一顆星星；終端機裡也種了一棵樹' }
]

/** 帳號裡的紀錄 { id: 解鎖時間（ISO） }；沒登入是空的 */
export const found = ref({})
/** 登入了沒（沒登入的解鎖不記錄） */
export const eggsSignedIn = ref(false)
// 沒登入時這次找到的（只在記憶體）
const sessionFound = new Set()

/** 找到過沒（帳號裡有，或這次沒登入時找到過）：給終端機判斷能不能重玩 */
export function isFound(id) {
  return !!found.value[id] || sessionFound.has(id)
}

/** 帳號裡找到幾個 */
export function foundCount() {
  return EGGS.filter((e) => found.value[e.id]).length
}

let myUid = ''

/** 解鎖彩蛋；第一次解鎖才會跳提示。回傳是不是新解鎖的 */
export function unlock(id) {
  const egg = EGGS.find((e) => e.id === id)
  if (!egg || isFound(id)) return false
  if (!myUid) {
    sessionFound.add(id)
    window.dispatchEvent(new CustomEvent('egg-unlocked', { detail: { egg, guest: true, count: 0, total: EGGS.length } }))
    return true
  }
  found.value = { ...found.value, [id]: new Date().toISOString() }
  // 已經記過（另一台裝置剛解鎖）會被規則擋掉，忽略就好
  setDoc(doc(db, 'users', myUid, 'eggs', id), { at: serverTimestamp() }).catch(() => {})
  window.dispatchEvent(new CustomEvent('egg-unlocked', { detail: { egg, count: foundCount(), total: EGGS.length } }))
  return true
}

// 登入／登出時換成那個帳號的紀錄
let unsubscribe = null
function watchAccount() {
  const { state } = useAuth()
  watch(
    () => state.user?.uid || '',
    (uid) => {
      unsubscribe?.()
      unsubscribe = null
      myUid = uid
      eggsSignedIn.value = !!uid
      found.value = {}
      if (!uid || !isFirebaseReady) return
      unsubscribe = onSnapshot(
        collection(db, 'users', uid, 'eggs'),
        (snap) => {
          const next = {}
          snap.forEach((d) => (next[d.id] = d.data().at?.toDate?.().toISOString() ?? new Date().toISOString()))
          // 剛解鎖、伺服器還沒回來的也留著
          for (const [k, v] of Object.entries(found.value)) if (!next[k]) next[k] = v
          found.value = next
        },
        (err) => console.error(err)
      )
    },
    { immediate: true }
  )
}

// ---------- 綠色終端機模式（Konami Code） ----------
export const termMode = ref(false)
export function setTermMode(on) {
  termMode.value = on
  document.documentElement.classList.toggle('mode-term', on)
}

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
let konamiAt = 0
function onKey(e) {
  if (e.target?.closest?.('input, textarea, [contenteditable]')) return
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
  konamiAt = k === KONAMI[konamiAt] ? konamiAt + 1 : k === KONAMI[0] ? 1 : 0
  if (konamiAt === KONAMI.length) {
    konamiAt = 0
    setTermMode(!termMode.value)
    unlock('konami')
  }
}

// ---------- 連點上方 logo（3 秒內 7 下） ----------
let logoClicks = []
function onClick(e) {
  if (!e.target?.closest?.('.site-header .brand')) return
  const now = Date.now()
  logoClicks = logoClicks.filter((t) => now - t < 3000)
  logoClicks.push(now)
  if (logoClicks.length >= 7) {
    logoClicks = []
    const mark = document.querySelector('.site-header .brand .mark')
    mark?.classList.remove('egg-spin')
    void mark?.offsetWidth
    mark?.classList.add('egg-spin')
    unlock('logo')
  }
}

// ---------- 狂切主題（6 秒內 8 次）：theme.js 切換時呼叫 ----------
let themeFlips = []
export function noteThemeFlip() {
  const now = Date.now()
  themeFlips = themeFlips.filter((t) => now - t < 6000)
  themeFlips.push(now)
  if (themeFlips.length >= 8) {
    themeFlips = []
    dizzy()
    unlock('theme')
  }
}

// ---------- F12 主控台：科徽 ASCII＋歡迎詞，打 cse.hello() 解鎖 ----------
function consoleBanner() {
  const art = [
    '   ▄▄▄▄▄▄   ▄▄▄▄▄▄  ▄▄▄▄▄▄▄',
    '  ██▀▀▀▀▀  ██▀▀▀▀▀  ██▀▀▀▀▀',
    '  ██       ▀█████▄  ██████ ',
    '  ██            ██  ██     ',
    '  ▀██████  ██████▀  ███████',
    '',
    '  台中高工資訊科  tcivs-cse'
  ].join('\n')
  const mono = 'font-family: JetBrains Mono, ui-monospace, monospace;'
  console.log(`%c${art}`, `${mono} font-size: 12px; line-height: 1.25; font-weight: 700;`)
  console.log('%c歡迎加入資訊科 👋', `${mono} font-size: 16px; font-weight: 700;`)
  console.log('%c會打開這裡的人，一定也會喜歡寫程式。試試看輸入 cse.hello()', `${mono} font-size: 12px; color: #8a8a8a;`)
  window.cse = Object.freeze({
    hello() {
      glitch()
      const fresh = unlock('console')
      return fresh ? '🥚 解鎖彩蛋「開發者」！網站還藏著其他的，去終端機打 eggs 看看' : '已經解鎖過了，去找找別的吧'
    },
    eggs() {
      if (!myUid) return '登入之後找到的彩蛋才會記在帳號裡'
      return `已經找到 ${foundCount()} / ${EGGS.length} 個彩蛋`
    }
  })
}

let started = false
export function initEggs() {
  if (started) return
  started = true
  try {
    localStorage.removeItem('cse-eggs')
  } catch (e) {}
  watchAccount()
  window.addEventListener('keydown', onKey)
  window.addEventListener('click', onClick, true)
  consoleBanner()
  // 凌晨 0 點到 5 點來逛：等載入畫面消失再跳提示
  const h = new Date().getHours()
  if (h < 5) setTimeout(() => { if (!isFound('night')) nightSky(); unlock('night') }, 3500)
}

// ---------- 點亮聖誕樹：報頭的星星（聖誕節期間）、終端機 unwrap 都會打開 ----------
export function openXmas() {
  window.dispatchEvent(new Event('xmas-egg'))
}
