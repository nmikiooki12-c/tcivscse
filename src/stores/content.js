// 讀 Firestore 的內容：公告、行事曆、網站設定、科幹。
//
// - 每種資料只開一個即時監聽（onSnapshot），所有頁面共用；後台改了資料，畫面會自己更新。
// - 還沒填 Firebase 設定（src/firebase-config.js）時，改用 src/data/mock.js 的示範資料，網站照樣能看。
// - 讀取權限由 firestore.rules 決定。訪客讀公告時一定要加 where('audience', '==', 'public')，
//   不然整個查詢會被規則拒絕。
import { DEFAULT_AWARDS, groupAwards } from '@/utils/awardsData'
import { ref, computed, watch, effectScope } from 'vue'
import { SITE_NEWS } from '@/constants/site-news'
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { db, isFirebaseReady } from '@/firebase'
import { EVENT_TYPE_KEYS } from '@/constants/types'
import * as mock from '@/data/mock'
import schoolCalendar from '@/data/school-calendar.json'
import { defaultTeachers } from '@/constants/teachers'
import { defaultOfficers, defaultPhotoFor, portraitOf } from '@/constants/officers'
import { links as defaultLinks } from '@/constants/links'
import { BELL } from '@/constants/schedule'
import { freshmanSteps, departmentIntro } from '@/constants/about'
import { SIG_LEAD, SIG_MODULES, OJ_GUIDE } from '@/constants/platforms'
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
    authorUid: d.authorUid ?? '',
    images: Array.isArray(d.images) ? d.images.filter((x) => typeof x === 'string') : [] // 內文圖片的 id（照順序，內文的 [圖1] 是第一張）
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

// 學校行事曆：scripts/fetch-calendar.mjs 從教務處的公開 Google 日曆抓下來的（每天部署時更新）。
// 跟後台手動新增的事項合併顯示；同一天同名的，以後台的為準（科幹可以用後台補備註、改類型）。
const localDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const schoolEvents = schoolCalendar.events.map((e) => ({
  id: e.id,
  title: e.title,
  type: e.type,
  start: localDate(e.start),
  end: e.end ? localDate(e.end) : null,
  note: '',
  source: 'school'
}))
export const schoolCalendarInfo = {
  fetchedAt: schoolCalendar.fetchedAt ? new Date(schoolCalendar.fetchedAt) : null,
  count: schoolEvents.length
}

const dayKey = (e) => `${e.start.getFullYear()}-${e.start.getMonth()}-${e.start.getDate()}|${e.title.trim()}`

/**
 * events：學校行事曆＋後台新增的，全部合併（前台用）
 * own：只有後台新增的（後台編輯用，學校行事曆的不能在這裡改）
 */
export function useEvents() {
  const { data, status } = eventsSource()
  const own = computed(() => data.value ?? [])
  const events = computed(() => {
    const mine = new Set(own.value.map(dayKey))
    return [...own.value, ...schoolEvents.filter((e) => !mine.has(dayKey(e)))]
  })
  return { events, own, status }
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

// ---------- 網站開關（settings/control，後台「網站開關」，只有管理員能改；規則也一樣） ----------
// 第一段路徑 → 頁面名稱。關掉的頁面一般人只看到「暫時關閉」，管理員照常看得到。
export const CONTROL_PAGES = [
  { key: 'calendar', label: '行事曆' },
  { key: 'news', label: '公告' },
  { key: 'council', label: '科學會' },
  { key: 'sig', label: '共學社群' },
  { key: 'awards', label: '競賽成績' },
  { key: 'fees', label: '科費收支' },
  { key: 'more', label: '關於資訊科' },
  { key: 'message', label: '想對科學會說的話' },
  { key: 'changelog', label: '版本日誌' }
]
const DEFAULT_CONTROL = { maintenance: false, maintenanceNote: '', closedPages: [], messagesOff: false, updatedAt: null }
const controlSource = shared((data, status) => {
  if (isDemo) {
    data.value = DEFAULT_CONTROL
    status.value = 'ready'
    return
  }
  const keys = CONTROL_PAGES.map((p) => p.key)
  listen(
    doc(db, 'settings', 'control'),
    (snap) => {
      const d = snap.data() ?? {}
      return {
        maintenance: d.maintenance === true,
        maintenanceNote: typeof d.maintenanceNote === 'string' ? d.maintenanceNote : '',
        closedPages: Array.isArray(d.closedPages) ? d.closedPages.filter((k) => keys.includes(k)) : [],
        messagesOff: d.messagesOff === true,
        updatedAt: toDate(d.updatedAt)
      }
    },
    data,
    status
  )
})
export function useControl() {
  const { data, status } = controlSource()
  return { control: computed(() => data.value ?? DEFAULT_CONTROL), status }
}

// 後台沒設統測日期時，用學校行事曆裡的「統一入學測驗」
const schoolExam = () => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return schoolEvents.find((e) => /統一入學測驗|統測/.test(e.title) && e.start >= today) ?? null
}

/** settings.examFromSchool：統測日期是從學校行事曆來的（後台沒設定） */
export function useSettings() {
  const { data, status } = settingsSource()
  const settings = computed(() => {
    const s = data.value ?? { examDate: null, igUrl: '' }
    // rawExamDate：後台真正存的值（後台表單用，避免把學校行事曆的日期又存回去）
    if (s.examDate || status.value === 'loading') return { ...s, rawExamDate: s.examDate, examFromSchool: false }
    const e = schoolExam()
    return { ...s, rawExamDate: null, examDate: e?.start ?? null, examFromSchool: !!e }
  })
  return { settings, status }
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
  // stored：Firestore 裡真正的資料（後台用）。還沒有任何資料時，前台先顯示 src/constants/officers.js 的名單
  const stored = computed(() => data.value ?? [])
  const usingDefault = computed(() => !isDemo && status.value !== 'loading' && !stored.value.length)
  const all = computed(() =>
    (usingDefault.value ? defaultOfficers.map((o, i) => ({ id: `default-${i + 1}`, ...o })) : stored.value).map((o) => {
      // 後台還沒上傳照片的，先用科學會提供的個人照；portrait 是個人頁用的大張去背照
      const photo = o.photo || defaultPhotoFor(o)
      return { ...o, photo, portrait: portraitOf(photo) }
    })
  )
  const term = computed(() => all.value.reduce((max, o) => (Number(o.term) > Number(max) ? o.term : max), ''))
  const officers = computed(() => all.value.filter((o) => o.term === term.value).sort((a, b) => a.order - b.order))
  return { officers, all, stored, usingDefault, term, status }
}

// ---------- 活動紀錄 ----------
// activities/{id}：後台「活動紀錄」分頁新增的（照片好幾張，選一張當封面；以前的影片欄位只為了相容舊資料）。
// 科學會頁的活動紀錄 = 這些 ＋ 行事曆裡後台新增、類型是活動、已經結束的事項；
// 同一天同名的只列一次，以活動紀錄這筆為準（後台可以替行事曆的活動「補照片／影片」）。
function mapActivity(snap) {
  const d = snap.data()
  const v = d.video
  return {
    id: snap.id,
    title: d.title ?? '',
    start: toDate(d.date),
    note: d.note ?? '',
    photo: d.photo ?? '',
    photos: Array.isArray(d.photos) ? d.photos.filter((x) => typeof x === 'string') : [], // 照片 id（照順序）
    coverId: d.coverId ?? '',
    videoUrl: d.videoUrl ?? '',
    igUrl: typeof d.igUrl === 'string' ? d.igUrl : '',
    video: v?.key ? { key: v.key, type: v.type, size: Number(v.size), chunks: Number(v.chunks) } : null,
    source: 'record'
  }
}

const activitiesSource = shared((data, status) => {
  if (isDemo) {
    data.value = []
    status.value = 'ready'
    return
  }
  listen(collection(db, 'activities'), (snap) => snap.docs.map(mapActivity).filter((a) => a.start), data, status)
})

/**
 * records：後台新增的活動紀錄
 * history：科學會頁要列的活動紀錄，新的在前面。2026-12-16 起只列後台新增的，
 *          行事曆上的活動不再自動列進來（像「科展初審結果公告」這種不是科學會辦的活動）
 */
export function useActivities() {
  const { data, status } = activitiesSource()
  const records = computed(() => (data.value ?? []).slice().sort((a, b) => b.start - a.start))
  const loading = computed(() => status.value === 'loading')
  return { records, history: records, status, loading }
}

// ---------- 老師 ----------
function mapTeacher(snap) {
  const d = snap.data()
  return {
    id: snap.id,
    name: d.name ?? '',
    title: d.title ?? '',
    education: d.education ?? '',
    certificates: d.certificates ?? '',
    photo: d.photo ?? '',
    order: Number(d.order ?? 0),
    retired: !!d.retired
  }
}

const teachersSource = shared((data, status) => {
  if (isDemo) {
    data.value = []
    status.value = 'ready'
    return
  }
  listen(collection(db, 'teachers'), (snap) => snap.docs.map(mapTeacher), data, status)
})

/**
 * teachers：現任（依 order）；retired：退休、已離校；all：全部（後台用）
 * usingDefault：Firestore 還沒有資料，顯示的是 src/constants/teachers.js 的預設名單
 */
export function useTeachers() {
  const { data, status } = teachersSource()
  const all = computed(() => data.value ?? [])
  const usingDefault = computed(() => status.value !== 'loading' && !all.value.length)
  const list = computed(() =>
    (usingDefault.value ? defaultTeachers.map((t, i) => ({ id: `default-${i}`, ...t })) : all.value)
      .slice()
      .sort((a, b) => a.order - b.order)
  )
  return {
    teachers: computed(() => list.value.filter((t) => !t.retired)),
    retired: computed(() => list.value.filter((t) => t.retired)),
    all,
    usingDefault,
    status
  }
}

// ---------- 網站內容（content/{section}） ----------
// 後台「網站內容」分頁改的作息時間（首頁、終端機用）、常用連結、新生專區、科系簡介。
// 某個區塊在 Firestore 沒有資料（從來沒改過，或按了「恢復預設」）就用 src/constants 裡的預設內容。
export const CONTENT_DEFAULTS = {
  bell: { items: BELL },
  links: { items: defaultLinks.common },
  freshman: { steps: freshmanSteps },
  intro: {
    lead: departmentIntro.lead,
    topics: departmentIntro.topics,
    certificates: departmentIntro.certificates,
    future: departmentIntro.future
  },
  // 共學社群頁（後台「共學社群」分頁）：頁首說明、三塊（學習資源／共學平台／解題系統）、解題系統教學步驟、常見問題
  sig: { lead: SIG_LEAD, modules: SIG_MODULES, steps: OJ_GUIDE.steps, faq: OJ_GUIDE.faq }
}

const SIG_IDS = ['resources', 'community', 'oj']
/**
 * 共學社群的每一塊整理成固定格式：id（頁內錨點）、points 一定是陣列（後台存的是用「／」分開的字）。
 * 網址空白 = 即將推出。
 */
export function sigModules(list) {
  return (list ?? []).map((m, i) => ({
    ...m,
    id: m.id || SIG_IDS[i] || `sig-${i + 1}`,
    tag: m.tag ?? '',
    lead: m.lead ?? '',
    url: m.url ?? '',
    points: Array.isArray(m.points) ? m.points : String(m.points ?? '').split('／').map((p) => p.trim()).filter(Boolean)
  }))
}

const contentSource = shared((data, status) => {
  if (isDemo) {
    data.value = {}
    status.value = 'ready'
    return
  }
  listen(
    collection(db, 'content'),
    (snap) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()])),
    data,
    status
  )
})

/** content.bell / links / freshman / intro；custom.<區塊>：後台改過了（不是預設內容） */
export function useSiteContent() {
  const { data, status } = contentSource()
  const custom = computed(() => {
    const d = data.value ?? {}
    return Object.fromEntries(Object.keys(CONTENT_DEFAULTS).map((k) => [k, !!d[k]]))
  })
  const content = computed(() => {
    const d = data.value ?? {}
    const out = {}
    for (const [key, def] of Object.entries(CONTENT_DEFAULTS)) {
      const saved = d[key]
      out[key] = saved ? Object.fromEntries(Object.keys(def).map((f) => [f, saved[f] ?? def[f]])) : def
    }
    return out
  })
  return { content, custom, status }
}

/**
 * 競賽成績（content/awards，後台「競賽成績」分頁改）。資料庫沒有就用 src/constants/competitions.js。
 * custom：後台改過了；flat：後台表單用的三張清單；其他是 /awards 頁用的分組格式
 */
export function useAwards() {
  const { data, status } = contentSource()
  const saved = computed(() => data.value?.awards ?? null)
  const flat = computed(() => (saved.value ? { craft: saved.value.craft ?? [], skills: saved.value.skills ?? [], fair: saved.value.fair ?? [] } : DEFAULT_AWARDS))
  const grouped = computed(() => groupAwards(flat.value))
  return {
    status,
    custom: computed(() => !!saved.value),
    flat,
    craftResults: computed(() => grouped.value.craftResults),
    skillResults: computed(() => grouped.value.skillResults),
    scienceFairResults: computed(() => grouped.value.scienceFairResults)
  }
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
  // 程式裡寫好的公告（src/constants/site-news.js）跟 Firestore 的合併
  return { announcements: computed(() => [...SITE_NEWS, ...(annData.value ?? [])]), status: annStatus }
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

      const builtIn = SITE_NEWS.find((a) => a.id === id)
      if (builtIn) {
        item.value = builtIn
        status.value = 'ready'
        return
      }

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
