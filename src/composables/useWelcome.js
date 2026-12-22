// 第一次使用的歡迎畫面（WelcomeScreen.vue）開著的時候，新手教學和更新小卡要等它關掉
import { ref } from 'vue'
export const welcomeOpen = ref(false)
// 新手教學開著（TourGuide.vue 設），底部的安裝提示和小提示先讓開
export const tourOpen = ref(false)
