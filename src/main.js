import './utils/slowmo' // 預覽網址的 ?slow=：要在別的東西之前
import { createApp } from 'vue'
import { startGlassLens } from '@/utils/glassLens'
import { startGlassLight } from '@/utils/glassLight'
import { startFocusTrap } from '@/utils/focusTrap'
import App from './App.vue'
import router from './router'
import motion from './directives/motion'
import tip from './directives/tip'
import { initAuth } from './stores/auth'
import { hideSplash } from './utils/splash'
import { initEggs } from './eggs'
import { initXmas } from './constants/xmas'
import { initNewYear } from './constants/newyear'
import { initTraffic } from './utils/traffic'
import './styles/base.css'
import './styles/fonts.css'
import './styles/mobile-app.css'
import './styles/xmas.css'
import { initMobileApp } from './utils/mobileApp'
import './utils/install' // 越早越好：接 Android 的 beforeinstallprompt
import { initI18n, crawlI18n } from './i18n'

initMobileApp()
initAuth()
initEggs()
initXmas()
initNewYear()
initTraffic()
initI18n()
const app = createApp(App).use(router).use(motion).use(tip)
router.isReady().then(() => {
  app.mount('#app')
  startGlassLens()
  startGlassLight()
  startFocusTrap()
  hideSplash()
  crawlI18n(router)
})
