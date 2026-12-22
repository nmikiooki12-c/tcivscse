// 農場的存檔：只存在這台裝置（localStorage cse-farm），不用登入、不上傳。
import { reactive } from 'vue'
import { cleanFarm } from '@/play/farm'
import { nowMs } from '@/constants/beta'

const KEY = 'cse-farm'

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null')
  } catch {
    return null
  }
}

export const farm = reactive(cleanFarm(read(), nowMs()))

export function saveFarm() {
  try {
    localStorage.setItem(KEY, JSON.stringify(farm))
  } catch {
    // 無痕模式或空間滿了：開著的期間還是記得，關掉就沒了
  }
}

// 開了兩個分頁時，另一邊收成了這邊要跟著變，不然會收兩次
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) Object.assign(farm, cleanFarm(read(), nowMs()))
  })
}
