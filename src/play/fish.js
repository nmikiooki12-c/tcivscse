// 水溝釣魚的規則：不碰畫面、不碰儲存。時間（now）和亂數（rnd）都從外面傳進來，測試才算得準。
// 兩支竿子可以同時放：hand 手上那支釣近的，stand 架著的那支釣遠的。
// 上鉤之後不會跑掉，關掉網頁、晚點回來拉也可以。
const SEC = 1e3
const MIN = 60e3

export const SLOTS = ['hand', 'stand']
export const QUICK = 1500 // 沉下去後多快拉起來算「剛剛好」
const NIB = 700 // 浮標假動作多長，這時候拉就是拉太早
const FIRST_MS = 3 * SEC // 第一竿特別快，讓人馬上知道怎麼玩
const FED = 4 // 貓吃幾條魚會留下東西

/** 丟到哪裡：min–max 等多久、need 釣過幾次解鎖、odd 釣到怪東西的機率、items 釣得到的東西和比重 */
export const SPOTS = [
  { id: 'near', name: '腳邊', slot: 'hand', min: 4 * SEC, max: 11 * SEC, need: 0, odd: 0.05, items: { slipper: 4, can: 4, pen: 4, exam: 4, fish: 3 } },
  { id: 'mid', name: '溝中間', slot: 'hand', min: 40 * SEC, max: 80 * SEC, need: 5, odd: 0.12, items: { hook: 4, umbrella: 4, bento: 4, ball: 4, glasses: 4, fish: 4 } },
  { id: 'far', name: '對面', slot: 'stand', min: 12 * MIN, max: 18 * MIN, need: 12, odd: 0.3, items: { turtle: 4, chair: 4, cone: 4, duck: 4, bottle: 4, fish: 3 } },
  { id: 'pipe', name: '水管裡', slot: 'stand', min: 100 * MIN, max: 140 * MIN, need: 20, odd: 0.45, items: { cover: 4, bike: 4, trophy: 4, clock: 4, sign: 4, bigfish: 3 } }
]

/** 普通的東西 */
export const THINGS = [
  { id: 'slipper', name: '左腳的藍白拖', desc: '右腳的不在這裡。' },
  { id: 'can', name: '空罐', desc: '搖一搖，裡面有水。本來就有水。' },
  { id: 'pen', name: '沒水的原子筆', desc: '泡在水裡，還是沒水。' },
  { id: 'exam', name: '上禮拜的考卷', desc: '分數泡糊了，算你運氣好。' },
  { id: 'fish', name: '一條魚', desc: '牠也很意外。' },
  { id: 'hook', name: '別人的魚鉤', desc: '對面也有人在釣，你們互相拉了很久。' },
  { id: 'umbrella', name: '開花的雨傘', desc: '放學那天風很大。' },
  { id: 'bento', name: '便當盒', desc: '洗過了，水溝洗的。' },
  { id: 'ball', name: '躲避球', desc: '它躲得很好。' },
  { id: 'glasses', name: '眼鏡', desc: '主人還在找。看不清楚，所以找不到。' },
  { id: 'turtle', name: '烏龜', desc: '牠看了你一眼，自己走回去了。' },
  { id: 'chair', name: '課椅', desc: '班上一直少一張，原來在這裡。' },
  { id: 'cone', name: '三角錐', desc: '它在水裡提醒大家，這裡有水。' },
  { id: 'duck', name: '鴨子', desc: '真的鴨子。牠只是剛好在那裡。' },
  { id: 'bottle', name: '瓶中信', desc: '打開來寫著：不要在這裡釣魚。' },
  { id: 'cover', name: '水溝蓋', desc: '釣起來之後，那裡現在有一個洞。' },
  { id: 'bike', name: '腳踏車', desc: '鎖還鎖得好好的。' },
  { id: 'trophy', name: '獎盃', desc: '第四名。' },
  { id: 'clock', name: '鬧鐘', desc: '還在響。它響了很久。' },
  { id: 'sign', name: '禁止釣魚的牌子', desc: '現在沒有規定了。' },
  { id: 'bigfish', name: '很大的魚', desc: '牠把你看了一遍，決定放你走。' }
]
/** 怪東西：哪裡都可能釣到。night：只有晚上釣得到 */
export const ODDS = [
  { id: 'moon', name: '水裡的月亮', desc: '天上的還在，不用緊張。', night: true },
  { id: 'me', name: '你的倒影', desc: '牠先放手了。' },
  { id: 'water', name: '一點水', desc: '技術很好，可惜沒有帶杯子。' },
  { id: 'hours', name: '你的三小時', desc: '原來花在這裡。' },
  { id: 'ufo', name: '不明物體', desc: '牠問你加油站怎麼走。' },
  { id: 'plug', name: '水溝的塞子', desc: '拔起來之後，水開始變少。' }
]
export const BONE = { id: 'bone', name: '魚骨頭', desc: '貓給的。牠覺得這樣算還你了。' }
/** 圖鑑最後一格：這條水溝裡沒有，永遠是問號 */
export const MISSING = { id: 'slipper-right', name: '右腳的藍白拖', desc: '' }
export const BOOK = [...THINGS, ...ODDS, BONE]

/** 今天的水溝：每天換一種，大家都一樣。half 等的時間少一半、odd 怪東西的機率倍數、more 特別多的東西 */
export const DAYS = [
  { id: 'clear', name: '水很清', desc: '看得到底，底下什麼都沒有。' },
  { id: 'rain', name: '下雨', desc: '東西都沖下來了，等的時間少一半。', half: ['near', 'mid', 'far', 'pipe'] },
  { id: 'mop', name: '有人在洗拖把', desc: '水是灰的，怪東西多一倍。', odd: 2 },
  { id: 'meeting', name: '魚在開會', desc: '今天特別多魚，貓很早就來了。', more: { fish: 4 } },
  { id: 'flow', name: '水管通了', desc: '水管裡等的時間少一半。', half: ['pipe'] },
  { id: 'dodge', name: '有人在打躲避球', desc: '溝中間等的時間少一半，球一直掉下來。', half: ['mid'], more: { ball: 3 } },
  { id: 'rival', name: '對面也有人在釣', desc: '對面等的時間少一半，魚鉤一直勾到。', half: ['far'], more: { hook: 3 } }
]
/** 照台灣日期換；每過一週多跳一格，同一個星期幾才不會永遠碰到同一種 */
export function dayAt(now) {
  const d = Math.floor((now + 8 * 3600e3) / 864e5)
  return DAYS[(d + Math.floor(d / 7) + 6) % 7]
}
/** 台灣時間幾點（0–23.99），畫天色和月亮用 */
export const hourAt = (now) => ((now / 3600e3 + 8) % 24 + 24) % 24
export const isNight = (now) => hourAt(now) >= 18 || hourAt(now) < 6

export const spotOf = (id) => SPOTS.find((s) => s.id === id) ?? null
export const entryOf = (id) => BOOK.find((b) => b.id === id) ?? null
export const isOpen = (fish, id) => fish.total >= (spotOf(id)?.need ?? Infinity)
/** 大概等多久（畫面上寫的） */
export const waitMs = (spot, day) => ((spot.min + spot.max) / 2) * (day.half?.includes(spot.id) ? 0.5 : 1)
/** 運氣太差的保底：連續這麼多次普通的，下一次一定是怪的 */
export const pity = (spot) => Math.ceil(2 / spot.odd)

// spot 是現在選的地方，hand 是手上那支上次丟哪裡（架好遠的之後自己切回去）
export const newFish = () => ({ lines: { hand: null, stand: null }, spot: 'near', hand: 'near', total: 0, early: 0, fed: 0, streak: 0, same: 0, book: {}, dry: {} })

const count = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0)

/** 讀回存檔：壞掉的竿子當沒丟，手機時間往回調的當成剛丟下去 */
export function cleanFish(raw, now) {
  const f = newFish()
  if (!raw || typeof raw !== 'object') return f
  for (const k of ['total', 'early', 'fed', 'streak', 'same']) f[k] = count(raw[k])
  for (const b of BOOK) if (count(raw.book?.[b.id])) f.book[b.id] = count(raw.book[b.id])
  for (const s of SPOTS) if (count(raw.dry?.[s.id])) f.dry[s.id] = count(raw.dry[s.id])
  if (isOpen(f, raw.spot)) f.spot = raw.spot
  if (raw.hand === 'mid' && isOpen(f, 'mid')) f.hand = 'mid'
  for (const slot of SLOTS) {
    const l = raw.lines?.[slot]
    const s = spotOf(l?.spot)
    if (!s || s.slot !== slot || !Number.isFinite(l.at) || !(l.ms > 0)) continue
    f.lines[slot] = { spot: s.id, at: Math.min(l.at, now), ms: Math.min(l.ms, s.max), nibs: Array.isArray(l.nibs) ? l.nibs.filter((n) => n > 0 && n < l.ms).slice(0, 4) : [] }
  }
  return f
}

/** 甩竿。丟不了（那支還在水裡、還沒解鎖）回傳 false */
export function cast(fish, id, now, rnd = Math.random, day = dayAt(now)) {
  const s = spotOf(id)
  if (!s || !isOpen(fish, id) || fish.lines[s.slot]) return false
  if (!fish.total) {
    fish.lines[s.slot] = { spot: id, at: now, ms: FIRST_MS, nibs: [] }
    return true
  }
  const ms = Math.round((s.min + rnd() * (s.max - s.min)) * (day.half?.includes(id) ? 0.5 : 1))
  // 手上那支才有假動作；架著的要等很久，被騙一次太慘
  const nibs = []
  if (s.slot === 'hand') {
    for (let k = Math.floor(rnd() * 3); k > 0; k--) {
      const at = Math.round(ms * (0.25 + rnd() * 0.6))
      if (at > 900 && at + NIB + 500 < ms && nibs.every((n) => Math.abs(n - at) > NIB + 300)) nibs.push(at)
    }
  }
  fish.lines[s.slot] = { spot: id, at: now, ms, nibs }
  return true
}

/** 一支竿子現在的樣子：null 沒丟；kind 是 wait（等）、nibble（假動作）、bite（上鉤了） */
export function look(fish, slot, now) {
  const l = fish.lines[slot]
  if (!l) return null
  const t = now - l.at
  const kind = t >= l.ms ? 'bite' : l.nibs.some((n) => t >= n && t < n + NIB) ? 'nibble' : 'wait'
  return { spot: l.spot, at: l.at, kind, left: Math.max(0, l.ms - t), since: t - l.ms }
}

function weigh(pool, rnd) {
  let n = rnd() * pool.reduce((a, [, w]) => a + w, 0)
  return (pool.find(([, w]) => (n -= w) < 0) ?? pool.at(-1))[0]
}
function choose(fish, spot, now, rnd, day) {
  if (!fish.total) return 'slipper'
  const rate = Math.min(0.9, spot.odd * (day.odd ?? 1) * (1 + 0.25 * Math.min(4, fish.streak)))
  if (rnd() < rate || (fish.dry[spot.id] ?? 0) >= pity(spot)) {
    const can = ODDS.filter((o) => !o.night || isNight(now))
    const fresh = can.filter((o) => !fish.book[o.id])
    return weigh((fresh.length ? fresh : can).map((o) => [o.id, 1]), rnd)
  }
  let pool = Object.entries(spot.items).map(([id, w]) => [id, w * (day.more?.[id] ?? 1)])
  // 連續三次都是釣過的，下一次給沒釣過的
  const fresh = pool.filter(([id]) => !fish.book[id])
  if (fish.same >= 3 && fresh.length) pool = fresh
  return weigh(pool, rnd)
}
function record(fish, id) {
  const first = !fish.book[id]
  fish.book[id] = (fish.book[id] ?? 0) + 1
  return first
}

/**
 * 拉起來。回傳發生了什麼：null 沒丟／wait 還沒動靜（竿子留著）／early 拉太早，空的／
 * catch 釣到了：id、first 第一次、odd 怪東西、quick 剛剛好、opened 新解鎖的地方、gift 貓有沒有留下東西
 */
export function pull(fish, slot, now, rnd = Math.random, day = dayAt(now)) {
  const s = look(fish, slot, now)
  if (!s) return null
  if (s.kind === 'wait') return { type: 'wait', left: s.left }
  fish.lines[slot] = null
  if (s.kind === 'nibble') {
    fish.early++
    fish.streak = 0
    return { type: 'early', spot: s.spot }
  }
  const spot = spotOf(s.spot)
  const quick = s.since <= QUICK
  if (slot === 'hand') fish.streak = quick ? fish.streak + 1 : 0
  const id = choose(fish, spot, now, rnd, day)
  const odd = ODDS.some((o) => o.id === id)
  const before = fish.total
  fish.total++
  fish.dry[spot.id] = odd ? 0 : (fish.dry[spot.id] ?? 0) + 1
  const first = record(fish, id)
  fish.same = first ? 0 : fish.same + 1
  let gift = null
  if (id === 'fish' && ++fish.fed % FED === 0) gift = { id: BONE.id, first: record(fish, BONE.id) }
  return { type: 'catch', id, spot: spot.id, first, odd, quick, streak: fish.streak, gift, opened: SPOTS.filter((x) => x.need > before && x.need <= fish.total) }
}

/** 不等了，把線收回來。已經上鉤的不能用這個（用 pull） */
export function reel(fish, slot, now) {
  const s = look(fish, slot, now)
  if (!s || s.kind === 'bite') return false
  fish.lines[slot] = null
  return true
}

/** 有幾支竿子上鉤了 */
export const bites = (fish, now) => SLOTS.filter((s) => look(fish, s, now)?.kind === 'bite').length
export const found = (fish) => BOOK.filter((b) => fish.book[b.id]).length
