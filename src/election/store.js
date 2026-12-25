// 科學會選舉：畫面用的入口。登入的人讀寫 Firestore；預覽網址沒登入時用假資料走一遍（demo.js）。
import { computed, ref, watch } from 'vue'
import { db, isFirebaseReady } from '@/firebase'
import { useAuth } from '@/stores/auth'
import { nowMs } from '@/constants/beta'
import { nowShift } from '@/utils/siteNow'
import { canForce } from '@/utils/mobileApp'
import { classOfUser } from '@/utils/studentClass'
import { makeActions } from './actions'
import { kvFire } from './kvFire'
import { currentElection } from './logic'

const { state, isOfficer, canEdit } = useAuth()

// ---------- 預覽 ----------
export const isDemo = computed(() => canForce() && !state.user)
export const DEMO_STAGES = [
  { key: 'soon', label: '3/26 簡章前' },
  { key: 'apply', label: '4/8 登記中' },
  { key: 'review', label: '4/17 審核' },
  { key: 'list', label: '4/19 候選人' },
  { key: 'vote', label: '4/23 投票日' },
  { key: 'result', label: '4/23 開票' }
]
export const DEMO_ROLES = [
  { key: 'all', label: '一般同學', to: { path: '/council', query: { tab: 'election' } }, me: { acct: 'u410699', name: '一般同學', cls: 'C305201' } },
  { key: 'lead', label: '正總幹候選人', to: '/election/apply', me: { acct: 'u510698', name: '測試同學', cls: 'C305101' } },
  { key: 'vice', label: '副總幹候選人', to: '/election/apply', me: { acct: 'u510792', name: '測試搭檔', cls: 'C305102' } },
  { key: 'rep', label: '一甲班長', to: '/election/report', me: { acct: 'u510691', name: '測試班長', cls: 'C305101' } },
  { key: 'office', label: '科學會後台', to: { path: '/admin', query: { demo: 'election' } }, me: { acct: 'demo', name: '科幹', cls: '' } }
]
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams()
const pick = (list, key, fallback) => (list.some((x) => x.key === key) ? key : fallback)
export const demoStage = ref(pick(DEMO_STAGES, q.get('stage'), 'apply'))
export const demoAs = ref(pick(DEMO_ROLES, q.get('as'), { '/election/apply': 'lead', '/election/report': 'rep', '/admin': 'office' }[typeof location !== 'undefined' ? location.pathname : ''] ?? 'all'))
let demo = null
let seeded = ''
async function demoKv() {
  demo ??= await import('./demo')
  if (seeded !== demoStage.value) {
    seeded = demoStage.value
    demo.seed(seeded)
    demo.setClock(() => demo.CLOCK[demoStage.value])
  }
  return demo.kv
}
const DEMO_NOW = { soon: '2027-03-26T12:00', apply: '2027-04-08T12:00', review: '2027-04-17T08:00', list: '2027-04-19T12:00', vote: '2027-04-23T15:00', result: '2027-04-23T18:00' }

// ---------- 現在、我是誰 ----------
const tick = ref(0)
if (typeof window !== 'undefined') setInterval(() => tick.value++, 20000)
export const now = computed(() => (tick.value, isDemo.value ? new Date(`${DEMO_NOW[demoStage.value]}:00+08:00`) : new Date(nowMs() + nowShift())))
export const eid = computed(() => (isDemo.value ? '116' : currentElection(now.value)))
export const title = computed(() => `${eid.value}級資訊科學會正副總幹選舉`)

export const me = computed(() => {
  if (isDemo.value) {
    const p = DEMO_ROLES.find((r) => r.key === demoAs.value).me
    return { ...p, uid: `uid-${p.acct}`, email: `${p.acct}@example.com` }
  }
  if (!state.user) return null
  const email = state.user.email.toLowerCase()
  return {
    uid: state.user.uid,
    email: state.user.email, // 規則會跟登入的信箱一字不差地比
    acct: email.split('@')[0],
    name: state.user.displayName || '',
    cls: classOfUser(email, state.classCode)?.code ?? ''
  }
})
export const mayManage = computed(() => (isDemo.value ? demoAs.value === 'office' : isOfficer.value && canEdit('election')))

/** 讀寫選舉資料（actions.js） */
export async function useElection() {
  const kv = isDemo.value ? await demoKv() : isFirebaseReady ? kvFire(db) : null
  if (!kv) throw new Error('no database')
  return makeActions(kv, eid.value, () => me.value)
}
/** 預覽用的假照片（kind：'lead'、'vice'、'board'） */
export const fakePhoto = async (kind) => (await demoKv(), demo.fakePhoto(kind))
/** 換了身分、換了預覽的日期就重讀 */
export const onSwitch = (fn) => watch(() => [state.user?.uid, isDemo.value, demoStage.value, demoAs.value, eid.value].join('|'), fn)

export function explain(err) {
  console.error(err)
  if (err?.code === 'permission-denied') return '沒有存成功，可能時間過了，或別人剛改過。重新整理再看一次。'
  return '連不上，請檢查網路後再試一次。'
}
