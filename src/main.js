import { createApp } from 'vue'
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

initMobileApp()
initAuth()
initEggs()
const app = createApp(App).use(router).use(motion)
router.isReady().then(() => {
  app.mount('#app')
  hideSplash()
})
