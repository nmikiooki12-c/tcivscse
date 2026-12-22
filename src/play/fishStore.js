// 水溝釣魚的存檔：只存在這台裝置（localStorage cse-fish），不用登入、不上傳。
import { reactive } from 'vue'
import { cleanFish } from '@/play/fish'
import { nowMs } from '@/constants/beta'

const KEY = 'cse-fish'

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null')
  } catch {
    return null
  }
}

export const fish = reactive(cleanFish(read(), nowMs()))

export function saveFish() {
  try {
    localStorage.setItem(KEY, JSON.stringify(fish))
  } catch {
    // 無痕模式或空間滿了：開著的期間還是記得，關掉就沒了
  }
}

// 開了兩個分頁時，另一邊拉起來了這邊要跟著變，不然會釣到兩次
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) Object.assign(fish, cleanFish(read(), nowMs()))
  })
}
