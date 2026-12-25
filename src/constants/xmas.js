// 聖誕版（2026-12-23 00:00 到 12-25 23:59，台灣時間）：配色「雪夜松林」、雪（每天第一次打開「雪落定」）、
// 首頁的聖誕卡片（程式碼聖誕樹）、聖誕帽、冬青、雪蓋，還有 GIFTS.EXE 消方塊彩蛋（點首頁聖誕卡片打開）；
// 12/25 當天第一次打開播聖誕版的「你好」（WelcomeScreen.vue）。設計稿是「資訊科網站 UI」的「聖誕版」頁。
// - 時間用校正過的 nowMs()（跟網站伺服器對過），裝置時間不準也會在同一刻換裝、同一刻收起來
// - 開著網站跨過 12/23 00:00 或 12/26 00:00 也會自己換（每分鐘看一次）
// - 開著的時候 <html> 加上 class="xmas"，全站的聖誕樣式在 src/styles/xmas.css，都寫在 html.xmas 底下；
//   那三天紫色整個換成松綠（覆寫 --brand 這些變數），每一頁都跟著換
// - 預覽網址（tcivs-cse--…web.app）和本機加 ?xmas=1 先看效果（當作 12/23）；?xmas=24、?xmas=25 看那天；?xmas=0 看平常的樣子（聖誕那三天也可以）
import { computed, ref } from 'vue'
import { nowMs, syncClock } from './beta'
import { nowShift } from '@/utils/siteNow'

export const XMAS = {
  START: new Date('2026-12-23T00:00:00+08:00'),
  END: new Date('2026-12-26T00:00:00+08:00'),
  DAY: new Date('2026-12-25T00:00:00+08:00')
}

const isPreviewHost = () => typeof location !== 'undefined' && /^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname)
const PREVIEW_KEY = 'cse-xmas-preview'

// 預覽：記在這個分頁（換頁後網址的 ?xmas 會不見）
function previewDay() {
  if (typeof window === 'undefined' || !(import.meta.env.DEV || isPreviewHost())) return null
  const q = new URLSearchParams(location.search).get('xmas')
  try {
    if (q === '0') sessionStorage.setItem(PREVIEW_KEY, '0')
    else if (q) sessionStorage.setItem(PREVIEW_KEY, ['24', '25'].includes(q) ? q : '23')
    const v = sessionStorage.getItem(PREVIEW_KEY)
    return v != null ? Number(v) : null
  } catch {
    return null
  }
}
const preview = previewDay()
/** 是不是在預覽（?xmas=）：雪落定每次重新整理都播 */
export const xmasPreview = !!preview

/** 現在（預覽時是模擬的那天中午） */
function xmasNow() {
  if (preview === 0) return XMAS.END.getTime() // 看平常的樣子
  if (preview) return new Date(`2026-12-${preview}T12:00:00+08:00`).getTime()
  if (nowShift()) return Date.now() + nowShift() // 預覽網址的 ?now=、?ny=
  return nowMs()
}

const now = ref(xmasNow())
/** 現在是不是聖誕版 */
export const xmasOn = computed(() => now.value >= XMAS.START.getTime() && now.value < XMAS.END.getTime())
/** 離 12/25 還有幾天（台灣時間的日期算；當天是 0） */
export const xmasDaysLeft = computed(() => {
  const day = (t) => Math.floor((t + 8 * 3600e3) / 86400e3)
  return Math.max(0, day(XMAS.DAY.getTime()) - day(now.value))
})

/** 今天（台灣時間）的日期代碼，例如 20261223：GIFTS.EXE 每天的禮物順序用它當種子，大家玩同一題 */
export function xmasDayKey() {
  const d = new Date(xmasNow() + 8 * 3600e3)
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate()
}

/** 打開 GIFTS.EXE（App.vue 接） */
export function openGifts(e) {
  window.dispatchEvent(new CustomEvent('gifts-egg', { detail: { from: e?.currentTarget } }))
}

let started = false
export function initXmas() {
  if (started || typeof window === 'undefined') return
  started = true
  const apply = () => {
    now.value = xmasNow()
    document.documentElement.classList.toggle('xmas', xmasOn.value)
  }
  apply()
  // 快到的那幾天才跟伺服器對一次時間（正式開放後就沒有等待頁幫忙對了）
  const t = Date.now()
  if (preview == null && t > XMAS.START.getTime() - 86400e3 && t < XMAS.END.getTime() + 86400e3) syncClock().then(apply)
  setInterval(apply, 60000)
}
