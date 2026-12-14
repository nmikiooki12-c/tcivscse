<script setup>
// 右上角點頭像打開的選單（取代以前的「更多」頁）：
//   最上面是自己（頭像、名字、班級、身分）或「登入」→ 帳號（我的帳號、後台、登出）→ 資訊科的其他頁面。
// 電腦：從右邊滑出來。手機 App 模式：從下面拉起來的面板（上面有一條小把手，往下拉就關），
//   另外多一列「外觀」（App 模式的上方列沒有黑底／白底按鈕）。
// 點外面、按 Esc、換頁都會關。
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth, signOut } from '@/stores/auth'
import { classOfUser } from '@/utils/studentClass'
import UserAvatar from '@/components/UserAvatar.vue'
import AppIcon from '@/components/AppIcon.vue'
import { theme, toggleTheme } from '@/stores/theme'

const props = defineProps({ open: Boolean })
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
  { to: '/awards', icon: 'awards', label: '競賽成績', desc: '工科賽、技能競賽' },
  { to: '/fees', icon: 'fees', label: '科費收支', desc: '收了多少、花在哪' },
  { to: '/more#department', icon: 'school', label: '科系簡介', desc: '學什麼、課程、升學' },
  { to: '/more#freshman', icon: 'sprout', label: '新生專區', desc: '剛進資訊科先做這幾件事' },
  { to: '/more#teachers', icon: 'teachers', label: '教師團隊', desc: '資訊科的老師' },
  { to: '/more#links', icon: 'link', label: '常用連結', desc: '學校網站、學習網站' }
]

// 手機面板：從把手往下拉超過一段距離（或甩下去）就關，不夠就彈回去
const drag = ref(0)
let startY = null
let startT = 0
function dragStart(e) {
  startY = e.clientY
  startT = performance.now()
  e.currentTarget.setPointerCapture?.(e.pointerId)
}
function dragMove(e) {
  if (startY === null) return
  drag.value = Math.max(0, e.clientY - startY)
}
function dragEnd() {
  if (startY === null) return
  const fast = drag.value / Math.max(1, performance.now() - startT) > 0.6
  if (drag.value > 120 || (fast && drag.value > 30)) emit('close')
  startY = null
  drag.value = 0
}

const panel = ref(null)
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

async function logout() {
  emit('close')
  await signOut()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="menu">
      <div v-if="open" class="menu-layer" @click.self="emit('close')">
        <nav
          ref="panel"
          class="menu"
          :class="{ 'is-dragging': drag > 0 }"
          :style="drag ? { transform: `translateY(${drag}px)` } : null"
          role="dialog"
          aria-modal="true"
          aria-label="帳號和其他頁面"
        >
          <!-- 手機面板的把手：往下拉就關 -->
          <div
            class="grabber"
            aria-hidden="true"
            @pointerdown="dragStart"
            @pointermove="dragMove"
            @pointerup="dragEnd"
            @pointercancel="dragEnd"
          ><span></span></div>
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
              <AppIcon name="close" :size="20" />
            </button>
          </div>

          <RouterLink v-if="!isSignedIn && isAvailable" to="/login" class="btn login-btn">用學校帳號登入</RouterLink>

          <!-- 帳號 -->
          <ul v-if="isSignedIn" class="group" aria-label="帳號">
            <li>
              <RouterLink to="/login" class="row">
                <AppIcon name="user" :size="20" class="row-ico" />
                <span class="row-label">我的帳號</span>
                <span class="row-desc">換頭像、班級、身分</span>
                <AppIcon name="chevron-right" :size="18" class="row-go" />
              </RouterLink>
            </li>
            <li v-if="isOfficer">
              <RouterLink to="/admin" class="row">
                <AppIcon name="admin" :size="20" class="row-ico" />
                <span class="row-label">後台</span>
                <span class="row-desc">編輯網站內容</span>
                <AppIcon name="chevron-right" :size="18" class="row-go" />
              </RouterLink>
            </li>
            <li>
              <button type="button" class="row row--plain" @click="logout">
                <AppIcon name="logout" :size="20" class="row-ico" />
                <span class="row-label">登出</span>
              </button>
            </li>
          </ul>

          <!-- 手機 App 模式：外觀（上方列沒有黑底／白底按鈕） -->
          <div class="theme-row mobile-only">
            <span class="row-label">外觀</span>
            <div class="seg" role="radiogroup" aria-label="外觀">
              <button
                v-for="m in [{ v: 'light', l: '白底' }, { v: 'dark', l: '黑底' }]"
                :key="m.v"
                type="button"
                role="radio"
                :aria-checked="theme === m.v"
                @click="theme !== m.v && toggleTheme($event)"
              >{{ m.l }}</button>
            </div>
          </div>

          <!-- 資訊科 -->
          <p class="group-title">資訊科</p>
          <ul class="group" aria-label="資訊科">
            <li v-for="p in pages" :key="p.to">
              <RouterLink :to="p.to" class="row">
                <AppIcon :name="p.icon" :size="20" class="row-ico" />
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
  background: rgb(0 0 0 / 0.36);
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
  border-radius: var(--radius-ctl);
  background: transparent;
  color: var(--ink-2);
}
.close:hover {
  background: var(--surface-2);
}
.login-btn {
  display: flex;
  justify-content: center;
  margin-top: 16px;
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
  grid-template-columns: 20px minmax(0, 1fr) auto;
  grid-template-areas: 'ico label go' 'ico desc go';
  column-gap: 14px;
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
.row-ico {
  grid-area: ico;
  color: var(--ink-2);
}
.row[aria-current='page'] .row-ico {
  color: var(--ink);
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

.grabber {
  display: none;
}
.theme-row {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}

/* ---------- 手機 App 模式：從下面拉起來的面板 ---------- */
html.is-app .menu {
  inset: auto 0 0 0;
  width: auto;
  max-height: calc(100dvh - env(safe-area-inset-top) - 40px);
  padding: 0 20px calc(env(safe-area-inset-bottom) + 20px);
  border-radius: var(--radius) var(--radius) 0 0;
  box-shadow: 0 -1px 0 var(--line-strong), 0 -20px 50px -30px rgb(0 0 0 / 0.5);
}
html.is-app .menu {
  transition: transform var(--dur-2) var(--ease-out);
}
html.is-app .menu.is-dragging {
  transition: none;
}
html.is-app .grabber {
  position: sticky;
  top: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  height: 24px;
  margin: 0 -20px 4px;
  background: var(--bg);
  touch-action: none;
  cursor: grab;
}
html.is-app .grabber > span {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: var(--line-strong);
}
html.is-app .close {
  display: none;
}
html.is-app .row {
  padding: 13px 0;
}
html.is-app .row:active {
  background: var(--surface-2);
  box-shadow: 0 0 0 0 var(--surface-2), -20px 0 0 var(--surface-2), 20px 0 0 var(--surface-2);
}
html.is-app .menu-enter-from .menu,
html.is-app .menu-leave-to .menu {
  transform: translateY(100%);
}
</style>
