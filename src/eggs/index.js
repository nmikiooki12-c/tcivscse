// 全站彩蛋：清單、解鎖紀錄、全站共用的觸發（Konami、F12 主控台、連點 logo、狂切主題、半夜來逛）。
//
// - 解鎖紀錄存在這台裝置的 localStorage（'cse-eggs' = { 彩蛋 id: 解鎖時間 }）。
//   登入目前只開放給科幹，所以先不存到帳號；之後開放學生登入再同步到 users/{uid}（要改 firestore.rules）。
// - 解鎖時送出 'egg-unlocked' 事件，EggToast 會跳出提示；終端機的 eggs 指令可以看收集進度。
// - 網頁上不寫出彩蛋怎麼觸發；hint 只在終端機打 eggs hint 時，隨機給一個還沒找到的提示。
// - 新增彩蛋：在 EGGS 加一筆，觸發的地方呼叫 unlock('id')。
import { ref } from 'vue'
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
  { id: 'standee', name: '立牌', hint: '教師團隊裡，帶頭的那一位好像可以點' }
]

const KEY = 'cse-eggs'
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch (e) {
    return {}
  }
}

/** { id: 解鎖時間（ISO） } */
export const found = ref(load())

export function isFound(id) {
  return !!found.value[id]
}

/** 解鎖彩蛋；第一次解鎖才會跳提示。回傳是不是新解鎖的 */
export function unlock(id) {
  const egg = EGGS.find((e) => e.id === id)
  if (!egg || found.value[id]) return false
  found.value = { ...found.value, [id]: new Date().toISOString() }
  try {
    localStorage.setItem(KEY, JSON.stringify(found.value))
  } catch (e) {}
  const count = EGGS.filter((e) => found.value[e.id]).length
  window.dispatchEvent(new CustomEvent('egg-unlocked', { detail: { egg, count, total: EGGS.length } }))
  return true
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
      const n = EGGS.filter((e) => found.value[e.id]).length
      return `已經找到 ${n} / ${EGGS.length} 個彩蛋`
    }
  })
}

let started = false
export function initEggs() {
  if (started) return
  started = true
  window.addEventListener('keydown', onKey)
  window.addEventListener('click', onClick, true)
  consoleBanner()
  // 凌晨 0 點到 5 點來逛：等載入畫面消失再跳提示
  const h = new Date().getHours()
  if (h < 5) setTimeout(() => { if (!found.value.night) nightSky(); unlock('night') }, 3500)
}
