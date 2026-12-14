// 通知（右上角的鈴鐺）：管理員在後台發的通知（Firestore notifications）＋最近的公告，合在一起照時間排。
// 一則通知只存一份文件，aud 是收件對象（'all'、'staff'、'role:officer'、'u:{uid}'…，見 firestore.rules），
// 每個人只查寄給自己的；公告不另外存通知，直接用公告列表。
// 已讀：登入的人記在 users/{uid}（notifReadAt＝全部已讀的時間、notifRead＝之後一則一則讀過的 id）；
// 沒登入就記在這台裝置（localStorage）。
import { computed, effectScope, ref, watch } from 'vue'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { useAuth, markNotifRead, markAllNotifRead } from './auth'
import { useAnnouncements } from './content'
import { NOTIF_DAYS, NOTIF_FRESH_DAYS } from '@/constants/notifications'

const DAY = 86400000
const LOCAL = 'cse-notif-read'
const scope = effectScope(true)
const sent = ref([]) // 後台發的通知
const local = ref(readLocal())
let started = false
let unsub = null
// 截圖用（只在預覽網址的 ?demo=admin）：假的通知，已讀只記在這台裝置
const DEMO = /^tcivs-cse--/.test(location.hostname) && ['admin', 'teacherview'].includes(new URLSearchParams(location.search).get('demo'))
const ago = (h) => new Date(Date.now() - h * 3600000)
const DEMO_SENT = [
  { id: 'n:d1', kind: 'important', title: '明天第 5、6 節改到資訊大樓 3 樓上課', body: '電腦教室冷氣維修，資訊二甲、二乙這兩節改到 3 樓 301。\n\n上課要用的隨身碟和講義照常帶，筆電可以先放在原本的教室，下課後再回去拿。有問題可以問科辦。', link: '/calendar', at: ago(0.3) },
  { id: 'n:d2', kind: 'exam', title: '二段考範圍已經公告', body: '各科範圍整理在公告頁，記得看自己班的。', link: '/news', at: ago(5) },
  { id: 'n:d3', kind: 'event', title: '科學會聖誕交換禮物報名到 12/20', body: '', link: '', at: ago(30) },
  { id: 'n:d4', kind: 'system', title: '內測期間有問題可以按上面的「回報問題」', body: '', link: '', at: ago(80) }
]

function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL) || '{}')
    return { at: v.at ? new Date(v.at) : null, ids: Array.isArray(v.ids) ? v.ids.slice(-100) : [] }
  } catch {
    return { at: null, ids: [] }
  }
}
function writeLocal(v) {
  local.value = v
  try {
    localStorage.setItem(LOCAL, JSON.stringify({ at: v.at?.toISOString() ?? null, ids: v.ids }))
  } catch {
    /* 存不了就只影響這次 */
  }
}

/** 這個帳號收得到的對象代碼（跟 firestore.rules 的 myAudience() 一樣） */
export function audienceKeys(uid, role, staff) {
  return ['all', `u:${uid}`, `role:${role}`, ...(staff ? ['staff'] : [])]
}

function mapSent(snap) {
  const d = snap.data()
  return {
    id: `n:${snap.id}`,
    kind: d.kind ?? 'notice',
    title: d.title ?? '',
    body: d.body ?? '',
    link: typeof d.link === 'string' && d.link.startsWith('/') ? d.link : '',
    at: d.createdAt?.toDate?.() ?? new Date(0)
  }
}

function start() {
  if (started) return
  started = true
  if (DEMO) {
    sent.value = DEMO_SENT
    return
  }
  scope.run(() => {
    const { state, isStaff } = useAuth()
    watch(
      () => (state.user && state.role ? `${state.user.uid}|${state.role}|${isStaff.value}` : ''),
      (key) => {
        unsub?.()
        unsub = null
        sent.value = []
        if (!key || !isFirebaseReady) return
        const q = query(collection(db, 'notifications'), where('aud', 'array-contains-any', audienceKeys(state.user.uid, state.role, isStaff.value)))
        unsub = onSnapshot(
          q,
          (snap) => (sent.value = snap.docs.map(mapSent)),
          (err) => {
            console.error(err)
            sent.value = []
          }
        )
      },
      { immediate: true }
    )
  })
}

export function useNotifications() {
  start()
  const { state } = useAuth()
  const isSignedIn = computed(() => !!state.user && !DEMO)
  const { announcements } = useAnnouncements()

  const items = computed(() => {
    const since = Date.now() - NOTIF_DAYS * DAY
    const fromNews = announcements.value.map((a) => ({
      id: `a:${a.id}`,
      kind: 'announcement',
      title: a.title,
      body: a.body.replace(/\[圖\d+\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80),
      link: `/news/${a.id}`,
      at: a.createdAt
    }))
    return [...sent.value, ...fromNews]
      .filter((n) => n.at.getTime() >= since)
      .sort((a, b) => b.at - a.at)
      .slice(0, 40)
  })

  const readAt = computed(() => {
    if (!isSignedIn.value) return local.value.at ?? new Date(Date.now() - NOTIF_FRESH_DAYS * DAY)
    if (state.notifReadAt) return state.notifReadAt
    const base = state.createdAt ?? new Date()
    return new Date(base.getTime() - NOTIF_FRESH_DAYS * DAY)
  })
  const readIds = computed(() => new Set(isSignedIn.value ? state.notifRead : local.value.ids))
  const isUnread = (n) => n.at > readAt.value && !readIds.value.has(n.id)
  const unreadCount = computed(() => items.value.filter(isUnread).length)

  async function markRead(n) {
    if (!isUnread(n)) return
    if (isSignedIn.value) return markNotifRead([n.id])
    writeLocal({ at: local.value.at, ids: [...local.value.ids, n.id].slice(-100) })
  }
  async function markAll() {
    if (isSignedIn.value) return markAllNotifRead()
    writeLocal({ at: new Date(), ids: [] })
  }

  return { items, unreadCount, isUnread, markRead, markAll }
}
