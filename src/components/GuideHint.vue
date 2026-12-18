<script setup>
// 小提示（2026-12-18）：新手教學以外，在用得到的時候提醒一句，例如沒登入時說「第一次用學校帳號登入就會建立帳號」。
// 規則：
//   - 一次最多一則，進到那一頁 2.5 秒後才浮出來，不搶第一眼
//   - 每一則在這台裝置只出現一次（localStorage cse-hints）；按 ×、按動作、換頁都算看過
//   - 歡迎畫面、新手教學開著時、後台和登入頁不出現
// 位置：電腦在右下角安裝提示上面；手機在底部控制列（和安裝提示）上面。
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { classOfUser } from '@/utils/studentClass'
import { isMobileApp } from '@/utils/mobileApp'
import { welcomeOpen, tourOpen } from '@/composables/useWelcome'
import { OJ_URL } from '@/constants/platforms'
import AppIcon from '@/components/AppIcon.vue'

const route = useRoute()
const router = useRouter()
const { state, isSignedIn, isAvailable, isStaff } = useAuth()

const KEY = 'cse-hints'
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}
const seen = ref(read())
function markSeen(id) {
  if (seen.value.includes(id)) return
  seen.value = [...seen.value, id]
  try {
    localStorage.setItem(KEY, JSON.stringify(seen.value))
  } catch {}
}

// 每一則：在哪一頁（path，'*' = 每一頁）、給誰（guest／member）、要不要另外的條件、動作
const HINTS = [
  { id: 'join-home', path: '/', who: 'guest', text: '第一次用學校帳號登入就會建立帳號，首頁會直接顯示你們班今天的課。', act: '登入', to: '/login' },
  { id: 'join-news', path: '/news', who: 'guest', text: '有些公告只給校內同學看，用學校帳號登入才看得到。', act: '登入', to: '/login' },
  { id: 'oj-same', path: '/sig', who: 'any', text: '解題系統跟科網用同一個學校帳號登入，不用另外註冊。', act: '打開解題系統', href: OJ_URL },
  { id: 'cal-sub', path: '/calendar', who: 'any', text: '行事曆可以訂閱到手機或 Google 日曆，考試和放假會自己出現。', act: '訂閱', click: '.sub-btn' },
  {
    id: 'pick-class',
    path: '/',
    who: 'member',
    when: () => !isStaff.value && !classOfUser(state.user.email, state.classCode),
    text: '看不出你是哪一班。到「我的帳號」選好班級，首頁就會有你們班的課表。',
    act: '選班級',
    to: '/login'
  },
  { id: 'countdown', path: '/', who: 'member', text: '首頁的倒數可以換成你想看的日子，最多四個：點倒數旁邊的「換一個倒數」。' },
  { id: 'search-key', path: '*', who: 'any', desk: true, text: '按 / 或 ⌘K 可以搜尋全站：公告、老師、活動、頁面都找得到。' }
]

const blocked = computed(() => welcomeOpen.value || tourOpen.value || !state.ready || /^\/(admin|login)/.test(route.path))
const pick = () => {
  const p = route.path
  return HINTS.find(
    (h) =>
      !seen.value.includes(h.id) &&
      (h.path === '*' || h.path === p) &&
      (h.who === 'any' || (h.who === 'guest' ? !isSignedIn.value && isAvailable : isSignedIn.value)) &&
      (!h.desk || !isMobileApp.value) &&
      (!h.when || h.when())
  )
}

const hint = ref(null)
let timer = 0
function schedule() {
  clearTimeout(timer)
  if (hint.value) markSeen(hint.value.id)
  hint.value = null
  if (blocked.value) return
  timer = setTimeout(() => {
    if (blocked.value) return
    hint.value = pick() || null
  }, 2500)
}
watch(() => [route.path, blocked.value, isSignedIn.value], schedule, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))

function close() {
  if (hint.value) markSeen(hint.value.id)
  hint.value = null
}
function act() {
  const h = hint.value
  close()
  if (h.to) router.push(h.to)
  else if (h.href) window.open(h.href, '_blank', 'noopener')
  else if (h.click) document.querySelector(h.click)?.click()
}
</script>

<template>
  <Transition name="gh">
    <aside v-if="hint" :key="hint.id" class="guide-hint glass" :class="{ 'is-desk': !isMobileApp }" role="status">
      <AppIcon name="bulb" :size="18" class="ico" />
      <p class="text">{{ hint.text }}</p>
      <div class="acts">
        <button v-if="hint.act" type="button" class="act" @click="act">{{ hint.act }}</button>
        <button type="button" class="x" aria-label="知道了" title="知道了" @click="close">
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
    </aside>
  </Transition>
</template>

<style scoped>
.guide-hint {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(var(--nav-space, 98px) + 12px);
  z-index: 41;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 10px 12px 14px;
  border-radius: 22px;
  color: var(--ink);
  font-size: 0.875rem;
}
.guide-hint.is-desk {
  left: auto;
  right: 24px;
  bottom: 24px;
  width: 360px;
}
:root.has-install-bar .guide-hint.is-desk {
  bottom: 88px;
}
.ico {
  flex: none;
  margin-top: 1px;
  color: var(--brand);
}
.text {
  flex: 1;
  margin: 0;
  line-height: 1.55;
}
.acts {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.act {
  min-height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: var(--lens);
  color: var(--lens-ink);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 700;
  white-space: nowrap;
  transition: transform 160ms var(--ease-out);
}
.x {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-3);
  transition: transform 160ms var(--ease-out), color 0.16s ease;
}
.x svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
.act:active,
.x:active {
  transform: var(--glass-press);
}
@media (hover: hover) and (pointer: fine) {
  .x:hover {
    color: var(--ink);
  }
}
.gh-enter-active {
  transition: opacity 0.3s var(--ease-out), transform 0.46s var(--ease-glass);
}
.gh-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.gh-enter-from,
.gh-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.97);
}
@media (prefers-reduced-motion: reduce) {
  .gh-enter-from,
  .gh-leave-to {
    transform: none;
  }
}
</style>
