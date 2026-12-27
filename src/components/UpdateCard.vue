<script setup>
// 網站更新小卡：有新版本時，左下角（手機在底部導覽上面）出現一次「NEW 版本號＋這次更新的名字＋去看看」。
// 看過（按去看看、按叉叉、或自己打開版本日誌）就記在這台裝置（localStorage cse-seen-version），同一版不再出現。
// 第一次來的人不跳（新手教學會帶），只把目前版本記下來。
// 等載入畫面收起來、畫面上沒有其他視窗（新手教學、條款、面板）才出現，不跟它們搶。
// 預覽網址可以加 ?new=1 直接看。
import { welcomeOpen } from '@/composables/useWelcome'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { publicReleases as releases, currentVersion } from '@/utils/changelog'
import { splashDone } from '@/utils/splash'
import { canForce } from '@/utils/mobileApp'
import AppIcon from '@/components/AppIcon.vue'

const KEY = 'cse-seen-version'
const route = useRoute()
const show = ref(false)
const latest = computed(() => releases[0])

function read() {
  try {
    return localStorage.getItem(KEY)
  } catch (e) {
    return currentVersion
  }
}
function markSeen() {
  try {
    localStorage.setItem(KEY, currentVersion)
  } catch (e) {}
  show.value = false
}

const busy = () => welcomeOpen.value || document.documentElement.classList.contains('sheet-open') || !!document.querySelector('[role="dialog"]')

onMounted(async () => {
  if (!currentVersion) return
  const force = canForce() && new URLSearchParams(location.search).get('new') === '1'
  const seen = read()
  if (!force) {
    if (!seen) return markSeen()
    if (seen === currentVersion) return
  }
  await splashDone()
  // 最多等 60 秒，讓新手教學、條款這些先處理完
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 2000))
    if (route.path === '/changelog') return markSeen()
    if (!busy()) {
      show.value = true
      return
    }
  }
})

watch(
  () => route.path,
  (p) => {
    if (p === '/changelog' && show.value) markSeen()
  }
)
</script>

<template>
  <Transition name="upd">
    <aside v-if="show && latest" class="upd" aria-label="網站更新">
      <RouterLink to="/changelog" class="upd-main" @click="markSeen">
        <span class="upd-tag"><b>NEW</b><span class="num">{{ latest.version }}</span></span>
        <span class="upd-title">{{ latest.title }}</span>
        <span class="upd-go">去看看<AppIcon name="chevron-right" :size="14" /></span>
      </RouterLink>
      <button type="button" class="upd-x" aria-label="知道了，關掉" @click="markSeen">
        <AppIcon name="close" :size="16" />
      </button>
    </aside>
  </Transition>
</template>

<style scoped>
.upd {
  position: fixed;
  z-index: 60;
  left: 12px;
  right: 12px;
  bottom: calc(var(--nav-space, 0px) + 12px);
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 380px;
  padding: 6px 6px 6px 16px;
  border-radius: 20px;
  background: var(--ink);
  color: var(--bg);
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.18);
}
@media (min-width: 900px) {
  .upd {
    left: calc(var(--side-w, 0px) + 20px);
    right: auto;
    bottom: 20px;
    width: 360px;
  }
}
.upd-main {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-areas: 'tag go' 'title go';
  align-items: center;
  gap: 2px 12px;
  padding: 6px 0;
  color: inherit;
  text-decoration: none;
}
.upd-tag {
  grid-area: tag;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.75rem;
  opacity: 0.7;
}
.upd-tag b {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--brand-fill);
  color: var(--on-brand);
  font-size: 0.6875rem;
  letter-spacing: 0.04em;
  opacity: 1;
}
.upd-tag:has(b) {
  opacity: 1;
}
.upd-tag .num {
  opacity: 0.8;
}
.upd-title {
  grid-area: title;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 700;
  font-size: 0.9375rem;
}
.upd-go {
  grid-area: go;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 8px 12px;
  border-radius: 999px;
  background: var(--bg);
  color: var(--ink);
  font-size: 0.8125rem;
  font-weight: 700;
  transition: transform 160ms var(--ease-out);
}
.upd-main:active .upd-go {
  transform: scale(0.96);
}
.upd-x {
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: inherit;
  opacity: 0.6;
  transition: opacity 160ms, background 160ms;
}
@media (hover: hover) and (pointer: fine) {
  .upd-x:hover {
    opacity: 1;
    background: rgb(255 255 255 / 0.12);
  }
  .upd-main:hover .upd-go {
    transform: translateX(2px);
  }
}
.upd-enter-active {
  transition: opacity 280ms var(--ease-out), transform 280ms var(--ease-out);
}
.upd-leave-active {
  transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out);
}
.upd-enter-from {
  opacity: 0;
  transform: translateY(16px) scale(0.97);
}
.upd-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
@media (prefers-reduced-motion: reduce) {
  .upd-enter-from,
  .upd-leave-to {
    transform: none;
  }
}
</style>
