import { createApp } from 'vue'
import { startGlassLens } from '@/utils/glassLens'
import { startGlassLight } from '@/utils/glassLight'
import App from './App.vue'
import router from './router'
import motion from './directives/motion'
import { initAuth } from './stores/auth'
import { hideSplash } from './utils/splash'
import { initEggs } from './eggs'
import './styles/base.css'
import './styles/fonts.css'
import './styles/mobile-app.css'
import { initMobileApp } from './utils/mobileApp'
import './utils/install' // 越早越好：接 Android 的 beforeinstallprompt
import { initI18n, crawlI18n } from './i18n'
import { initDatePickers } from './utils/dateInput'

initMobileApp()
initDatePickers()
initAuth()
initEggs()
initI18n()
const app = createApp(App).use(router).use(motion)
router.isReady().then(() => {
  app.mount('#app')
  startGlassLens()
  startGlassLight()
  hideSplash()
  crawlI18n(router)
})
