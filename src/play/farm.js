// 資訊科農場的規則：不碰畫面、不碰儲存。時間（now）和亂數（rnd）都從外面傳進來，測試才算得準。
// 田是一座機櫃：兩排、每排三格。關掉網頁也會繼續長（只記什麼時候種的），不會枯死，也沒有要賺的錢。
const MIN = 60e3

export const PLOTS = 6
export const ROW = 3
const FIRST_MS = 10e3 // 第一顆蔥長特別快，讓人馬上知道怎麼玩

/** 種子：ms 長多久、need 收成幾次解鎖、odd 會變成哪一種怪作物、rate 變怪的機率（種越久的越容易） */
export const CROPS = [
  { id: 'onion', name: '蔥', ms: MIN, need: 0, odd: 'flower', rate: 0.08, desc: '煮泡麵用。泡麵要自己買。' },
  { id: 'radish', name: '蘿蔔', ms: 5 * MIN, need: 3, odd: 'r404', rate: 0.12, desc: '很普通的蘿蔔。拔得出來就不錯了。' },
  { id: 'bean', name: '豆子', ms: 15 * MIN, need: 8, odd: 'semicolon', rate: 0.16, desc: '每一顆後面都要記得加分號。' },
  { id: 'melon', name: '西瓜', ms: 30 * MIN, need: 14, odd: 'bsod', rate: 0.2, desc: '機房冷氣夠強，放著就是冰的。' },
  { id: 'ram', name: '記憶體', ms: 50 * MIN, need: 20, odd: 'loop', rate: 0.25, desc: '剛好長一節課。開兩個分頁就用完了。' },
  { id: 'gpu', name: '顯示卡', ms: 480 * MIN, need: 28, odd: 'unsaved', rate: 0.35, desc: '睡前種，早上收。還是比排隊買快。' }
]

/** 怪作物 */
export const ODDS = [
  { id: 'flower', name: '在我電腦上會動的花', desc: '只有你看得到它開花。分享給同學，對方看到的是枯的。' },
  { id: 'r404', name: '404 蘿蔔', desc: '拔起來，什麼都沒有。' },
  { id: 'semicolon', name: '少一個分號的豆子', desc: '它一顆出錯，整排一起枯掉。' },
  { id: 'bsod', name: '藍屏西瓜', desc: '剖開是藍的，裡面還有一張哭臉。' },
  { id: 'loop', name: '無限迴圈藤', desc: '永遠長到 99%，只能自己把它停掉。' },
  { id: 'unsaved', name: '沒存檔番薯', desc: '收成的瞬間變回種子。你種的明明是顯示卡。' }
]

export const BOOK = [...CROPS, ...ODDS]
export const cropOf = (id) => CROPS.find((c) => c.id === id) ?? null
export const entryOf = (id) => BOOK.find((b) => b.id === id) ?? null
const isOdd = (id) => ODDS.some((o) => o.id === id)

/** 運氣太差的保底：連續收到這麼多顆普通的，下一顆一定是怪的 */
export const pity = (crop) => Math.ceil(2 / crop.rate)

export const newFarm = () => ({ plots: Array(PLOTS).fill(null), seed: 'onion', total: 0, bugs: 0, book: {}, dry: {} })

const count = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0)

/** 讀回存檔：壞掉的格子當空的，手機時間往回調的當成剛種下去 */
export function cleanFarm(raw, now) {
  const f = newFarm()
  if (!raw || typeof raw !== 'object') return f
  f.total = count(raw.total)
  f.bugs = count(raw.bugs)
  for (const b of BOOK) if (count(raw.book?.[b.id])) f.book[b.id] = count(raw.book[b.id])
  for (const c of CROPS) if (count(raw.dry?.[c.id])) f.dry[c.id] = count(raw.dry[c.id])
  if (isOpen(f, raw.seed)) f.seed = raw.seed
  for (let i = 0; i < PLOTS; i++) {
    const p = raw.plots?.[i]
    const crop = cropOf(p?.c)
    if (!crop || !Number.isFinite(p.at) || !(p.ms > 0)) continue
    f.plots[i] = {
      c: crop.id,
      at: Math.min(p.at, now),
      ms: Math.min(p.ms, crop.ms),
      odd: p.odd === true,
      bug: p.bug > 0 && p.bug < 1 ? p.bug : 0,
      ugly: p.ugly === true
    }
  }
  return f
}

/** 這種種子解鎖了沒 */
export function isOpen(farm, id) {
  const crop = cropOf(id)
  return !!crop && farm.total >= crop.need
}

const rowOf = (i) => Math.floor(i / ROW)
const isDone = (p, now) => !!p && now - p.at >= p.ms
const isCulprit = (p, now) => !!p && p.c === 'bean' && p.odd && isDone(p, now)

/** 這一排有沒有「少一個分號」的豆子：有的話整排看起來都是枯的 */
export const isRowDown = (farm, row, now) => farm.plots.some((p, i) => rowOf(i) === row && isCulprit(p, now))

/** 種下去。種不了（有東西、還沒解鎖）回傳 false */
export function plant(farm, i, id, now, rnd = Math.random) {
  const crop = cropOf(id)
  if (!crop || !(i in farm.plots) || farm.plots[i] || !isOpen(farm, id)) return false
  if (!farm.total) {
    farm.plots[i] = { c: id, at: now, ms: FIRST_MS, odd: false, bug: 0, ugly: false }
    return true
  }
  let odd = rnd() < crop.rate || (farm.dry[id] ?? 0) >= pity(crop)
  // 同一排只會有一顆少分號的，不然找到一顆還是枯的
  if (id === 'bean' && farm.plots.some((p, k) => rowOf(k) === rowOf(i) && p?.c === 'bean' && p.odd)) odd = false
  const bug = rnd() < 0.35 ? 0.25 + rnd() * 0.5 : 0
  farm.plots[i] = { c: id, at: now, ms: crop.ms, odd, bug, ugly: false }
  return true
}

/** 一格現在的樣子：kind 是 empty（空的）、growing（在長）、ready（可以收）、stuck（卡在 99%） */
export function look(farm, i, now) {
  const p = farm.plots[i]
  if (!p) return { kind: 'empty', p: 0, left: 0, bug: false, ugly: false, down: false }
  const done = isDone(p, now)
  const stuck = done && p.odd && p.c === 'ram'
  const part = Math.min(1, Math.max(0, (now - p.at) / p.ms))
  const bug = p.bug > 0 && part >= p.bug
  return {
    kind: stuck ? 'stuck' : done ? 'ready' : 'growing',
    p: stuck ? 0.99 : part,
    left: Math.max(0, p.at + p.ms - now),
    bug,
    ugly: p.ugly || (bug && done),
    down: isRowDown(farm, rowOf(i), now)
  }
}

function collect(farm, i, now) {
  const p = farm.plots[i]
  const crop = cropOf(p.c)
  const id = p.odd ? crop.odd : crop.id
  const before = farm.total
  const first = !farm.book[id]
  farm.total++
  farm.book[id] = (farm.book[id] ?? 0) + 1
  farm.dry[crop.id] = p.odd ? 0 : (farm.dry[crop.id] ?? 0) + 1
  // 沒存檔：變回種子，自己重長一次（這次一定是普通的）
  farm.plots[i] = id === 'unsaved' ? { c: crop.id, at: now, ms: crop.ms, odd: false, bug: 0, ugly: false } : null
  return { type: 'harvest', id, odd: p.odd, first, ugly: p.ugly, unlocked: CROPS.filter((c) => c.need > before && c.need <= farm.total) }
}

/**
 * 點一格。回傳發生了什麼：
 * empty 空的／wait 還在長／bug 抓到蟲／wrong 這顆有分號／stuck 卡在 99%／harvest 收成（id、first、unlocked）
 */
export function tap(farm, i, now) {
  const p = farm.plots[i]
  if (!p) return { type: 'empty' }
  const s = look(farm, i, now)
  if (s.down) return isCulprit(p, now) ? collect(farm, i, now) : { type: 'wrong' }
  if (s.bug) {
    p.ugly = s.ugly
    p.bug = 0
    farm.bugs++
    return { type: 'bug' }
  }
  if (s.kind === 'stuck') return { type: 'stuck' }
  if (s.kind === 'ready') return collect(farm, i, now)
  return { type: 'wait' }
}

/** 把卡在 99% 的藤停掉，算收成一次 */
export const stop = (farm, i, now) => (look(farm, i, now).kind === 'stuck' ? collect(farm, i, now) : null)

/** 還在長的可以拔掉重種（種錯八小時的顯示卡時用） */
export function pull(farm, i, now) {
  if (look(farm, i, now).kind !== 'growing') return false
  farm.plots[i] = null
  return true
}

/** 整座農場的概況：幾格可以收、最快還要多久（沒有在長的是 null） */
export function summary(farm, now) {
  const all = farm.plots.map((_, i) => look(farm, i, now))
  const growing = all.filter((s) => s.kind === 'growing')
  return {
    planted: all.filter((s) => s.kind !== 'empty').length,
    ready: all.filter((s) => s.kind === 'ready' || s.kind === 'stuck').length,
    next: growing.length ? Math.min(...growing.map((s) => s.left)) : null
  }
}

export const found = (farm) => BOOK.filter((b) => farm.book[b.id]).length
export const foundOdd = (farm) => Object.keys(farm.book).filter(isOdd).length

/** 剩下的時間寫成「42 秒」「12 分」「8 小時」，不足的往上進位 */
export function shortTime(ms) {
  const s = Math.ceil(ms / 1000)
  if (s < 60) return `${s} 秒`
  if (s <= 60 * 60) return `${Math.ceil(s / 60)} 分`
  return `${Math.ceil(s / 3600)} 小時`
}
