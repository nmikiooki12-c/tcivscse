<script setup>
// 手機版還沒加到主畫面：底部選單上面一直有一條提示（不能關），點了 Android 直接叫出安裝、iPhone 打開新手教學的那一頁。
// 新手教學看完才出現（教學最後一頁已經教過一次）；從主畫面打開（standalone）就不會有。後台、登入頁不顯示。
// 出現時 html 加 has-install-bar，--nav-space 跟著加高（mobile-app.css），頁尾和彩蛋通知不會被擋住。
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { TOUR_VERSION } from '@/constants/tour'
import { isMobileApp } from '@/utils/mobileApp'
import { canInstall, installed, promptInstall } from '@/utils/install'

const route = useRoute()
const { state, isSignedIn } = useAuth()
const show = computed(
  () =>
    isMobileApp.value &&
    isSignedIn.value &&
    !installed.value &&
    state.tourDone >= TOUR_VERSION &&
    !/^\/(admin|login)/.test(route.path)
)
watchEffect(() => document.documentElement.classList.toggle('has-install-bar', show.value))

async function go() {
  if (canInstall.value && (await promptInstall())) return
  window.dispatchEvent(new CustomEvent('cse-tour-open', { detail: 'install' }))
}
</script>

<template>
  <button v-if="show" type="button" class="install-bar" @click="go">
    <span class="txt"><b>加到主畫面</b>，像 App 一樣一點就開</span>
    <span class="go">{{ canInstall ? '安裝' : '怎麼加' }}</span>
  </button>
</template>

<style scoped>
.install-bar {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(84px + env(safe-area-inset-bottom) + 36px); /* 底部選單中間的首頁鍵凸出來 26px，避開 */
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 6px 0 16px;
  border: 0;
  border-radius: 14px;
  background: var(--ink);
  color: var(--bg);
  font: inherit;
  font-size: 0.875rem;
  text-align: left;
  box-shadow: 0 6px 20px rgb(0 0 0 / 0.16);
  transition: transform 0.16s var(--ease-out);
}
.install-bar:active {
  transform: scale(0.98);
}
.txt {
  flex: 1;
}
.go {
  padding: 7px 12px;
  border-radius: 10px;
  background: var(--brand);
  color: #fff;
  font-weight: 700;
}
</style>
