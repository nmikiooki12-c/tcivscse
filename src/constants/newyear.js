// 元旦版（2026-12-31 00:00 到 2027-01-03 23:59，台灣時間）：跨年當天到元旦連假最後一天，1/4 上學時已經收起來。
// - 首頁最上面的卡片（NewYearCard.vue）：很大的年份站在地平線上，「0」就是太陽，晚上換成月亮；
//   12/31 倒數，零點年份翻成 2027。按「放煙火」或點天空會放煙火
// - 跨年那一刻開著網站，不管在哪一頁都會放一次（NewYearMidnight.vue）
// - logo 後面的太陽／月亮、載入動畫的年份（public/boot/splash.js）、1/1 的「新年快樂」（WelcomeScreen.vue）、課表桌布
// - 紫色不換：平常的紫色就是夜空。顏色只用 base.css 的 --ny-* 變數
// - 時間用校正過的 nowMs()，跟聖誕版一樣到點自己換裝、自己收起來
// - 預覽網址加 ?ny=31（當天下午）、night（晚上）、mid（跨年前 12 秒）、1（元旦早上）、2（連假）、0（平常的樣子）
import { computed, ref } from 'vue'
import { nowMs, syncClock } from './beta'
import { nowShift } from '@/utils/siteNow'

const START = new Date('2026-12-31T00:00:00+08:00').getTime()
const MIDNIGHT = new Date('2027-01-01T00:00:00+08:00').getTime()
const END = new Date('2027-01-04T00:00:00+08:00').getTime()

const current = () => (nowShift() ? Date.now() + nowShift() : nowMs())
const now = ref(current())
/** 現在是不是元旦版 */
export const nyOn = computed(() => now.value >= START && now.value < END)
/** 跨年了沒 */
export const nyArrived = computed(() => now.value >= MIDNIGHT)
/** 離跨年還有幾秒 */
export const nyLeft = computed(() => Math.max(0, Math.ceil((MIDNIGHT - now.value) / 1000)))
/** 1/1 是 1、1/2 是 2（台灣時間） */
export const nyDay = computed(() => Math.floor((now.value - MIDNIGHT) / 86400e3) + 1)
/** 太陽出來了沒：1 月初台中大約 6:40 日出、17:25 日落 */
export const nySun = computed(() => {
  const min = Math.floor((now.value + 8 * 3600e3) / 60e3) % 1440
  return min >= 400 && min < 1045
})

let started = false
export function initNewYear() {
  if (started || typeof window === 'undefined') return
  started = true
  let timer = 0
  const tick = () => {
    clearTimeout(timer)
    now.value = current()
    // 12/31 每秒更新（倒數），其他時候一分鐘看一次就好；都對齊整秒，零點才會準時翻
    const step = now.value >= START && now.value < MIDNIGHT ? 1000 : 60000
    timer = setTimeout(tick, step - (now.value % step) + 5)
  }
  tick()
  document.addEventListener('visibilitychange', () => document.hidden || tick())
  // 快到的那幾天才跟伺服器對一次時間
  if (!nowShift() && now.value > START - 86400e3 && now.value < END + 86400e3) syncClock().then(tick)
}
