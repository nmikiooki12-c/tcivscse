<script setup>
// 右上角點頭像打開的選單（取代以前的「更多」頁）：
//   最上面是自己（頭像、名字、班級、身分）或「登入」→ 帳號（我的帳號、後台、登出）→ 資訊科的其他頁面。
// 從左邊滑出來，點外面、按 Esc、換頁都會關。
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { askLogout } from '@/stores/authFx'
import { classOfUser } from '@/utils/studentClass'
import UserAvatar from '@/components/UserAvatar.vue'
import AppIcon from '@/components/AppIcon.vue'

const props = defineProps({ open: Boolean, side: Boolean }) // side：從電腦版側邊欄打開，貼著側邊欄滑出來
const emit = defineEmits(['close'])

const route = useRoute()
const { state, isAvailable, isSignedIn, isOfficer, isStaff, teacherName } = useAuth()

const ROLE_NAME = { student: '學生', officer: '科幹', admin: '管理員' }
const subtitle = computed(() => {
  if (!isSignedIn.value) return ''
  // 老師顯示「○○○老師」，權限一樣是學生，所以不另外寫身分；同學顯示班級和座號
  if (teacherName.value) return `${teacherName.value}老師${state.role && state.role !== 'student' ? '・' + ROLE_NAME[state.role] : ''}`
  const c = isStaff.value ? null : classOfUser(state.user.email, state.classCode)
  const cls = c ? `${c.name}${c.seat ? ` ${c.seat} 號` : ''}` : ''
  return [cls, ROLE_NAME[state.role]].filter(Boolean).join('・')
})

// 以前「更多」頁的目錄
const pages = [
  { to: '/awards', label: '競賽成績', desc: '工科賽、技能競賽' },
  { to: '/fees', label: '科費收支', desc: '收了多少、花在哪' },
  { to: '/message', label: '想對科學會說的話', desc: '建議、想辦的事，科幹會收到' },
  { to: '/more#department', label: '科系簡介', desc: '學什麼、課程、證照' },
  { to: '/more#freshman', label: '新生專區', desc: '剛進資訊科先做這幾件事' },
  { to: '/more#teachers', label: '教師團隊', desc: '資訊科的老師' },
  { to: '/more#links', label: '常用連結', desc: '學校網站、學習網站' }
]

const mainPages = [
  { to: '/', label: '首頁' },
  { to: '/calendar', label: '行事曆' },
  { to: '/news', label: '公告' },
  { to: '/council', label: '科學會' },
  { to: '/sig', label: '共學社群' }
]

const panel = ref(null)
// 新手教學：關掉選單、打開教學（src/components/TourGuide.vue 聽這個事件）
function openTour() {
  emit('close')
  window.dispatchEvent(new Event('cse-tour-open'))
}
function onKey(e) {
  if (e.key === 'Escape') emit('close')
}
watch(
  () => props.open,
  async (open) => {
    document.documentElement.classList.toggle('menu-open', open)
    if (open) {
      window.addEventListener('keydown', onKey)
      await nextTick()
      panel.value?.querySelector('a, button')?.focus({ preventScroll: true })
    } else {
      window.removeEventListener('keydown', onKey)
    }
  }
)
// 換頁就關（包括點選單裡的連結）
watch(() => route.fullPath, () => props.open && emit('close'))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.documentElement.classList.remove('menu-open')
})

function logout() {
  emit('close')
  askLogout()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="menu">
      <div v-if="open" class="menu-layer" :class="{ 'from-side': side }" @click.self="emit('close')">
        <nav ref="panel" class="menu" role="dialog" aria-modal="true" aria-label="帳號和其他頁面">
          <span class="grab" aria-hidden="true"></span>
          <!-- 自己 -->
          <div class="me">
            <UserAvatar
              :photo="state.photo"
              :google-photo="state.user?.googlePhoto"
              :name="state.user?.displayName"
              :size="56"
            />
            <div v-if="isSignedIn" class="me-text">
              <p class="me-name">{{ state.user.displayName }}</p>
              <p class="me-sub">{{ subtitle || state.user.email }}</p>
            </div>
            <div v-else class="me-text">
              <p class="me-name">還沒登入</p>
              <p class="me-sub">用學校帳號登入，首頁會照你們班的課表</p>
            </div>
            <button type="button" class="close" aria-label="關閉選單" @click="emit('close')">
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <RouterLink v-if="!isSignedIn && isAvailable" to="/login" class="btn login-btn">用學校帳號登入</RouterLink>

          <!-- 帳號 -->
          <ul v-if="isSignedIn" class="group" aria-label="帳號">
            <li>
              <RouterLink to="/login" class="row">
                <span class="row-ico"><AppIcon name="user" :size="20" /></span>
                <span class="row-label">我的帳號</span>
                <span class="row-desc">換頭像、班級、身分</span>
                <AppIcon name="chevron-right" :size="18" class="row-go" />
              </RouterLink>
            </li>
            <li v-if="isOfficer">
              <RouterLink to="/admin" class="row">
                <span class="row-ico"><AppIcon name="shield" :size="20" /></span>
                <span class="row-label">後台</span>
                <span class="row-desc">編輯網站內容</span>
                <AppIcon name="chevron-right" :size="18" class="row-go" />
              </RouterLink>
            </li>
            <li>
              <button type="button" class="row row--plain" @click="openTour">
                <span class="row-ico"><AppIcon name="sparkle" :size="20" /></span>
                <span class="row-label">新手教學</span>
                <span class="row-desc">再看一次怎麼用</span>
              </button>
            </li>
            <li>
              <button type="button" class="row row--plain" @click="logout">
                <span class="row-ico"><AppIcon name="logout" :size="20" /></span>
                <span class="row-label">登出</span>
              </button>
            </li>
          </ul>

          <!-- 視窗很窄（電腦、不是手機版）時，上面的導覽列收起來，主要頁面放這裡 -->
          <p class="group-title narrow-only">網站</p>
          <ul class="group narrow-only" aria-label="網站">
            <li v-for="p in mainPages" :key="p.to">
              <RouterLink :to="p.to" class="row row--noico">
                <span class="row-label">{{ p.label }}</span>
                <AppIcon name="chevron-right" :size="18" class="row-go" />
              </RouterLink>
            </li>
          </ul>

          <!-- 資訊科 -->
          <p class="group-title">資訊科</p>
          <ul class="group" aria-label="資訊科">
            <li v-for="p in pages" :key="p.to">
              <RouterLink :to="p.to" class="row row--noico">
                <span class="row-label">{{ p.label }}</span>
                <span class="row-desc">{{ p.desc }}</span>
                <AppIcon name="chevron-right" :size="18" class="row-go" />
              </RouterLink>
            </li>
          </ul>
        </nav>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.menu-layer {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: var(--scrim);
}
.menu {
  position: absolute;
  inset: 0 0 0 auto;
  width: min(340px, 86vw);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: calc(env(safe-area-inset-top) + 16px) 20px calc(env(safe-area-inset-bottom) + 24px);
  background: var(--bg);
  box-shadow: -1px 0 0 var(--line-strong), -20px 0 50px -30px rgb(0 0 0 / 0.5);
}

.me {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
  padding-bottom: 18px;
  border-bottom: 2px solid var(--ink);
}
.me-name {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 800;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.me-sub {
  margin: 2px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.close {
  align-self: start;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin: -4px -8px 0 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-2);
}
.close path {
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
}
.close:hover {
  background: var(--surface-2);
}
.login-btn {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}

.narrow-only {
  display: none;
}
@media (max-width: 639.98px) {
  html:not(.m-app) .narrow-only {
    display: block;
  }
}
.group-title {
  margin: 28px 0 0;
  padding-bottom: 8px;
  border-bottom: 2px solid var(--ink);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: var(--ink-3);
}
.group {
  list-style: none;
  margin: 0;
  padding: 0;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'label go' 'desc go';
  align-items: center;
  width: 100%;
  padding: 12px 0;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
}
.row-label {
  grid-area: label;
  font-weight: 700;
}
.row-desc {
  grid-area: desc;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.row-go {
  grid-area: go;
  color: var(--ink-3);
  transition: transform var(--dur-1) var(--ease-out);
}
.row[aria-current='page'] .row-label {
  color: var(--brand);
}
@media (hover: hover) {
  .row:hover .row-go {
    transform: translateX(3px);
    color: var(--ink);
  }
}
.row--plain .row-label {
  font-weight: 500;
  color: var(--ink-2);
}

/* 從左邊滑進來，底色淡入 */
.menu-enter-active,
.menu-leave-active {
  transition: background var(--dur-2) var(--ease-out);
}
.menu-enter-active .menu,
.menu-leave-active .menu {
  transition: transform var(--dur-2) var(--ease-out);
}
.menu-enter-from,
.menu-leave-to {
  background: rgb(0 0 0 / 0);
}
.menu-enter-from .menu,
.menu-leave-to .menu {
  transform: translateX(100%);
}
@media (prefers-reduced-motion: reduce) {
  .menu-enter-active,
  .menu-leave-active,
  .menu-enter-active .menu,
  .menu-leave-active .menu {
    transition: none;
  }
}

.row-ico,
.grab {
  display: none;
}

/* ---------- 手機版（App 風格，html.m-app）：從底部升起的面板，自己、帳號、資訊科各是一張白卡 ---------- */
.m-app .menu {
  inset: auto 8px calc(8px + env(safe-area-inset-bottom) * 0.5) 8px;
  width: auto;
  max-height: calc(100svh - 56px);
  padding: 8px 14px 18px;
  border: 1px solid var(--glass-border);
  border-radius: 34px;
  background: var(--glass-bg-strong);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  box-shadow: var(--glass-shadow);
}
.m-app .grab {
  display: block;
  width: 40px;
  height: 5px;
  margin: 2px auto 12px;
  border-radius: 999px;
  background: var(--line-strong);
}
.m-app .me {
  padding: 16px;
  border: 0;
  border-radius: var(--card-radius);
  background: var(--surface);
}
.m-app .close {
  align-self: center;
  margin: 0;
  background: var(--tile);
}
.m-app .login-btn {
  margin-top: 12px;
  min-height: 52px;
}
.m-app .group-title {
  margin: 18px 6px 8px;
  padding: 0;
  border: 0;
  font-size: 0.75rem;
}
.m-app .group {
  margin-top: 12px;
  padding: 4px 14px;
  border-radius: var(--card-radius);
  background: var(--surface);
}
.m-app .group-title + .group {
  margin-top: 0;
}
.m-app .group li + li .row {
  border-top: 1px solid var(--line);
}
.m-app .row {
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'ico label go' 'ico desc go';
  column-gap: 14px;
  min-height: 64px;
  padding: 10px 0;
  border-bottom: 0;
}
.m-app .row-ico {
  grid-area: ico;
  display: grid;
  place-items: center;
  width: 28px;
  height: 42px;
  color: var(--ink);
}
/* 2026-12-15：圖示不要底色方塊，只留線條（頭像除外）；「資訊科」那張卡的項目不放圖示 */
.m-app .row--noico {
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'label go' 'desc go';
}
.m-app .row--plain {
  grid-template-areas: 'ico label go';
  min-height: 56px;
}
.m-app .row--plain .row-label {
  color: var(--ink-2);
}
.m-app .row:active {
  opacity: 0.6;
}
.m-app .menu-enter-from .menu,
.m-app .menu-leave-to .menu {
  transform: translateY(calc(100% + 16px));
}

/* ---------- 新版 UI（2026-12-17）：打開 460ms、長尾巴；關掉 260ms。裡面每一列錯開一點浮上來 ---------- */
.menu-enter-active {
  transition: background 0.3s ease;
}
.menu-leave-active {
  transition: background 0.2s ease;
}
.menu-enter-active .menu {
  transition: transform 460ms var(--ease-drawer), opacity 220ms ease;
}
.menu-leave-active .menu {
  transition: transform 260ms var(--ease-drawer), opacity 160ms ease;
}
.menu-enter-active :is(.me, .group, .group-title, .login-btn) {
  animation: row-in 400ms var(--ease-out) backwards;
}
.menu-enter-active .group { animation-delay: 90ms; }
.menu-enter-active .group-title { animation-delay: 125ms; }
.menu-enter-active .group-title + .group { animation-delay: 160ms; }
@keyframes row-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

/* 電腦版有側邊欄：一片玻璃貼著側邊欄、靠下（從帳號那顆按鈕長出來），列有 icon、沒有線 */
@media (min-width: 1100px) {
  :root:not(.m-app) .menu-layer {
    left: var(--side-w);
    top: var(--beta-h, 0px);
  }
  :root:not(.m-app) .menu {
    inset: auto auto 16px 0;
    width: 360px;
    max-height: calc(100% - 32px);
    padding: 18px 14px 10px;
    border: 1px solid var(--glass-border);
    border-radius: 30px;
    background: var(--glass-bg-strong);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
    backdrop-filter: blur(24px) saturate(180%);
    box-shadow: var(--glass-shadow);
    transform-origin: 0% 100%;
  }
  :root:not(.m-app) .menu-enter-from .menu,
  :root:not(.m-app) .menu-leave-to .menu {
    transform: translate(-10px, 10px) scale(0.92);
    opacity: 0;
  }
  :root:not(.m-app) .me {
    padding: 0 6px 14px;
    border-bottom: 1px solid var(--line);
  }
  :root:not(.m-app) .close {
    width: 40px;
    height: 40px;
    margin: 0;
    border: 1px solid var(--glass-border);
    background: var(--glass-bg);
    box-shadow: var(--glass-shadow);
  }
  :root:not(.m-app) .group-title {
    margin: 16px 10px 4px;
    padding: 0;
    border: 0;
    font-family: inherit;
    font-weight: 700;
    letter-spacing: 0;
  }
  :root:not(.m-app) .group {
    margin-top: 10px;
  }
  :root:not(.m-app) .row {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: 'ico label go' 'ico desc go';
    column-gap: 12px;
    padding: 10px;
    border: 0;
    border-radius: 16px;
    transition: background-color 0.16s ease, transform 0.16s var(--ease-out);
  }
  :root:not(.m-app) .row--noico {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'label go' 'desc go';
  }
  :root:not(.m-app) .row--plain {
    grid-template-areas: 'ico label go';
  }
  :root:not(.m-app) .row-ico {
    grid-area: ico;
    display: grid;
    place-items: center;
    width: 28px;
    color: var(--ink);
  }
  :root:not(.m-app) .row:active {
    transform: scale(0.98);
  }
}
@media (hover: hover) and (pointer: fine) and (min-width: 1100px) {
  :root:not(.m-app) .row:hover {
    background: var(--lens);
  }
}
@media (prefers-reduced-motion: reduce) {
  .menu-enter-active :is(.me, .group, .group-title, .login-btn) {
    animation: none;
  }
}
</style>
