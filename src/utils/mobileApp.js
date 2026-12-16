// 手機版 App 風格（2026-12-15 定案的設計稿）：只在「900px 以下的觸控裝置」打開，電腦就算把視窗拉窄也維持原樣。
// 打開時在 <html> 加上 class="m-app"，樣式在 src/styles/mobile-app.css，元件的 scoped 樣式直接寫 .m-app .xxx（不要用 :global(.m-app)，Vue 會把整個選擇器變成只剩 .m-app），JS 用 isMobileApp 判斷。
// 預覽網址和本機開發可以在網址加 ?app=1（在電腦上看手機版）／?app=0（關掉），記在這個分頁裡。
import { ref } from 'vue'

export const MOBILE_QUERY = '(max-width: 899.98px) and (hover: none)'
export const isMobileApp = ref(false)

// 預覽網址或本機開發（正式站永遠是 false）
export const canForce = () =>
  import.meta.env.DEV || /^tcivs-cse--[a-z0-9-]+\.web\.app$/.test(location.hostname)

function forced() {
  if (!canForce()) return null
  let q = new URLSearchParams(location.search).get('app')
  if (q) sessionStorage.setItem('cse-app-preview', q)
  else q = sessionStorage.getItem('cse-app-preview')
  return q === '1' ? true : q === '0' ? false : null
}

export function initMobileApp() {
  const mq = window.matchMedia(MOBILE_QUERY)
  const apply = () => {
    const f = forced()
    isMobileApp.value = f ?? mq.matches
    document.documentElement.classList.toggle('m-app', isMobileApp.value)
  }
  apply()
  mq.addEventListener?.('change', apply)
}
