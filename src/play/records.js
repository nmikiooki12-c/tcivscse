// 疊大樓的個人紀錄：存在這台裝置（localStorage cse-tower）。
// 只有自己打開「算進班上」時，今天最高的一局會上傳（src/play/board.js）。
import { reactive } from 'vue'

const KEY = 'cse-tower'

/** 大樓外觀：總共蓋滿幾層解鎖（need） */
export const SKINS = [
  { id: 'window', name: '校舍', desc: '每一層都有窗戶', need: 0 },
  { id: 'wire', name: '線框', desc: '還在畫設計圖', need: 100 },
  { id: 'server', name: '機櫃', desc: '一層一台伺服器', need: 300 },
  { id: 'binary', name: '二進位', desc: '亮燈的窗戶就是樓層的二進位', need: 600 }
]

const EMPTY = { best: 0, total: 0, games: 0, day: '', dayBest: 0, streak: 0, skin: 'window', sound: false, dayTaps: '', dayBy: '', join: '' }

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    const out = { ...EMPTY }
    for (const k of Object.keys(EMPTY)) if (typeof raw[k] === typeof EMPTY[k]) out[k] = raw[k]
    return out
  } catch {
    return { ...EMPTY }
  }
}

export const records = reactive(load())

export function saveRecords() {
  try {
    localStorage.setItem(KEY, JSON.stringify(records))
  } catch {
    // 無痕模式或空間滿了：這次開著的期間還是記得，只是關掉就沒了
  }
}

const yesterday = (day) => new Date(Date.parse(day + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10)

/** 換日了就把「今天最高」歸零；昨天沒玩，連續天數也斷了 */
export function rollDay(today) {
  if (records.day === today) return
  if (records.day && records.day !== yesterday(today)) records.streak = 0
  records.dayBest = 0
}

// dayTaps、dayBy：今天最高那一局的點擊紀錄、是哪個帳號玩的（沒登入是空的），之後才加入排行或補傳時用；join：哪個帳號打開了「算進班上」
/** 記下一局。回傳破了什麼紀錄、解鎖了哪些外觀，給結束畫面用 */
export function addGame({ floors, daily, today, taps = [], by = '' }) {
  const before = { best: records.best, dayBest: records.day === today ? records.dayBest : 0, total: records.total }
  records.games++
  records.total += floors
  records.best = Math.max(records.best, floors)
  if (daily) {
    if (records.day !== today) {
      records.streak = records.day === yesterday(today) ? records.streak + 1 : 1
      records.day = today
      records.dayBest = 0
    }
    if (floors > records.dayBest) {
      records.dayBest = floors
      records.dayTaps = taps.slice(0, 500).join(',')
      records.dayBy = by
    }
  }
  saveRecords()
  return {
    newBest: floors > before.best,
    newDayBest: daily && floors > before.dayBest,
    prevBest: before.best,
    unlocked: SKINS.filter((s) => s.need > before.total && s.need <= records.total)
  }
}
