// 單篇頁面（公告、活動紀錄）的分頁標題：內容讀到後換成那篇自己的標題。
// Google 看的是 JavaScript 跑完的標題，每篇都叫「公告」的話，搜尋結果會分不出來。
// 換頁時的通用標題在 src/router/index.js。
import { watch } from 'vue'
import { fullTitle } from '@/constants/seo'

/** key 換了（同一個元件換另一篇）也要重設；getTitle 還沒有內容時回傳空的，標題就先不動 */
export function usePageTitle(getKey, getTitle) {
  watch(
    [getKey, getTitle],
    ([, title]) => {
      if (title) document.title = fullTitle(title)
    },
    { immediate: true }
  )
}
