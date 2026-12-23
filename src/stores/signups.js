// 活動報名（2026-12-23）：科幹在後台開，同學登入後按一下就報名。
// - signups/{id}：title, note, place, start, closeAt, limit（0 = 不限）, audience（'cse' 資訊科／'school' 全校）, count
// - signups/{id}/people/{uid}：name, cls, email, at。一人一份；同學只讀得到自己那份，名單只有能改「活動」的科幹和管理員看得到
// - count 是報名人數，跟 people 在同一批寫入裡一起 +1／−1，規則會對，所以不會超收
import { computed, effectScope, ref, watch } from 'vue'
import {
  collection, deleteDoc, doc, getDoc, getDocs, increment, onSnapshot, orderBy, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch
} from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { useAuth } from '@/stores/auth'
import { classOfUser, isStaffEmail } from '@/utils/studentClass'
import { canForce } from '@/utils/mobileApp'

export const AUDIENCES = [
  { id: 'cse', label: '資訊科' },
  { id: 'school', label: '全校' }
]
const { state, isCseMember } = useAuth()

const list = ref([])
const status = ref('loading') // 'loading' | 'ready' | 'error'
const mine = ref({}) // { 報名 id: true／false }，還沒讀到的沒有 key
export const now = ref(Date.now()) // 每 30 秒走一次，截止時間到了畫面自己變

// 預覽網址不能登入、也不能動正式資料：用假的活動，報名和取消只改畫面
export const isDemo = computed(() => canForce() && !state.user)

const toDate = (t) => t?.toDate?.() ?? null
function mapSignup(snap) {
  const d = snap.data()
  return {
    id: snap.id,
    title: d.title ?? '',
    note: d.note ?? '',
    place: d.place ?? '',
    start: toDate(d.start),
    closeAt: toDate(d.closeAt),
    limit: d.limit ?? 0,
    audience: d.audience ?? 'cse',
    count: d.count ?? 0
  }
}

let started = false
let stop = null
function begin() {
  if (started) return
  started = true
  setInterval(() => (now.value = Date.now()), 30000)
  effectScope(true).run(() => {
    watch(
      () => (isDemo.value ? 'demo' : state.user && state.role ? `${state.user.uid}|${isCseMember.value}` : ''),
      (key) => {
        stop?.()
        stop = null
        list.value = []
        mine.value = {}
        status.value = 'loading'
        if (key === 'demo') {
          list.value = demoList()
          mine.value = {}
          status.value = 'ready'
          return
        }
        if (!key || !isFirebaseReady) return
        // 其他科只能查「全校」的（規則規定），日期在下面再篩，不用另外建索引
        const q = isCseMember.value
          ? query(collection(db, 'signups'), where('start', '>=', Timestamp.fromMillis(Date.now() - 86400000)))
          : query(collection(db, 'signups'), where('audience', '==', 'school'))
        stop = onSnapshot(
          q,
          (snap) => {
            list.value = snap.docs.map(mapSignup).filter((s) => s.start && s.closeAt)
            status.value = 'ready'
            for (const s of list.value) if (!(s.id in mine.value)) loadMine(s.id)
          },
          (err) => {
            console.error(err)
            list.value = []
            status.value = 'error'
          }
        )
      },
      { immediate: true }
    )
  })
}
const myDoc = (id) => doc(db, 'signups', id, 'people', state.user.uid)
async function loadMine(id) {
  const uid = state.user?.uid
  try {
    const snap = await getDoc(myDoc(id))
    if (state.user?.uid === uid) mine.value = { ...mine.value, [id]: snap.exists() }
  } catch (err) {
    console.error(err)
  }
}

/** 'joined' 我報名了｜'open' 可以報｜'full' 額滿｜'closed' 截止 */
export function stateOf(s) {
  if (mine.value[s.id]) return 'joined'
  if (s.closeAt.getTime() <= now.value) return 'closed'
  return s.limit && s.count >= s.limit ? 'full' : 'open'
}
export const canCancel = (s) => s.closeAt.getTime() > now.value

export function useSignups() {
  begin()
  // 還沒辦的，照日期排
  const upcoming = computed(() => {
    const today = new Date(now.value).setHours(0, 0, 0, 0)
    return list.value.filter((s) => s.start.getTime() >= today).sort((a, b) => a.start - b.start)
  })
  return { upcoming, status, mine }
}

const myName = () => (state.user.displayName || state.user.googleName || state.user.email).slice(0, 50)
const myClass = () => (isStaffEmail(state.user.email) ? '老師' : classOfUser(state.user.email, state.classCode)?.name ?? '')

/** 報名或取消。回傳錯誤訊息，成功是空字串 */
export async function setJoined(s, want) {
  if (isDemo.value) {
    s.count += want ? 1 : -1
    mine.value = { ...mine.value, [s.id]: want }
    return ''
  }
  if (state.needsTerms || state.termsUpdate) return '要先同意新版的使用條款。重新整理頁面，就會再出現一次。'
  const batch = writeBatch(db)
  if (want) batch.set(myDoc(s.id), { name: myName(), cls: myClass(), email: state.user.email, at: serverTimestamp() })
  else batch.delete(myDoc(s.id))
  batch.update(doc(db, 'signups', s.id), { count: increment(want ? 1 : -1) })
  try {
    await batch.commit()
    mine.value = { ...mine.value, [s.id]: want }
    return ''
  } catch (err) {
    console.error(err)
    await loadMine(s.id) // 可能在另一台裝置報過了
    if (!!mine.value[s.id] === want) return ''
    if (err?.code === 'permission-denied') return want ? '沒有報成功，可能剛好額滿或截止了。' : '沒有取消成功，可能已經截止了，請直接跟科幹說。'
    return '連不上，請檢查網路後再試一次。'
  }
}

// ---------- 後台 ----------
export async function listSignups() {
  if (isDemo.value) return demoList()
  const snap = await getDocs(query(collection(db, 'signups'), orderBy('start', 'desc')))
  return snap.docs.map(mapSignup)
}
export async function saveSignup(id, form) {
  const data = {
    title: form.title.trim().slice(0, 60),
    note: form.note.trim().slice(0, 1000),
    place: form.place.trim().slice(0, 60),
    start: Timestamp.fromDate(form.start),
    closeAt: Timestamp.fromDate(form.closeAt),
    limit: form.limit,
    audience: form.audience,
    updatedAt: serverTimestamp(),
    by: state.user.uid
  }
  if (id) await updateDoc(doc(db, 'signups', id), data)
  else await setDoc(doc(collection(db, 'signups')), { ...data, count: 0 })
}
export async function listPeople(id) {
  if (isDemo.value) return demoPeople()
  const snap = await getDocs(query(collection(db, 'signups', id, 'people'), orderBy('at')))
  return snap.docs.map((p) => ({ uid: p.id, name: p.data().name, cls: p.data().cls, email: p.data().email, at: toDate(p.data().at) }))
}
export async function removePerson(id, uid) {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'signups', id, 'people', uid))
  batch.update(doc(db, 'signups', id), { count: increment(-1) })
  await batch.commit()
}
/** 先截止再刪名單，刪到一半才不會有人又報進來 */
export async function deleteSignup(id) {
  await updateDoc(doc(db, 'signups', id), { closeAt: Timestamp.fromMillis(Date.now() - 1000), updatedAt: serverTimestamp(), by: state.user.uid })
  const people = await getDocs(collection(db, 'signups', id, 'people'))
  for (let i = 0; i < people.docs.length; i += 400) {
    const batch = writeBatch(db)
    people.docs.slice(i, i + 400).forEach((p) => batch.delete(p.ref))
    await batch.commit()
  }
  await deleteDoc(doc(db, 'signups', id))
}
/** 清除帳號資料時：把這個人從所有名單拿掉 */
export async function removeEverywhere(uid) {
  const all = await getDocs(collection(db, 'signups'))
  for (const s of all.docs) {
    if ((await getDoc(doc(db, 'signups', s.id, 'people', uid))).exists()) await removePerson(s.id, uid)
  }
}

// ---------- 預覽用的假資料 ----------
function demoList() {
  const at = (days, h) => {
    const d = new Date()
    d.setDate(d.getDate() + days)
    d.setHours(h, 0, 0, 0)
    return d
  }
  return [
    { id: 'demo1', title: '科集會：學長姐帶你寫第一個網站', note: '帶自己的筆電，沒有的話跟旁邊的人一起看。', place: '資訊大樓 3 樓', start: at(8, 13), closeAt: at(6, 18), limit: 40, audience: 'cse', count: 23 },
    { id: 'demo2', title: '寒假程式營', note: '三天，從 C++ 基礎開始。', place: '電腦教室一', start: at(33, 9), closeAt: at(20, 23), limit: 24, audience: 'school', count: 24 },
    { id: 'demo3', title: '科服套量', note: '', place: '科辦前', start: at(12, 12), closeAt: at(11, 18), limit: 0, audience: 'cse', count: 57 }
  ]
}
const demoPeople = () =>
  [['林同學', '資訊三甲', 'u210601'], ['陳同學', '資訊二乙', 'u310712'], ['張同學', '資訊一乙', 'u410705'], ['黃同學', '資訊三甲', 'u210615']].map(([name, cls, no], i) => ({
    uid: `d${i}`, name, cls, email: `${no}@example.com`, at: new Date(Date.now() - (9 - i) * 3600000)
  }))
