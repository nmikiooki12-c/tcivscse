// 讀 Firestore 的內容：公告、行事曆、網站設定、科幹。
//
// - 每種資料只開一個即時監聽（onSnapshot），所有頁面共用；後台改了資料，畫面會自己更新。
// - 還沒填 Firebase 設定（src/firebase-config.js）時，改用 src/data/mock.js 的示範資料，網站照樣能看。
// - 讀取權限由 firestore.rules 決定。訪客讀公告時一定要加 where('audience', '==', 'public')，
//   不然整個查詢會被規則拒絕。
import { ref, computed, watch, effectScope } from 'vue'
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { EVENT_TYPE_KEYS } from '@/constants/types'
import * as mock from '@/data/mock'
import { useAuth } from './auth'

/** 沒有 Firebase 設定時為 true：畫面上用示範資料 */
export const isDemo = !isFirebaseReady

// 共用的監聽要活得比任何一頁都久。如果在頁面的 setup 裡直接 watch，
// 換頁時 Vue 會把它跟著那一頁一起停掉（登出後就不會重新查詢），所以放在獨立的 scope 裡。
const scope = effectScope(true)

// Firestore 的 Timestamp 轉成 JS Date
const toDate = (v) => (v?.toDate ? v.toDate() : v instanceof Date ? v : null)

function mapEvent(snap) {
  const d = snap.data()
  return {
    id: snap.id,
    title: d.title ?? '',
    type: d.type,
    start: toDate(d.start),
    end: toDate(d.end),
    note: d.note ?? ''
  }
}

function mapAnnouncement(snap) {
  const d = snap.data()
  return {
    id: snap.id,
    title: d.title ?? '',
    body: d.body ?? '',
    category: d.category ?? '其他',
    pinned: !!d.pinned,
    audience: d.audience === 'school' ? 'school' : 'public',
    createdAt: toDate(d.createdAt) ?? new Date(0),
    updatedAt: toDate(d.updatedAt),
    authorUid: d.authorUid ?? ''
  }
}

function mapOfficer(snap) {
  const d = snap.data()
  return {
    id: snap.id,
    name: d.name ?? '',
    position: d.position ?? '',
    duty: d.duty ?? '',
    photo: d.photo ?? '',
    order: Number(d.order ?? 0),
    term: String(d.term ?? ''),
    postUrl: d.postUrl ?? ''
  }
}

// 壞掉的資料（沒有日期、類型不對）直接略過，不要讓整頁掛掉
const validEvent = (e) => e.start && EVENT_TYPE_KEYS.includes(e.type)

/**
 * 建立一個共用的即時資料來源。第一次有人用到才開始監聽。
 * status：'loading' | 'ready' | 'error'
 */
function shared(start) {
  const data = ref(null)
  const status = ref('loading')
  let started = false
  return () => {
    if (!started) {
      started = true
      scope.run(() => start(data, status))
    }
    return { data, status }
  }
}

function listen(target, onData, data, status) {
  return onSnapshot(
    target,
    (snap) => {
      data.value = onData(snap)
      status.value = 'ready'
    },
    (err) => {
      console.error(err)
      // 讀取失敗就清空，絕對不要繼續顯示之前（可能是登入時）讀到的資料
      data.value = null
      status.value = 'error'
    }
  )
}

// ---------- 行事曆 ----------
const eventsSource = shared((data, status) => {
  if (isDemo) {
    data.value = mock.events
    status.value = 'ready'
    return
  }
  // 一學年的事項不多，直接全部讀進來，月曆往前往後翻都不用再查詢
  listen(collection(db, 'events'), (snap) => snap.docs.map(mapEvent).filter(validEvent), data, status)
})

export function useEvents() {
  const { data, status } = eventsSource()
  return { events: computed(() => data.value ?? []), status }
}

// ---------- 網站設定 ----------
const settingsSource = shared((data, status) => {
  if (isDemo) {
    data.value = mock.settings
    status.value = 'ready'
    return
  }
  listen(
    doc(db, 'settings', 'site'),
    (snap) => {
      const d = snap.data() ?? {}
      return { examDate: toDate(d.examDate), igUrl: d.igUrl ?? '' }
    },
    data,
    status
  )
})

export function useSettings() {
  const { data, status } = settingsSource()
  return { settings: computed(() => data.value ?? { examDate: null, igUrl: '' }), status }
}

// ---------- 科幹 ----------
const officersSource = shared((data, status) => {
  if (isDemo) {
    data.value = mock.officers
    status.value = 'ready'
    return
  }
  listen(collection(db, 'officers'), (snap) => snap.docs.map(mapOfficer), data, status)
})

/** officers：最新一屆，依 order 排好；all：所有屆（後台用） */
export function useOfficers() {
  const { data, status } = officersSource()
  const all = computed(() => data.value ?? [])
  const term = computed(() => all.value.reduce((max, o) => (Number(o.term) > Number(max) ? o.term : max), ''))
  const officers = computed(() => all.value.filter((o) => o.term === term.value).sort((a, b) => a.order - b.order))
  return { officers, all, term, status }
}

// ---------- 公告列表 ----------
// 登入狀態改變時要重新查詢：訪客只查公開公告，校內成員查全部
let annStarted = false
const annData = ref(null)
const annStatus = ref('loading')
let annUnsub = null

function startAnnouncements() {
  if (annStarted) return
  annStarted = true
  scope.run(watchAnnouncements)
}

function watchAnnouncements() {
  if (isDemo) {
    const { isSchoolMember } = useAuth()
    watch(
      isSchoolMember,
      (school) => {
        annData.value = mock.announcements.filter((a) => school || a.audience === 'public')
        annStatus.value = 'ready'
      },
      { immediate: true }
    )
    return
  }
  const { state, isSchoolMember } = useAuth()
  watch(
    // 等確認登入狀態後再查，避免先用訪客身分查一次又馬上重查
    () => (state.ready ? isSchoolMember.value : undefined),
    (school) => {
      if (school === undefined) return
      annUnsub?.()
      annData.value = null
      annStatus.value = 'loading'
      const base = collection(db, 'announcements')
      const q = school ? base : query(base, where('audience', '==', 'public'))
      annUnsub = listen(q, (snap) => snap.docs.map(mapAnnouncement), annData, annStatus)
    },
    // sync：登入狀態一變就馬上換查詢，縮短「舊查詢被規則拒絕」的空窗
    { immediate: true, flush: 'sync' }
  )
}

export function useAnnouncements() {
  startAnnouncements()
  return { announcements: computed(() => annData.value ?? []), status: annStatus }
}

// ---------- 單篇公告 ----------
/**
 * status：'loading' | 'ready' | 'missing'（不存在）| 'locked'（沒有權限，通常是校內公告）| 'error'
 * 注意：訪客讀「不存在」的公告也會被規則拒絕，所以訪客看到 locked 不一定代表真的有這篇。
 */
export function useAnnouncement(idRef, onCleanup) {
  const item = ref(null)
  const status = ref('loading')
  const { state, isSchoolMember } = useAuth()
  let unsub = null

  watch(
    [idRef, () => (state.ready ? isSchoolMember.value : undefined)],
    ([id, school]) => {
      unsub?.()
      unsub = null
      item.value = null
      status.value = 'loading'
      if (school === undefined || !id) return

      if (isDemo) {
        const found = mock.announcements.find((a) => a.id === id)
        item.value = found && (school || found.audience === 'public') ? found : null
        status.value = !found ? 'missing' : item.value ? 'ready' : 'locked'
        return
      }

      unsub = onSnapshot(
        doc(db, 'announcements', id),
        (snap) => {
          item.value = snap.exists() ? mapAnnouncement(snap) : null
          status.value = snap.exists() ? 'ready' : 'missing'
        },
        (err) => {
          item.value = null
          status.value = err.code === 'permission-denied' ? 'locked' : 'error'
          if (status.value === 'error') console.error(err)
        }
      )
    },
    { immediate: true }
  )

  onCleanup?.(() => unsub?.())
  return { item, status }
}
