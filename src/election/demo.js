// 只給預覽網址用的假選舉：資料記在記憶體，重新整理就回到一開始。正式網站不會下載這個檔案（store.js 動態載入）。
// 名字、帳號（座號 9x）、照片、票數都是編的。
import { defaultElection, tw } from './logic'

const EID = '116'
const Y = 2027
export const CLOCK = {
  soon: tw(Y, 3, 26, 12),
  apply: tw(Y, 4, 8, 12),
  review: tw(Y, 4, 17, 8),
  list: tw(Y, 4, 19, 12),
  vote: tw(Y, 4, 23, 15),
  result: tw(Y, 4, 23, 18)
}

const svg = (w, h, body) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`
/** 假照片：灰階的人形，一看就知道不是真人 */
const face = (bg, fg, hair) => svg(300, 400, `<rect width="300" height="400" fill="${bg}"/><path d="M30 400c0-88 54-128 120-128s120 40 120 128z" fill="${fg}"/><rect x="126" y="226" width="48" height="66" rx="22" fill="${fg}"/><ellipse cx="150" cy="172" rx="62" ry="74" fill="${fg}"/>${hair ? `<path d="M84 172c-8-84 34-100 70-98 44 2 72 30 62 102-10-34-30-52-62-52-34 0-60 14-70 48z" fill="${hair}"/>` : ''}`)
const FACES = [face('#dcd8e6', '#8f87a3', '#4a4360'), face('#e6e2da', '#a39a87', '#5b523f'), face('#d8dfe6', '#8796a3', '#3f4d5b'), face('#e2e2e2', '#9a9a9a', '#444444'), face('#e4dbe4', '#a08aa0', '#54415a'), face('#dbe4de', '#8aa092', '#41544a')]

/** 預覽用：不用自己找照片，直接放一張假的 */
export const fakePhoto = (kind) => (kind === 'board' ? board('資訊一甲', NUM.C305101.votes, NUM.C305101.invalid) : FACES[kind === 'vice' ? 5 : 4])

const JENG = [[4, 5, 36, 5], [20, 5, 20, 35], [20, 20, 33, 20], [9, 20, 9, 35], [2, 35, 38, 35]]
/** 假的黑板：粉筆寫的正字 */
function board(cls, votes, invalid) {
  const row = (label, n, y) => {
    let marks = ''
    for (let i = 0; i < n; i++) {
      const [x1, y1, x2, y2] = JENG[i % 5]
      const ox = 190 + Math.floor(i / 5) * 62
      marks += `<line x1="${ox + x1}" y1="${y + y1 - 30}" x2="${ox + x2}" y2="${y + y2 - 30}"/>`
    }
    return `<text x="40" y="${y + 6}" font-size="38">${label}</text><g stroke="#f2f4ee" stroke-width="4.5" stroke-linecap="round">${marks}</g>`
  }
  const labels = [...votes.map((v, i) => [`${i + 1} 號`, v]), ['廢票', invalid]]
  return svg(800, 500, `<rect width="800" height="500" fill="#2f4a3f"/><rect x="8" y="8" width="784" height="484" fill="none" stroke="#8a6a45" stroke-width="16"/><g fill="#f2f4ee" font-family="sans-serif"><text x="40" y="80" font-size="34">${cls}　正副總幹投票（假照片）</text>${labels.map(([l, n], i) => row(l, n, 180 + i * 90)).join('')}</g>`)
}

const P = (id, name, cls, photo, vice, viceName, viceCls, vicePhoto, platform, extra = {}) => ({
  [`pairs/${id}`]: { name, cls, photo, vice, viceOk: !!viceName, viceName, viceCls, vicePhoto, platform, status: 'new', note: '', no: 0, createdAt: tw(Y, 4, 3, 12), updatedAt: tw(Y, 4, 5, 20), ...extra }
})
const TEXT_A = '（範例文字）\n1. 科集會改成每月一次，上一次的提問下一次一定回覆。\n2. 段考前兩週開放晚自習問問題，學長姐排班。\n3. 科費每個月公布一次，不用等到學期末。'
const TEXT_B = '（範例文字）\n1. 科服設計開放投票，前三名一起打樣。\n2. 跟其他科合辦一場電競賽，報名費全部進科費。\n3. 專題展提早一個月借場地，讓一二年級也能進場看。'
const pairA = (x) => P('u510693', '王測試', 'C305101', FACES[0], 'u510794', '李範例', 'C305102', FACES[1], TEXT_A, x)
const pairB = (x) => P('u510795', '張樣本', 'C305102', FACES[2], 'u510696', '林假設', 'C305101', FACES[3], TEXT_B, x)
const pairC = (x) => P('u510697', '趙示範', 'C305101', FACES[4], 'u510792', '', '', '', '（範例文字）\n想找你一起參選。政見先寫了兩點，你同意之後我們再一起改。', x)
const seat = (who, pair) => ({ [`seats/${who}`]: { pair, at: tw(Y, 4, 5) } })

const NUM = {
  C305101: { size: 36, cast: 35, votes: [20, 14], invalid: 1 },
  C305102: { size: 37, cast: 36, votes: [15, 20], invalid: 1 },
  C305201: { size: 35, cast: 33, votes: [18, 13], invalid: 2 },
  C305202: { size: 36, cast: 34, votes: [19, 14], invalid: 1 }
}
const REP = { C305101: 'u510691', C305102: 'u510790', C305201: 'u410690', C305202: 'u410790' }
const NAME = { C305101: '資訊一甲', C305102: '資訊一乙', C305201: '資訊二甲', C305202: '資訊二乙' }
function report(cls, status, reply = '') {
  const n = NUM[cls]
  const count = { ...n, shots: 1, note: '', by: `uid-${REP[cls]}`, acct: REP[cls], at: tw(Y, 4, 23, 14, 20), ver: 1 }
  return {
    [`reports/${cls}`]: { ...count, status, reply },
    [`reports/${cls}/history/1`]: count,
    [`reports/${cls}/shots/1-0`]: { data: board(NAME[cls], n.votes, n.invalid) }
  }
}
const LOG = (i, date, what) => ({ [`log/l${i}`]: { what, who: 'demo@example.com', by: 'demo', at: date } })

const BRIEF = {
  'docs/brief': {
    text: '（這裡是範例文字，簡章由科學會自己寫）\n\n一、參選資格\n資訊科一年級同學，正副總幹兩人一組。\n\n二、登記時間\n4 月 1 日到 4 月 16 日，在科網登記。\n\n三、投票\n4 月 23 日班會，一二年級四個班用黑板計票。\n\n四、當選\n（門檻、同票怎麼辦、只有一組怎麼投，都寫在這裡。）',
    link: '', by: 'demo', at: tw(Y, 3, 24)
  }
}

export function seed(stage) {
  const e = { ...defaultElection(EID), by: 'demo', at: tw(Y, 3, 20) }
  let d = { ...BRIEF, ...LOG(1, tw(Y, 3, 20, 16), '建立選舉') }
  const step = ['soon', 'apply', 'review', 'list', 'vote', 'result'].indexOf(stage)
  if (step >= 1) {
    e.briefOut = true
    Object.assign(d, LOG(2, tw(Y, 3, 30, 18), '公布選舉簡章'), pairB(), seat('u510696', 'u510795'), pairC())
  }
  if (step >= 2) Object.assign(d, pairA(), seat('u510794', 'u510693'))
  if (step >= 3) {
    e.listOut = true
    e.pairs = 2
    const pub = (p) => ({ lead: { name: p.name, cls: p.cls, photo: p.photo }, vice: { name: p.viceName, cls: p.viceCls, photo: p.vicePhoto }, platform: p.platform })
    Object.assign(d, pairA({ status: 'ok', no: 1 }), pairB({ status: 'ok', no: 2 }), LOG(3, tw(Y, 4, 17, 12), '公布候選人：1 號 王測試、李範例；2 號 張樣本、林假設'))
    d['list/1'] = { no: 1, ...pub(d['pairs/u510693']) }
    d['list/2'] = { no: 2, ...pub(d['pairs/u510795']) }
    for (const [cls, who] of Object.entries(REP)) d[`reporters/${who}`] = { cls, by: 'demo', at: tw(Y, 4, 18) }
  }
  if (step === 4) Object.assign(d, report('C305102', 'ok'), report('C305201', 'sent'), report('C305202', 'back', '廢票那一排看不清楚，請再拍一張'))
  if (step === 5) {
    for (const c of Object.keys(NUM)) Object.assign(d, report(c, 'ok'))
    e.resultOut = true
    d['docs/result'] = { classes: NUM, elected: 1, note: '', by: 'demo', at: tw(Y, 4, 23, 17) }
    Object.assign(d, LOG(4, tw(Y, 4, 23, 17), '公布開票結果：1 號當選'))
  }
  data = new Map([[`elections/${EID}`, e], ...Object.entries(d).map(([k, v]) => [`elections/${EID}/${k}`, v])])
}

let data = new Map()
let clock = () => new Date()
export const setClock = (f) => (clock = f)
let n = 0
const NOW = Symbol('now')
const fill = (v) => (v === NOW ? clock() : v)
const put = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, fill(v)]))
const last = (path) => path.split('/').pop()
export const kv = {
  now: () => NOW,
  id: () => `demo${++n}`,
  get: async (path) => (data.has(path) ? { ...data.get(path), id: last(path) } : null),
  list: async (path, eq) => [...data].filter(([k, v]) => k.startsWith(`${path}/`) && !k.slice(path.length + 1).includes('/') && (!eq || v[eq[0]] === eq[1])).map(([k, v]) => ({ ...v, id: last(k) })),
  commit: async (ops) => {
    for (const [op, path, d] of ops) {
      if (op === 'delete') data.delete(path)
      else data.set(path, op === 'set' ? put(d) : { ...data.get(path), ...put(d) })
    }
  }
}
