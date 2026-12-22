// 疊大樓的班級排行：每個人今天最高的一局加進自己班，只公開各班總和（towerBoard/{yyyymmdd}）。
// - 自己打開「算進班上」才會上傳（records.join 記是哪個帳號開的），可以隨時關掉
// - 個人紀錄（towerPlayers/{uid}）一人一份、隔天蓋掉，只有本人和管理員讀得到
// - 每人最多算 MAX_FLOORS 層：人多一起玩才會贏，灌分也只多這麼多。規則在 firestore.rules，數字要一起改
// - 預覽網址不能登入、也不能動正式資料，所以用存在記憶體裡的假資料
import { computed, reactive } from 'vue'
import { doc, getDoc, increment, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { isPreviewHost, nowMs } from '@/constants/beta'
import { useAuth } from '@/stores/auth'
import { CLASS_CHOICES, classOfUser, isCseStudentEmail } from '@/utils/studentClass'
import { VERSION, dayKey, floorsOf } from './tower'
import { records, saveRecords } from './records'

export const MAX_FLOORS = 100
const docId = (day) => day.replaceAll('-', '')
const dayBefore = (day) => dayKey(Date.parse(`${day}T00:00:00+08:00`) - 12 * 3600e3)

export const board = reactive({
  status: 'loading', // loading | ready | error
  day: '',
  rows: toRows({}), // 高的在前面：{ code, name, floors, people }
  winner: null, // 昨天第一名
  mine: 0, // 我今天已經算進班上的層數
  sending: false,
  failed: false // 上一次沒傳上去
})

const { state: auth } = useAuth()

/** 我的班（只有資訊科學生帳號有）；還沒同意條款的新帳號先不算 */
export const myClass = computed(() => {
  if (!auth.user || auth.needsTerms || !isCseStudentEmail(auth.user.email)) return null
  return classOfUser(auth.user.email, auth.classCode)
})
export const joined = computed(() => !!myClass.value && records.join === auth.user.uid)
export const myRank = computed(() => board.rows.findIndex((r) => r.code === myClass.value?.code) + 1)

function toRows(data) {
  const int = (v) => (Number.isInteger(v) && v > 0 ? v : 0)
  return CLASS_CHOICES.map((c) => ({ code: c.code, name: c.name, floors: int(data[c.code]?.floors), people: int(data[c.code]?.people) })).sort(
    (a, b) => b.floors - a.floors
  )
}

// ---------- 讀寫 ----------
const sample = isPreviewHost()
  ? { today: { C305301: { floors: 486, people: 13 }, C305201: { floors: 452, people: 14 }, C305102: { floors: 318, people: 11 }, C305202: { floors: 275, people: 8 }, C305101: { floors: 96, people: 4 } }, before: { C305201: { floors: 1024, people: 27 } }, mine: 0 }
  : null

async function readDay(day) {
  if (sample) return day === dayKey(nowMs()) ? sample.today : sample.before
  if (!isFirebaseReady) throw new Error('no firebase')
  const snap = await getDoc(doc(db, 'towerBoard', docId(day)))
  return snap.exists() ? snap.data() : {}
}

let loadedAt = 0
export async function loadBoard() {
  const day = dayKey(nowMs())
  try {
    const [now, before] = await Promise.all([readDay(day), board.day === day ? null : readDay(dayBefore(day))])
    board.rows = toRows(now)
    if (before) {
      const top = toRows(before)[0]
      board.winner = top.floors ? top : null
    }
    if (board.day !== day) board.mine = 0 // 換日了，重新算
    board.day = day
    board.status = 'ready'
    loadedAt = nowMs()
  } catch (err) {
    console.error(err)
    board.status = 'error'
  }
}

/** 把一局算進班上；沒有比今天已經算的高就不寫。回傳今天算進班上的層數：之前、現在 */
async function write({ floors, taps }) {
  const { uid } = auth.user
  const best = Math.min(floors, MAX_FLOORS)
  const code = myClass.value.code
  if (sample) {
    const row = (sample.today[code] ??= { floors: 0, people: 0 })
    const before = sample.mine
    if (best > before) {
      row.floors += best - before
      row.people += before ? 0 : 1
      sample.mine = best
    }
    return { before, now: sample.mine }
  }
  const day = docId(dayKey(nowMs()))
  const ref = doc(db, 'towerPlayers', uid)
  const snap = await getDoc(ref)
  const old = snap.exists() && snap.data().day === Number(day) ? snap.data() : null
  const before = old?.floors ?? 0
  if (best <= before) return { before, now: before }
  const cls = old?.cls ?? code // 同一天不能換班
  const batch = writeBatch(db)
  batch.set(ref, {
    day: Number(day),
    cls,
    floors: best,
    taps: (best === MAX_FLOORS ? taps.slice(0, MAX_FLOORS) : taps).join(','),
    v: VERSION,
    at: serverTimestamp()
  })
  // 用 increment：同學同時上傳也不會互相蓋掉
  batch.set(doc(db, 'towerBoard', day), { [cls]: { floors: increment(best - before), people: increment(before ? 0 : 1) } }, { merge: true })
  await batch.commit()
  return { before, now: best }
}

/** 這台裝置今天最高的一局，而且是自己（或還沒登入時）玩的 */
function localBest() {
  if (records.day !== dayKey(nowMs()) || !records.dayBest || !records.dayTaps) return null
  if (records.dayBy && records.dayBy !== auth.user?.uid) return null
  return { floors: records.dayBest, taps: records.dayTaps.split(',').map(Number) }
}

/**
 * 上傳今天最高的一局（剛結束的這局 game 或之前存的），再更新排行。
 * 回傳這次幫班上多加了幾層；沒加入、沒傳上去回 null
 */
export async function syncBoard(game = null) {
  if (!joined.value || board.sending) return null
  const local = localBest()
  const fresh = game && game.key === `d:${dayKey(nowMs())}` ? { floors: floorsOf(game), taps: [...game.taps] } : null
  const best = [fresh, local].filter((g) => g?.floors).sort((a, b) => b.floors - a.floors)[0] ?? { floors: 0, taps: [] }
  const { uid } = auth.user
  // 沒有比今天算進班上的高：不用讀也不用寫，排行一分鐘內看過的也不重讀（免費額度每天 5 萬次讀取）
  if (board.day === dayKey(nowMs()) && board.mine && Math.min(best.floors, MAX_FLOORS) <= board.mine) {
    if (nowMs() - loadedAt > 60000) await loadBoard()
    return 0
  }
  board.sending = true
  board.failed = false
  try {
    const { before, now } = await write(best)
    await loadBoard()
    if (auth.user?.uid !== uid) return null
    board.mine = now
    return now - before
  } catch (err) {
    console.error(err)
    board.failed = true
    return null
  } finally {
    board.sending = false
  }
}

export function setJoin(on) {
  records.join = on && auth.user ? auth.user.uid : ''
  saveRecords()
  return on ? syncBoard() : null
}

/** 換帳號、登出：上一個人的層數不能留在畫面上 */
export function resetMine() {
  board.mine = 0
  board.failed = false
}
