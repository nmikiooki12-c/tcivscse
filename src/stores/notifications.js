// 通知（右上角的鈴鐺）：管理員在後台發的通知（Firestore notifications）＋最近的公告，合在一起照時間排。
// 一則通知只存一份文件，aud 是收件對象（'all'、'staff'、'role:officer'、'u:{uid}'…，見 firestore.rules），
// 每個人只查寄給自己的；公告不另外存通知，直接用公告列表。
// 已讀：登入的人記在 users/{uid}（notifReadAt＝全部已讀的時間、notifRead＝之後一則一則讀過的 id）；
// 沒登入的人沒有通知（鈴鐺不顯示數字，打開只有登入說明）。
// 管理員另外看得到還沒處理的資安回報（securityReports 的 status == 'open'，規則本來就讓 admin 讀），
// 學生送回報時不用替管理員寫通知。科幹也一樣看得到還沒處理的「想對科學會說的話」（councilMessages）。
import { computed, effectScope, ref, watch } from 'vue'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { useAuth, markNotifRead, markAllNotifRead } from './auth'
import { useAnnouncements } from './content'
import { canForce } from '@/utils/mobileApp'
import { NOTIF_DAYS, NOTIF_FRESH_DAYS } from '@/constants/notifications'

const DAY = 86400000
// 預覽網址加 ?unread=1：沒登入時把最近 60 天的公告都當成沒看過，看得到小點的樣子
const FRESH = canForce() && new URLSearchParams(location.search).get('unread') === '1' ? 60 : NOTIF_FRESH_DAYS
const LOCAL = 'cse-notif-read'
const scope = effectScope(true)
const sent = ref([]) // 後台發的通知
const security = ref([]) // 管理員：還沒處理的資安回報
const messages = ref([]) // 科幹：還沒處理的「想對科學會說的話」
const local = ref(readLocal())
let started = false
let unsub = null
let unsubSec = null
let unsubMsg = null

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

function mapSecurity(snap) {
  const d = snap.data()
  const where = typeof d.where === 'string' && d.where.trim() ? d.where.trim().slice(0, 30) : ''
  return {
    id: `s:${snap.id}`,
    kind: 'security',
    title: where ? `新的資安回報：${where}` : '新的資安回報',
    body: String(d.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
    link: '/admin?tab=security',
    at: d.createdAt?.toDate?.() ?? new Date(0)
  }
}

function mapMessage(snap) {
  const d = snap.data()
  return {
    id: `m:${snap.id}`,
    kind: 'message',
    title: d.anon ? '有人對科學會留言' : `${String(d.name || '同學').slice(0, 20)} 對科學會留言`,
    body: String(d.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
    link: '/message',
    at: d.createdAt?.toDate?.() ?? new Date(0)
  }
}

function start() {
  if (started) return
  started = true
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
    const { isAdmin, isOfficer } = useAuth()
    watch(
      () => (state.user && isOfficer.value ? state.user.uid : ''),
      (uid) => {
        unsubMsg?.()
        unsubMsg = null
        messages.value = []
        if (!uid || !isFirebaseReady) return
        unsubMsg = onSnapshot(
          query(collection(db, 'councilMessages'), where('status', '==', 'open')),
          (snap) => (messages.value = snap.docs.map(mapMessage)),
          (err) => {
            console.error(err)
            messages.value = []
          }
        )
      },
      { immediate: true }
    )
    watch(
      () => (state.user && isAdmin.value ? state.user.uid : ''),
      (uid) => {
        unsubSec?.()
        unsubSec = null
        security.value = []
        if (!uid || !isFirebaseReady) return
        unsubSec = onSnapshot(
          query(collection(db, 'securityReports'), where('status', '==', 'open')),
          (snap) => (security.value = snap.docs.map(mapSecurity)),
          (err) => {
            console.error(err)
            security.value = []
          }
        )
      },
      { immediate: true }
    )
  })
}

export function useNotifications() {
  start()
  const { state, isSignedIn } = useAuth()
  const { announcements } = useAnnouncements()

  const items = computed(() => {
    if (!isSignedIn.value) return []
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
      .concat(security.value, messages.value) // 還沒處理的資安回報和科學會留言不管多久以前都列著
      .sort((a, b) => b.at - a.at)
      .slice(0, 40)
  })

  const readAt = computed(() => {
    if (!isSignedIn.value) return local.value.at ?? new Date(Date.now() - FRESH * DAY)
    if (state.notifReadAt) return state.notifReadAt
    const base = state.createdAt ?? new Date()
    return new Date(base.getTime() - NOTIF_FRESH_DAYS * DAY)
  })
  // 已讀紀錄讀到了沒：登入的人要等自己的資料回來，不然會先全部當成沒讀過、寫回去時蓋掉原本的
  const readReady = computed(() => state.ready && (!state.user || !!state.prefs))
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

  return { items, unreadCount, isUnread, readReady, markRead, markAll }
}
