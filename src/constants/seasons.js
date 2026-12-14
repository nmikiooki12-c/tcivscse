// 節日裝飾的期間（台灣時間）。每年自動重複，不用每年改。
// 聖誕節：12/18 00:00 到 12/26 00:00（平安夜、聖誕節那週，加上前面一個週末）。
//   期間內首頁報頭多一行「聖誕節還有幾天」和一顆星星、報頭飄雪、跑馬燈最前面多一則「聖誕節 剩 N 天」、頁尾飄雪。
//   「減少動態效果」開著時不飄雪，其他照常（都是靜態的字）。
// 本機開發和 PR 預覽網址可以在網址加 ?xmas=on／off 強制打開或關掉（記在這個分頁的 sessionStorage）。
import { ref } from 'vue'

const TZ_OFFSET = 8 * 60 // 台灣 UTC+8，沒有夏令時間

/** 把任何時間換成「台灣的年月日時」 */
function taipei(now) {
  const t = new Date(now.getTime() + (TZ_OFFSET + now.getTimezoneOffset()) * 60000)
  return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }
}

const isPreviewHost = () => typeof location !== 'undefined' && /^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname)

function override() {
  if (typeof window === 'undefined' || !(import.meta.env.DEV || isPreviewHost())) return null
  let q = new URLSearchParams(window.location.search).get('xmas')
  try {
    if (q) sessionStorage.setItem('cse-xmas-preview', q)
    else q = sessionStorage.getItem('cse-xmas-preview')
  } catch {
    /* 存不了就只看網址 */
  }
  return q === 'on' ? true : q === 'off' ? false : null
}

/** 只在本機開發和 PR 預覽網址有效的網址開關（例如 ?xmasdemo），正式站永遠是 false */
export function previewFlag(name) {
  if (typeof window === 'undefined' || !(import.meta.env.DEV || isPreviewHost())) return false
  return new URLSearchParams(window.location.search).has(name)
}

/** 現在是不是聖誕節期間（12/18–12/25，台灣時間） */
export function isXmas(now = new Date()) {
  const o = override()
  if (o !== null) return o
  const { m, d } = taipei(now)
  return m === 12 && d >= 18 && d <= 25
}

/** 報頭那一行的字：聖誕節還有 N 天／今晚是平安夜／聖誕快樂 */
export function xmasLine(now = new Date()) {
  const { m, d } = taipei(now)
  if (m === 12 && d === 25) return '聖誕快樂'
  if (m === 12 && d === 24) return '今晚是平安夜'
  if (m === 12 && d < 25) return `聖誕節還有 ${25 - d} 天`
  return '聖誕快樂' // 預覽時（?xmas=on）在別的日期看
}

// 整個網站共用一個開關，每分鐘看一次（跨過 12/18、12/26 零點會自己換）
export const xmasOn = ref(isXmas())
if (typeof window !== 'undefined') setInterval(() => (xmasOn.value = isXmas()), 60000)
