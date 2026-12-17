// 自己的設定：首頁要倒數哪些事、首頁要顯示哪些區塊。
// 登入的人存在 users/{uid}.prefs（換手機也一樣）；沒登入就只存在這台裝置（localStorage 'cse-prefs'）。
// 規則只接受 prefs.countdowns（最多 4 個）、prefs.hide（最多 12 個）兩個字串清單，見 firestore.rules。
import { computed, ref } from 'vue'
import { useAuth, updateMyPrefs } from './auth'
import { cleanKeys, DEFAULT_COUNTDOWNS } from '@/utils/countdowns'
import { isMobileApp } from '@/utils/mobileApp'

const LOCAL = 'cse-prefs'

// 首頁可以收起來的區塊（id 存在 prefs.hide）
export const HOME_SECTIONS = [
  { id: 'week', label: '這週', desc: '一週七天有什麼事' },
  { id: 'ticker', label: '跑馬燈', desc: '接下來的事一條一條跑過去' },
  { id: 'sig', label: '共學社群', desc: '解題系統的入口和教學' },
  { id: 'statement', label: '現在的狀況', desc: '捲動時一個字一個字亮起來的大字' },
  { id: 'rail', label: '時間軸', desc: '橫向捲動的行事曆' },
  { id: 'upcoming', label: '近期事項', desc: '接下來 30 天的事' },
  { id: 'news', label: '最新公告', desc: '最近四則公告' },
  { id: 'council', label: '科學會', desc: '這一屆的科幹' },
  { id: 'terminal', label: '終端機', desc: '用指令逛科網' },
  { id: 'links', label: '常用連結', desc: '學校、升學、競賽的網站' }
]
const SECTION_IDS = new Set(HOME_SECTIONS.map((s) => s.id))
// 沒設定過的人預設收起來的區塊：「現在的狀況」「時間軸」講的和「近期事項」是同一批事，
// 手機首頁只留近期事項一個；電腦版的時間軸是一張可以左右捲的卡片（TimelineCard），預設打開。
// 想看的人可以在「我的帳號 → 設定」打開
export const DEFAULT_HIDE = ['statement', 'rail']
const defaultHide = () => (isMobileApp.value ? DEFAULT_HIDE : ['statement'])
const cleanHide = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => SECTION_IDS.has(id)))] : [])

function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL) || '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
const local = ref(readLocal())

function normalize(src) {
  return {
    countdowns: Array.isArray(src?.countdowns) ? cleanKeys(src.countdowns) : [...DEFAULT_COUNTDOWNS],
    hide: Array.isArray(src?.hide) ? cleanHide(src.hide) : [...defaultHide()]
  }
}

export function usePrefs() {
  const { state } = useAuth()
  const synced = computed(() => !!state.user)
  const prefs = computed(() => normalize(state.user && state.prefs ? state.prefs : local.value))

  /** 存設定：先改這台裝置（畫面馬上變），登入的話再寫進帳號 */
  async function savePrefs(patch) {
    const next = normalize({ ...prefs.value, ...patch })
    local.value = next
    try {
      localStorage.setItem(LOCAL, JSON.stringify(next))
    } catch {
      /* 無痕模式存不了就算了 */
    }
    if (state.user) {
      if (state.prefs) state.prefs = next // 先更新畫面，資料庫的回應稍後會蓋過來
      await updateMyPrefs(next)
    }
  }

  const isHidden = (id) => prefs.value.hide.includes(id)
  return { prefs, synced, savePrefs, isHidden }
}
