// 小遊戲排行榜（2026-12-23）：貪吃蛇、科幹合成、疊大樓、玻璃滾球。
// - 資料：boards/{遊戲}-{學年度}/scores/{uid} = { score, name, cls, at }，一人一份，分數只能往上；每個學年度重新開始
// - 要自己按「放上去」才會上榜，之後破紀錄自動更新，隨時可以拿掉。沒按的人，分數只在自己的裝置
// - 只有登入的資訊科成員看得到（規則 isCseMember）；名字只留頭尾（王○明）＋班級，不放頭像和信箱
// - 分數是瀏覽器算的，規則只能擋掉離譜的分數和刷太快；看到不對的，管理員可以直接在榜上移除
// 只在遊戲裡和「我的帳號 → 彩蛋」出現：遊戲本身是彩蛋，放首頁或選單等於把入口講出來
import { computed } from 'vue'
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '@/firebase'
import { useAuth } from '@/stores/auth'
import { CLASS_CHOICES, classOfUser, isCseStudentEmail, schoolYear } from '@/utils/studentClass'
import { canForce } from '@/utils/mobileApp'

export const BOARDS = [
  { id: 'snake', name: '貪吃蛇', bestKey: 'egg-snake-best', max: 600 },
  { id: 'merge', name: '科幹合成', bestKey: 'egg-merge-best', max: 10000 },
  { id: 'tower', name: '疊大樓', bestKey: 'egg-tower-best', max: 1000, unit: '層', egg: 'matrix' }, // egg：對應哪個彩蛋（跟 id 不一樣才寫）
  { id: 'roll', name: '玻璃滾球', bestKey: 'egg-roll-best', max: 30000, egg: 'teapot' }
]
export const TOP = 10
export const boardYear = () => schoolYear()
const { state, isCseMember, isAdmin } = useAuth()

// 預覽網址不能登入、也不能動正式資料：用假的名單，放上去和拿掉只改畫面
export const isDemo = computed(() => canForce() && !state.user)
export const canSee = computed(() => isDemo.value || (!!state.user && isCseMember.value))
export const canJoin = computed(() => isDemo.value || (!!state.user && isCseStudentEmail(state.user.email)))
export const canRemove = computed(() => !isDemo.value && isAdmin.value)

export function localBest(id) {
  let n = 0
  try {
    n = Number(localStorage.getItem(BOARDS.find((b) => b.id === id).bestKey) || 0)
  } catch {
    /* 無痕模式讀不到就當沒有 */
  }
  return n || (isDemo.value ? { snake: 52, merge: 1204, tower: 41, roll: 318 }[id] : 0) // 預覽時還沒玩過也給一個分數，看得到放上去的樣子
}

/** 王小明 → 王○明、王明 → 王○、歐陽小明 → 歐○○明；不是中文名字就寫「同學」 */
export function maskName(name) {
  const han = String(name || '').match(/[\u4e00-\u9fff]{2,5}/)?.[0]
  if (!han) return '同學'
  if (han.length === 2) return `${han[0]}○`
  return `${han[0]}${'○'.repeat(han.length - 2)}${han[han.length - 1]}`
}
export const className = (code) => CLASS_CHOICES.find((c) => c.code === code)?.name ?? ''

const boardOf = (id) => collection(db, 'boards', `${id}-${boardYear()}`, 'scores')
const mineRef = (id) => doc(boardOf(id), state.user.uid)
const plain = (snap) => ({ uid: snap.id, score: snap.data().score, name: snap.data().name, cls: snap.data().cls })

/** 我在榜上會長什麼樣子 */
export const myCard = computed(() => {
  if (isDemo.value) return { name: '王○明', cls: 'C305201' }
  return { name: maskName(state.user?.googleName || state.user?.displayName), cls: classOfUser(state.user?.email, state.classCode)?.code ?? '' }
})

/** 前 10 名和自己那一份（沒放上去是 null） */
export async function loadBoard(id) {
  if (isDemo.value) return demoBoard(id)
  const [top, me] = await Promise.all([
    getDocs(query(boardOf(id), orderBy('score', 'desc'), limit(TOP))),
    canJoin.value ? getDoc(mineRef(id)) : null
  ])
  return { rows: top.docs.map(plain), mine: me?.exists() ? plain(me) : null }
}

/** 我自己放在榜上的分數（換裝置也查得到）；沒放上去是 0。學期回顧用 */
export async function cloudBest(id) {
  if (isDemo.value || !canJoin.value) return 0
  try {
    return (await getDoc(mineRef(id))).data()?.score ?? 0
  } catch {
    return 0
  }
}

export async function joinBoard(id, score) {
  if (isDemo.value) return void (demoMine[id] = score)
  const max = BOARDS.find((b) => b.id === id).max
  await setDoc(mineRef(id), { score: Math.min(max, Math.round(score)), ...myCard.value, at: serverTimestamp() })
}
export async function leaveBoard(id) {
  if (isDemo.value) return void delete demoMine[id]
  await deleteDoc(mineRef(id))
}
export async function removeFromBoard(id, uid) {
  await deleteDoc(doc(boardOf(id), uid))
}
/** 破自己的紀錄時叫一次：已經在榜上的人自動更新，沒放上去的人什麼都不做 */
export async function pushRecord(id, score) {
  if (!canJoin.value) return
  try {
    if (isDemo.value) return void (id in demoMine && (demoMine[id] = Math.max(demoMine[id], score)))
    const me = await getDoc(mineRef(id))
    if (me.exists() && me.data().score < score) await joinBoard(id, score)
  } catch {
    /* 斷線就算了，下次打開排行榜還可以自己更新 */
  }
}

// ---------- 預覽用的假資料 ----------
const demoMine = {}
const DEMO = {
  snake: [['林○宇', 'C305301', 87], ['陳○安', 'C305202', 74], ['張○', 'C305102', 61], ['黃○翔', 'C305301', 55], ['吳○恩', 'C305201', 48], ['李○○傑', 'C305302', 41], ['許○庭', 'C305101', 33], ['蔡○睿', 'C305202', 27]],
  merge: [['陳○安', 'C305202', 2380], ['周○廷', 'C305302', 1965], ['林○宇', 'C305301', 1710], ['郭○', 'C305101', 1322], ['吳○恩', 'C305201', 1104], ['鄭○豪', 'C305102', 870], ['許○庭', 'C305101', 655]],
  tower: [['黃○翔', 'C305301', 88], ['林○宇', 'C305301', 71], ['張○', 'C305102', 57], ['陳○安', 'C305202', 46], ['蔡○睿', 'C305202', 38], ['吳○恩', 'C305201', 25]],
  roll: [['許○庭', 'C305101', 1240], ['陳○安', 'C305202', 905], ['李○○傑', 'C305302', 611], ['吳○恩', 'C305201', 402], ['郭○', 'C305101', 187]]
}
function demoBoard(id) {
  const mine = id in demoMine ? { uid: 'me', ...myCard.value, score: demoMine[id] } : null
  const rows = DEMO[id].map(([name, cls, score], i) => ({ uid: `demo${i}`, name, cls, score }))
  if (mine) rows.push(mine)
  return { rows: rows.sort((a, b) => b.score - a.score).slice(0, TOP), mine }
}
