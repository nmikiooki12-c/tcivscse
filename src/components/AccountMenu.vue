<script setup>
import { useSheetDrag } from '@/composables/useSheetDrag'
// 右上角點頭像打開的選單（取代以前的「更多」頁）：
//   照新版設計稿（2026-12-17）：自己（頭像、名字、班級＋身分標籤）→ 兩張小卡（我的帳號、後台）
//   → 資訊科兩欄 → 最下面一列「新手教學」和紅字「登出」。
// 手機從底部升起，電腦從側邊欄的帳號按鈕旁邊長出來。點外面、按 Esc、換頁都會關。
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { askLogout } from '@/stores/authFx'
import { classOfUser } from '@/utils/studentClass'
import UserAvatar from '@/components/UserAvatar.vue'
import AppIcon from '@/components/AppIcon.vue'
import { installMode, startInstall } from '@/utils/install'
import { isMobileApp } from '@/utils/mobileApp'
import { useSettings } from '@/stores/content'
import { currentVersion } from '@/utils/changelog'
import { SOURCE_URL } from '@/constants/source'

const props = defineProps({ open: Boolean, side: Boolean }) // side：從電腦版側邊欄打開，貼著側邊欄滑出來
const emit = defineEmits(['close'])

const route = useRoute()
const { state, isAvailable, isSignedIn, isOfficer, isStaff, teacherName } = useAuth()
const { settings } = useSettings()

const ROLE_NAME = { student: '學生', officer: '科幹', admin: '管理員' }
// 第二行：班級座號（老師寫「○○○老師」）；身分（科幹、管理員）另外用紫色小標籤
const subtitle = computed(() => {
  if (!isSignedIn.value) return ''
  if (teacherName.value) return `${teacherName.value}老師`
  const c = isStaff.value ? null : classOfUser(state.user.email, state.classCode)
  return c ? `${c.name}${c.seat ? ` ${c.seat} 號` : ''}` : ''
})
const roleBadge = computed(() =>
  isSignedIn.value && state.role && state.role !== 'student' ? ROLE_NAME[state.role] : ''
)

// 以前「更多」頁的目錄
const pages = [
  { to: '/awards', label: '競賽成績', desc: '工科賽、技能競賽', icon: 'trophy' },
  { to: '/fees', label: '科費收支', desc: '收了多少、花在哪', icon: 'coins' },
  { to: '/message', label: '想對科學會說的話', desc: '建議、想辦的事', icon: 'message' },
  { to: '/more#department', label: '科系簡介', desc: '學什麼、課程、證照', icon: 'book' },
  { to: '/more#freshman', label: '新生專區', desc: '剛進資訊科先做這幾件事', icon: 'home' },
  { to: '/more#teachers', label: '教師團隊', desc: '資訊科的老師', icon: 'users' },
  { to: '/more#links', label: '常用連結', desc: '學校網站、學習網站', icon: 'arrow' }
]

const mainPages = [
  { to: '/', label: '首頁' },
  { to: '/calendar', label: '行事曆' },
  { to: '/news', label: '公告' },
  { to: '/council', label: '科學會' },
  { to: '/sig', label: '共學社群' }
]

const panel = ref(null)
// 手機版：選單高度跟加「關於科網」之前一樣（剛好到「關於科網」，再露出一點點），其他往下捲。
// 底部淡出＋露出半列，讓人知道下面還有東西；捲到底就不淡出
const aboutEl = ref(null)
const hasMore = ref(false)
function onScroll() {
  const el = panel.value
  if (!el) return
  hasMore.value = el.scrollHeight - el.scrollTop - el.clientHeight > 4
}
function fitMenu() {
  const el = panel.value
  if (!el) return
  if (!isMobileApp.value || !aboutEl.value) {
    el.style.maxHeight = ''
    return onScroll()
  }
  // 到「關於科網」再多露出 40px（標題和第一列的上半），不超過螢幕（扣掉狀態列）
  el.style.maxHeight = `min(${aboutEl.value.offsetTop + 40}px, calc(100svh - env(safe-area-inset-top) - 24px))`
  requestAnimationFrame(onScroll)
}
const { onPointerDown: dragStart } = useSheetDrag(panel, () => emit('close'))
// 新手教學：關掉選單、打開教學（src/components/TourGuide.vue 聽這個事件）
function openTour() {
  emit('close')
  window.dispatchEvent(new Event('cse-tour-open'))
}
// 加到主畫面／安裝：能直接裝就叫出安裝視窗；手機不能直接裝就打開教學的那一頁，電腦就展開底部提示的步驟
const canAdd = computed(() => !!installMode())
function install() {
  emit('close')
  if (isMobileApp.value && installMode() !== 'prompt') window.dispatchEvent(new CustomEvent('cse-tour-open', { detail: 'install' }))
  else startInstall()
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
      fitMenu()
      window.addEventListener('resize', fitMenu)
      panel.value?.querySelector('a, button')?.focus({ preventScroll: true })
    } else {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', fitMenu)
    }
  }
)
// 換頁就關（包括點選單裡的連結）
watch(() => route.fullPath, () => props.open && emit('close'))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', fitMenu)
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
        <nav ref="panel" class="menu" :class="{ 'has-more': hasMore }" role="dialog" aria-modal="true" aria-label="帳號和其他頁面" @scroll.passive="onScroll">
          <!-- 手機版：拉把、頭像和「我的帳號」「後台」固定在上面，下面的內容在選單裡捲動 -->
          <div class="menu-head">
          <span class="grab" aria-hidden="true" @pointerdown="dragStart"></span>
          <!-- 自己 -->
          <div class="me" @pointerdown="dragStart">
            <span class="me-avatar">
              <UserAvatar
                :photo="state.photo"
                :google-photo="state.user?.googlePhoto"
                :name="state.user?.displayName"
                :size="52"
              />
            </span>
            <div v-if="isSignedIn" class="me-text">
              <p class="me-name">{{ state.user.displayName }}</p>
              <p class="me-sub">
                <span v-if="subtitle || !roleBadge">{{ subtitle || state.user.email }}</span>
                <span v-if="roleBadge" class="me-role">{{ roleBadge }}</span>
              </p>
            </div>
            <div v-else class="me-text">
              <p class="me-name">還沒登入</p>
              <p class="me-sub">用學校帳號登入，首頁會照你們班的課表</p>
            </div>
            <button type="button" class="close glass-btn" aria-label="關閉選單" @click="emit('close')">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <RouterLink v-if="!isSignedIn && isAvailable" to="/login" class="btn login-btn">用學校帳號登入</RouterLink>

          <!-- 帳號：兩張小卡 -->
          <div v-if="isSignedIn" class="cards" aria-label="帳號">
            <RouterLink to="/login" class="card">
              <AppIcon name="user" :size="22" class="card-ico" />
              <b class="card-label">我的帳號</b>
              <span class="card-desc">換頭像、班級、身分</span>
            </RouterLink>
            <RouterLink v-if="isOfficer" to="/admin" class="card">
              <AppIcon name="shield" :size="22" class="card-ico" />
              <b class="card-label">後台</b>
              <span class="card-desc">編輯網站內容</span>
            </RouterLink>
          </div>
          </div>

          <!-- 視窗很窄（電腦、不是手機版）時，上面的導覽列收起來，主要頁面放這裡 -->
          <p class="group-title narrow-only">網站</p>
          <ul class="grid narrow-only" aria-label="網站">
            <li v-for="p in mainPages" :key="p.to">
              <RouterLink :to="p.to" class="item">
                <span class="item-text"><b class="item-label">{{ p.label }}</b></span>
              </RouterLink>
            </li>
          </ul>

          <!-- 資訊科：兩欄 -->
          <p class="group-title">資訊科</p>
          <ul class="grid" aria-label="資訊科">
            <li v-for="p in pages" :key="p.to">
              <RouterLink :to="p.to" class="item">
                <AppIcon :name="p.icon" :size="20" class="item-ico" />
                <span class="item-text">
                  <b class="item-label">{{ p.label }}</b>
                  <span class="item-desc">{{ p.desc }}</span>
                </span>
              </RouterLink>
            </li>
          </ul>

          <div class="foot">
            <button v-if="canAdd" type="button" class="foot-btn" @click="install">{{ isMobileApp ? '加到主畫面・像 App 一樣一點就開' : '安裝科網・像 App 一樣從桌面打開' }}</button>
            <button type="button" class="foot-btn" @click="openTour">新手教學・再看一次怎麼用</button>
            <button v-if="isSignedIn" type="button" class="foot-btn foot-btn--out" @click="logout">登出</button>
          </div>
          <!-- 手機 App 版沒有大頁尾：原本只在頁尾的入口放這裡，像 App 的「關於」 -->
          <div v-if="isMobileApp" ref="aboutEl" class="about">
            <p class="group-title">關於科網</p>
            <ul class="about-list" aria-label="關於科網">
              <li><RouterLink to="/security#feedback" class="about-item">功能回報<span class="about-desc">壞掉的地方、建議</span></RouterLink></li>
              <li><RouterLink to="/security" class="about-item">資安回報<span class="about-desc">發現漏洞</span></RouterLink></li>
              <li><RouterLink to="/terms" class="about-item">使用條款</RouterLink></li>
              <li><RouterLink to="/changelog" class="about-item">版本日誌<span class="about-desc num">{{ currentVersion }}</span></RouterLink></li>
              <li v-if="settings.igUrl"><a :href="settings.igUrl" target="_blank" rel="noopener" class="about-item">科學會 Instagram<span class="about-desc">↗</span></a></li>
              <li><a :href="SOURCE_URL" target="_blank" rel="noopener" class="about-item">原始碼<span class="about-desc">↗</span></a></li>
            </ul>
            <p class="about-note">資訊科學生會網站，屬於學生自治，由學生自行製作與維護，不是資訊科或學校的官方網站。</p>
          </div>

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
/* 一片玻璃。窄的電腦視窗：貼右邊；手機：從底部升起；有側邊欄的電腦：從帳號按鈕旁邊長出來 */
.menu {
  position: absolute;
  top: 12px;
  right: 12px;
  width: min(380px, calc(100vw - 24px));
  max-height: calc(100% - 24px);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 18px 16px 10px;
  border: 1px solid var(--glass-border);
  border-radius: 30px;
  background: var(--glass-bg-strong);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  box-shadow: var(--glass-shadow);
  transform-origin: 100% 0%;
}
.grab {
  display: none;
}

.me {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 4px 4px 0;
}
.me-avatar {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  box-shadow: 0 0 0 1.5px var(--ink);
  background: var(--brand-soft, #efeafb);
  overflow: hidden;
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
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 2px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.me-role {
  padding: 1px 7px;
  border-radius: 8px;
  background: var(--brand-soft, #efeafb);
  color: var(--brand-ink, #6d28d9);
  font-size: 0.6875rem;
  font-weight: 700;
}
.close {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border-radius: 50%;
  color: var(--ink);
}
.close path {
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
}
.login-btn {
  display: flex;
  justify-content: center;
  min-height: 48px;
  margin-top: 14px;
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  grid-auto-flow: column;
  gap: 8px;
  margin-top: 14px;
}
.card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--glass-border);
  border-radius: 20px;
  background: rgb(255 255 255 / 0.6);
  box-shadow: var(--glass-shadow);
  color: var(--ink);
  text-decoration: none;
  transition: transform 160ms var(--ease-out), background-color 160ms ease;
}
:root[data-theme='dark'] .card {
  background: rgb(255 255 255 / 0.06);
}
.card-ico {
  color: var(--brand);
}
.card-label {
  font-size: 0.875rem;
}
.card-desc {
  font-size: 0.75rem;
  color: var(--ink-2);
}

.narrow-only {
  display: none !important;
}
@media (max-width: 639.98px) {
  html:not(.m-app) .narrow-only {
    display: block !important;
  }
  html:not(.m-app) ul.narrow-only {
    display: grid !important;
  }
}
.group-title {
  margin: 0;
  padding: 16px 6px 4px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink-3);
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  height: 100%;
  padding: 10px;
  border-radius: 16px;
  color: var(--ink);
  text-decoration: none;
  transition: transform 160ms var(--ease-out), background-color 160ms ease;
}
.item-ico {
  flex: none;
  margin-top: 1px;
  color: var(--ink-2);
}
.item-label {
  display: block;
  font-size: 0.8125rem;
}
.item-desc {
  display: block;
  margin-top: 1px;
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.item[aria-current='page'] .item-label {
  color: var(--brand);
}
.about-list {
  list-style: none;
  margin: 0;
  padding: 0 6px;
}
.about-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  border-bottom: 1px solid var(--line);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--ink);
}
.about-list li:last-child .about-item {
  border-bottom: 0;
}
.about-desc {
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--ink-3);
}
.about-note {
  margin: 6px 6px 0;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--ink-3);
}
.foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}
.foot-btn {
  height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 20px;
  background: transparent;
  color: var(--ink-2);
  font: 500 0.8125rem var(--font-sans, inherit);
  transition: transform 160ms var(--ease-out), background-color 160ms ease;
}
.foot-btn--out {
  color: #d7373f;
  font-weight: 700;
}
.card:active,
.item:active,
.foot-btn:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  .item:hover,
  .foot-btn:hover {
    background: var(--lens);
  }
  .card:hover {
    background: var(--hover-glass);
  }
}

/* 打開：玻璃長出來（460ms、長尾巴）；關掉 260ms。裡面每一塊錯開一點浮上來 */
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
.menu-enter-from,
.menu-leave-to {
  background: rgb(0 0 0 / 0);
}
.menu-enter-from .menu,
.menu-leave-to .menu {
  transform: translate(10px, -10px) scale(0.92);
  opacity: 0;
}
.menu-enter-active :is(.me, .cards, .group-title, .grid, .foot, .login-btn) {
  animation: row-in 400ms var(--ease-out) backwards;
}
.menu-enter-active .cards { animation-delay: 60ms; }
.menu-enter-active .group-title { animation-delay: 100ms; }
.menu-enter-active .grid { animation-delay: 130ms; }
.menu-enter-active .foot { animation-delay: 170ms; }
@keyframes row-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

/* ---------- 手機版：從底部升起的一大片玻璃，上面有拉把 ---------- */
.m-app .menu {
  inset: auto 8px calc(8px + env(safe-area-inset-bottom) * 0.5) 8px;
  width: auto;
  max-height: calc(100svh - 56px);
  padding: 10px 14px 14px;
  border-radius: 34px;
  transform-origin: 50% 100%;
}
.m-app .menu-head {
  position: sticky;
  top: -10px;
  z-index: 2;
  margin: -10px -14px 0;
  padding: 10px 14px 6px;
  border-radius: 34px 34px 0 0;
  background: var(--glass-bg-strong);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
}
.m-app .menu.has-more {
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 44px), transparent);
  mask-image: linear-gradient(to bottom, #000 calc(100% - 44px), transparent);
}
.m-app .about {
  padding-bottom: 6px;
}
.m-app .grab {
  display: block;
  width: 40px;
  height: 5px;
  margin: 0 auto 10px;
  border-radius: 3px;
  background: rgb(0 0 0 / 0.18);
}
:root[data-theme='dark'].m-app .grab {
  background: rgb(255 255 255 / 0.25);
}
.m-app .menu-enter-from .menu,
.m-app .menu-leave-to .menu {
  transform: translateY(calc(100% + 16px));
  opacity: 1;
}

/* ---------- 電腦版有側邊欄：貼著側邊欄、靠下，從帳號按鈕長出來 ---------- */
@media (min-width: 1100px) {
  :root:not(.m-app) .menu-layer {
    left: var(--side-w);
    top: var(--beta-h, 0px);
  }
  :root:not(.m-app) .menu {
    inset: auto auto 16px 0;
    width: 380px;
    max-height: calc(100% - 32px);
    transform-origin: 0% 100%;
  }
  :root:not(.m-app) .menu-enter-from .menu,
  :root:not(.m-app) .menu-leave-to .menu {
    transform: translate(-10px, 10px) scale(0.92);
  }
}
@media (prefers-reduced-motion: reduce) {
  .menu-enter-active .menu,
  .menu-leave-active .menu {
    transition: opacity 160ms ease;
  }
  .menu-enter-from .menu,
  .menu-leave-to .menu,
  .m-app .menu-enter-from .menu,
  .m-app .menu-leave-to .menu {
    transform: none;
    opacity: 0;
  }
  .menu-enter-active :is(.me, .cards, .group-title, .grid, .foot, .login-btn) {
    animation: none;
  }
}
/* 按住上方（小橫條或名字那一列）往下拖可以關閉；這一區交給拖曳，不捲動 */
.m-app :is(.grab, .me) {
  touch-action: none;
}
.m-app .grab {
  position: relative;
}
.m-app .grab::before {
  content: '';
  position: absolute;
  inset: -12px -60px;
}
</style>
