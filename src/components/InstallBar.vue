<script setup>
// 還沒安裝成 App：底部一直有一條提示（不能關），手機、電腦、有沒有登入都一樣（2026-12-18 起）。
//   - 瀏覽器給了安裝視窗（Android Chrome、電腦 Chrome／Edge）：按「安裝」直接叫出來
//   - 不能直接裝（iPhone、Mac Safari…）：按「怎麼加」在提示裡展開步驟，再按一次收起來
//   - 裝不了的瀏覽器（電腦版 Firefox）不顯示；從主畫面／App 打開（standalone）也不顯示
// 歡迎畫面、新手教學開著時先不出來；後台、登入頁不顯示。
// 手機在底部控制列上面一整條；電腦是右下角一顆玻璃膠囊。出現時 html 加 has-install-bar（mobile-app.css 讓出空間）。
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { isMobileApp } from '@/utils/mobileApp'
import { installMode, INSTALL_STEPS, startInstall } from '@/utils/install'
import { welcomeOpen, tourOpen } from '@/composables/useWelcome'
import AppIcon from '@/components/AppIcon.vue'

const route = useRoute()
const mode = computed(() => installMode())
const show = computed(() => !!mode.value && !welcomeOpen.value && !tourOpen.value && !/^\/(admin|login)/.test(route.path))
const help = ref(false)
watchEffect(() => document.documentElement.classList.toggle('has-install-bar', show.value))

async function go() {
  if (mode.value === 'prompt') return startInstall()
  help.value = !help.value
}
const onHelp = () => (help.value = true)
onMounted(() => window.addEventListener('cse-install-help', onHelp))
onBeforeUnmount(() => window.removeEventListener('cse-install-help', onHelp))
</script>

<template>
  <Transition name="ib">
    <div v-if="show" class="install-bar glass" :class="{ 'is-desk': !isMobileApp, 'is-open': help }" role="region" aria-label="安裝科網">
      <div class="row">
        <AppIcon name="download" :size="18" class="ico" />
        <span class="txt">
          <b>{{ isMobileApp ? '加到主畫面' : '安裝科網' }}</b><span class="sub">，{{ isMobileApp ? '像 App 一樣一點就開' : '像 App 一樣從桌面打開' }}</span>
        </span>
        <button type="button" class="go" :aria-expanded="mode === 'prompt' ? undefined : help" @click="go">
          {{ mode === 'prompt' ? '安裝' : help ? '收起' : '怎麼加' }}
        </button>
      </div>
      <p v-if="help && INSTALL_STEPS[mode]" class="steps">{{ INSTALL_STEPS[mode] }}</p>
    </div>
  </Transition>
</template>

<style scoped>
.install-bar {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(98px + env(safe-area-inset-bottom)); /* 手機：在底部玻璃控制列上面 */
  z-index: 40;
  padding: 6px 6px 6px 14px;
  border-radius: 22px;
  color: var(--ink);
  font-size: 0.875rem;
}
/* 手機：一條細的，只留標題和按鈕 */
.install-bar:not(.is-desk) {
  padding: 4px 4px 4px 12px;
  font-size: 0.8125rem;
}
.install-bar:not(.is-desk) .row {
  min-height: 34px;
}
.install-bar:not(.is-desk) .sub {
  display: none;
}
.install-bar:not(.is-desk) .go {
  min-height: 34px;
  padding: 0 14px;
}
.install-bar.is-desk {
  left: auto;
  right: 24px;
  bottom: 24px;
  max-width: 380px;
}
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
}
.ico {
  flex: none;
  color: var(--brand);
}
.txt {
  flex: 1;
  min-width: 0;
}
.sub {
  color: var(--ink-2);
}
.go {
  flex: none;
  min-height: 40px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: var(--brand);
  color: #fff;
  font: inherit;
  font-weight: 700;
  transition: transform 160ms var(--ease-out);
}
.go:active {
  transform: var(--glass-press);
}
.steps {
  margin: 4px 8px 8px 28px;
  color: var(--ink-2);
  line-height: 1.6;
}
.ib-enter-active {
  transition: opacity 0.3s var(--ease-out), transform 0.46s var(--ease-glass);
}
.ib-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.ib-enter-from,
.ib-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.97);
}
@media (prefers-reduced-motion: reduce) {
  .ib-enter-active,
  .ib-leave-active {
    transition: opacity 0.2s ease;
  }
  .ib-enter-from,
  .ib-leave-to {
    transform: none;
  }
}
</style>
