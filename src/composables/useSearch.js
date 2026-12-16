// 全站搜尋（SearchPalette.vue）的開關。側邊欄的搜尋按鈕、上方導覽列的放大鏡、鍵盤 / 和 ⌘K／Ctrl+K 都用這個打開。
import { ref } from 'vue'

export const searchOpen = ref(false)
export const openSearch = () => (searchOpen.value = true)
export const closeSearch = () => (searchOpen.value = false)
