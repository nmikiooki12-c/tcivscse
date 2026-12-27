<script setup>
// 電腦版（1100px 以上）的左側導覽列。2026-12-17 照新版 UI 設計稿改成「玻璃側欄」：
//   - 浮在左邊的三片玻璃：搜尋、頁面、下面的解題系統／通知／帳號；平常只有 icon（64px 寬）
//   - 滑鼠移上去（或用鍵盤 Tab 進來）整條伸長到 224px、文字淡入，蓋在內容上，內容不會跟著跳
//   - 目前這頁是一片淡紫的「鏡片」，換頁時鏡片帶一點回彈滑到新的那格
// 通知和帳號選單從側邊欄旁邊長出來（AppSheet／AccountMenu 的 side）。
// 比 1100px 窄就回到上方導覽列，手機版是底部控制列（BottomNav），都不受影響。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { useNotifications } from '@/stores/notifications'
import { OJ_URL } from '@/constants/platforms'
import { classOfUser } from '@/utils/studentClass'
import LogoMark from '@/components/LogoMark.vue'
import AppIcon from '@/components/AppIcon.vue'
import NavIcon from '@/components/NavIcon.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import AccountMenu from '@/components/AccountMenu.vue'
import NotifPanel from '@/components/NotifPanel.vue'
import { openSearch } from '@/composables/useSearch'
import { xmasOn } from '@/constants/xmas'
import XmasHat from '@/components/xmas/XmasHat.vue'
import { nyOn } from '@/constants/newyear'
import NewYearSun from '@/components/newyear/NewYearSun.vue'
import XmasHolly from '@/components/xmas/XmasHolly.vue'

const route = useRoute()
const { state: authState, isSignedIn, isOfficer, isStaff, teacherName } = useAuth()
const { unreadCount } = useNotifications()
const menuOpen = ref(false)
const notifOpen = ref(false)

const main = computed(() => [
  { to: '/', label: '首頁', icon: 'home' },
  { to: '/calendar', label: '行事曆', icon: 'calendar' },
  { to: '/news', label: '公告', icon: 'news' },
  { to: '/council', label: '科學會', icon: 'council' },
  { to: '/sig', label: '共學社群', icon: 'sig' },
  ...(isOfficer.value ? [{ to: '/admin', label: '後台', icon: 'admin' }] : [])
])
const dept = [
  { to: '/awards', label: '競賽成績', icon: 'trophy' },
  { to: '/fees', label: '科費收支', icon: 'coins' },
  { to: '/more', label: '關於資訊科', icon: 'book' },
  { to: '/message', label: '想對科學會說的話', icon: 'message' }
]
const isActive = (to) => (to === '/' ? route.path === '/' : route.path.startsWith(to))

const sub = computed(() => {
  if (!isSignedIn.value) return '登入看自己的課表'
  if (teacherName.value) return `${teacherName.value}老師`
  const c = isStaff.value ? null : classOfUser(authState.user.email, authState.classCode)
  return c ? c.name : '帳號和設定'
})

// 展開：按左上角的側欄按鈕才展開／收起（記在這台裝置），展開時內容往右推，不蓋在內容上
const open = ref(typeof localStorage !== 'undefined' && localStorage.getItem('cse-side-open') === '1')
function applyOpen() {
  document.documentElement.classList.toggle('side-open', open.value)
}
// 有側邊欄才讓內容往右讓位（base.css 的 has-side）；在 setup 就加，第一個畫面就排對
if (typeof document !== 'undefined') document.documentElement.classList.add('has-side')
function toggleOpen() {
  open.value = !open.value
  try {
    localStorage.setItem('cse-side-open', open.value ? '1' : '0')
  } catch {}
  applyOpen()
}
onMounted(applyOpen)
onBeforeUnmount(() => document.documentElement.classList.remove('side-open', 'has-side'))

// 鏡片：量目前那一格的位置再滑過去（用量的，後台那格有沒有、視窗矮時格子變小都不用另外算）
const navEl = ref(null)
const lens = ref({ y: 0, h: 48, on: false })
function placeLens() {
  const el = navEl.value?.querySelector('[aria-current="page"]')
  lens.value = el ? { y: el.offsetTop, h: el.offsetHeight, on: true } : { ...lens.value, on: false }
}
watch(() => [route.path, isOfficer.value], () => nextTick(placeLens))
// 鏡片上下移動時拉長一點再彈回，像一滴水流過去
const moving = ref(false)
let moveTimer = 0
watch(
  () => lens.value.y,
  (now, before) => {
    if (!lens.value.on || now === before) return
    moving.value = false
    requestAnimationFrame(() => (moving.value = true))
    clearTimeout(moveTimer)
    moveTimer = setTimeout(() => (moving.value = false), 520)
  }
)
onMounted(() => {
  nextTick(placeLens)
  window.addEventListener('resize', placeLens)
})
onBeforeUnmount(() => window.removeEventListener('resize', placeLens))

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
</script>

<template>
  <aside
    class="rail"
    :class="{ 'is-open': open }"
    aria-label="側邊導覽"
  >
    <div class="top">
      <span class="brand-wrap">
        <RouterLink to="/" class="brand" aria-label="台中高工資訊科 首頁"><LogoMark :size="26" /></RouterLink>
        <XmasHat v-if="xmasOn" class="hat" />
        <NewYearSun v-if="nyOn" />
      </span>
      <button
        type="button"
        class="toggle glass"
        :aria-expanded="open"
        :aria-label="open ? '收起側欄' : '展開側欄'"
        :title="open ? '收起側欄' : '展開側欄'"
        @click="toggleOpen"
      >
        <NavIcon name="sidebar" :size="18" />
      </button>
    </div>

    <button type="button" class="search glass" aria-keyshortcuts="/" aria-label="搜尋" @click="openSearch()">
      <AppIcon name="search" :size="18" />
      <span class="lbl search-text">搜尋</span>
      <kbd v-if="!xmasOn" class="lbl">{{ isMac ? '⌘K' : '/' }}</kbd>
      <!-- 聖誕版：快捷鍵的位置換成一片雪花 -->
      <svg v-else class="lbl xmas-key" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" /></svg>
    </button>

    <nav ref="navEl" class="card glass pages" aria-label="主要導覽">
      <span
        class="lens"
        :class="{ 'is-on': lens.on, 'is-moving': moving }"
        aria-hidden="true"
        :style="{ translate: `0 ${lens.y}px`, height: `${lens.h}px` }"
      ></span>
      <RouterLink
        v-for="l in main"
        :key="l.to"
        :to="l.to"
        class="item"
        :aria-label="l.label"
        :aria-current="isActive(l.to) ? 'page' : undefined"
      >
        <NavIcon :name="l.icon" :size="20" /><span class="lbl" aria-hidden="true">{{ l.label }}</span>
      </RouterLink>
      <span class="sep dept" role="separator"></span>
      <RouterLink
        v-for="l in dept"
        :key="l.to"
        :to="l.to"
        class="item dept"
        :aria-label="l.label"
        :aria-current="isActive(l.to) ? 'page' : undefined"
      >
        <AppIcon :name="l.icon" :size="20" /><span class="lbl" aria-hidden="true">{{ l.label }}</span>
      </RouterLink>
    </nav>

    <div class="grow"></div>

    <div class="card glass">
      <a :href="OJ_URL" target="_blank" rel="noopener" class="item" aria-label="解題系統（另開新頁）">
        <NavIcon name="oj" :size="20" /><span class="lbl" aria-hidden="true">解題系統 ↗</span>
      </a>
      <button
        type="button"
        class="item"
        :class="{ 'is-on': notifOpen }"
        :aria-label="unreadCount ? `通知，${unreadCount} 則還沒讀` : '通知'"
        :aria-expanded="notifOpen"
        @click="notifOpen = !notifOpen"
      >
        <span class="ico-wrap">
          <NavIcon name="bell" :size="20" />
          <XmasHolly v-if="xmasOn" class="holly" :size="13" />
          <span v-if="unreadCount" :key="unreadCount" class="count num" aria-hidden="true">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
        </span>
        <span class="lbl" aria-hidden="true">通知</span>
      </button>
      <button
        type="button"
        class="item me"
        :class="{ 'is-on': menuOpen }"
        :aria-expanded="menuOpen"
        :aria-label="isSignedIn ? `${authState.user.displayName}，${sub}` : sub"
        @click="menuOpen = !menuOpen"
      >
        <UserAvatar
          :photo="authState.photo"
          :google-photo="authState.user?.googlePhoto"
          :name="authState.user?.displayName"
          :size="26"
        />
        <span class="lbl me-text" aria-hidden="true">
          <template v-if="isSignedIn">{{ authState.user.displayName }} <small>{{ sub }}</small></template>
          <template v-else>{{ sub }}</template>
        </span>
      </button>
    </div>
  </aside>
  <AccountMenu :open="menuOpen" side @close="menuOpen = false" />
  <NotifPanel :open="notifOpen" side @close="notifOpen = false" />
</template>

<style scoped>
.rail {
  display: none;
}
@media (min-width: 1100px) {
  :root:not(.m-app) .rail {
    --w: 64px;
    /* 每一格的高度跟著視窗高度：全部項目（最多 15 格）一次放得下，中間固定留至少 48px 的空。
     * 扣掉上下邊距 32、片與片之間的間距、卡片內距、分隔線和留白（共約 190px）再平均分，
     * 高螢幕 46px、筆電 40px 上下；格子變矮時間距跟著縮，但不會小到擠在一起 */
    --row: clamp(36px, calc((100dvh - var(--beta-h, 0px) - 222px) / 15), 46px);
    --gap: clamp(8px, calc(var(--row) - 28px), 14px);
    --pad: clamp(6px, calc(var(--row) - 32px), 10px);
    position: fixed;
    top: 16px;
    bottom: 16px;
    left: 16px;
    z-index: 40;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--gap);
    view-transition-name: side-nav;
    /* 浮在畫面上：只有三片玻璃本身接得到滑鼠，片與片之間的空白不擋住後面的內容 */
    pointer-events: none;
  }
  :root:not(.m-app) .rail > * {
    pointer-events: auto;
  }
  /* 中間撐開的空白也讓滑鼠穿過去 */
  :root:not(.m-app) .rail > .grow {
    pointer-events: none;
  }
  :root:not(.m-app) .rail.is-open {
    --w: 232px;
  }
  /* 矮的螢幕（筆電、瀏覽器開了書籤列）：「競賽成績、科費、關於資訊科、留言」這四格先收起來
     （頭像選單裡都找得到），剩下的格子才不會擠成一團或要捲動 */
  @media (max-height: 760px) {
    :root:not(.m-app) .rail {
      --row: clamp(34px, calc((100dvh - var(--beta-h, 0px) - 190px) / 10), 46px);
    }
    :root:not(.m-app) .rail .dept {
      display: none;
    }
  }
  /* 打開面板、搜尋、帳號選單時：變暗的底鋪滿整個畫面，側邊欄浮在上面（以前底色從側邊欄右邊切一刀） */
  :root:not(.m-app):has(:is(.sheet-layer, .sp-layer, .menu-layer)) .rail {
    z-index: 81;
  }
  /* 管理員模式那條在最上面時，側邊欄從那條下面開始 */
  :root.has-beta-bar:not(.m-app) .rail {
    top: calc(var(--beta-h) + 16px);
  }
}

/* 最上面一列：收起時只有標誌，滑鼠移過去（或 Tab 到）標誌換成「展開側欄」按鈕，省下一整格；
 * 展開時標誌和按鈕排成一列 */
.top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--w);
  height: var(--row);
  transition: width 460ms var(--ease-glass);
}
.is-open .top {
  justify-content: space-between;
}
.rail:not(.is-open) .toggle {
  position: absolute;
  inset: 0;
  margin: auto;
  opacity: 0;
  transition: opacity 0.16s ease, transform 0.22s var(--ease-out);
}
.rail:not(.is-open) .top:hover .toggle,
.rail:not(.is-open) .toggle:focus-visible {
  opacity: 1;
}
.rail:not(.is-open) .top:hover .brand,
.rail:not(.is-open) .top:focus-within .brand {
  opacity: 0;
}
.toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: min(44px, var(--row));
  height: min(44px, var(--row));
  padding: 0;
  border-radius: 50%;
  color: var(--ink-2);
  cursor: pointer;
  transition: transform 0.22s var(--ease-out), color 0.16s ease;
}
.is-open .toggle {
  margin-right: 10px;
}
.toggle:active {
  transform: scale(0.94);
}
@media (hover: hover) and (pointer: fine) {
  .toggle:hover {
    color: var(--ink);
  }
}
.toggle:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}
.brand {
  display: grid;
  place-items: center;
  flex: none;
  width: 64px;
  height: var(--row);
  transition: opacity 0.16s ease, transform 0.22s var(--ease-out);
  border-radius: 24px;
  color: var(--logo-ink, var(--ink));
}

/* 三片玻璃一起伸縮：寬度帶一點回彈，文字淡入 */
.search,
.card {
  flex: none;
  width: var(--w);
  overflow: hidden;
  transition: width 460ms var(--ease-glass);
}
.search {
  display: flex;
  align-items: center;
  gap: 10px;
  height: calc(var(--row) + 4px);
  padding: 0 0 0 22px;
  border-radius: 28px;
  color: var(--ink-2);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}
.search-text {
  flex: 1;
  text-align: left;
  color: var(--ink-3);
}
kbd {
  margin-right: 16px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgb(0 0 0 / 0.06);
  color: var(--ink-2);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
}
:root[data-theme='dark'] kbd {
  background: rgb(255 255 255 / 0.1);
}

.card {
  display: flex;
  flex-direction: column;
  padding: var(--pad, 8px);
  border-radius: 32px;
}
/* 頁面那片：視窗太矮時自己捲（鏡片在裡面，跟著一起捲） */
.pages {
  flex: 0 1 auto;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}
.pages::-webkit-scrollbar {
  display: none;
}
.grow {
  flex: 1 1 0;
  min-height: 0;
}

/* 鏡片（2026-12-18 改成圓的）：收起時是一顆圓形玻璃，正好圈住 icon；展開時拉成一條膠囊包住文字。
 * icon 的中心要在 64px 窄條的正中間（和標誌、搜尋同一條中線）：扣掉 1px 邊框是 31px。圓的直徑就是格子高度 */
.lens {
  position: absolute;
  top: 0;
  left: calc(31px - var(--row) / 2);
  width: var(--row);
  border-radius: 999px;
  background: var(--lens);
  box-shadow: var(--lens-edge);
  opacity: 0;
  pointer-events: none;
  transition: translate 460ms var(--ease-glass), height 460ms var(--ease-glass), width 460ms var(--ease-glass),
    left 460ms var(--ease-glass), opacity 0.2s ease;
}
.is-open .lens {
  left: var(--pad, 8px);
  width: calc(var(--w) - 2px - var(--pad, 8px) * 2);
}
.lens.is-moving {
  animation: lens-flow-y 480ms var(--ease-out);
}
@keyframes lens-flow-y {
  35% {
    scale: 0.9 1.24;
  }
  70% {
    scale: 1.03 0.97;
  }
}
.lens.is-on {
  opacity: 1;
}

.item {
  position: relative;
  display: flex;
  align-items: center;
  flex: none;
  gap: 14px;
  height: var(--row);
  padding: 0 14px 0 calc(21px - var(--pad, 8px));
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-2);
  font: inherit;
  font-size: 0.875rem;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  transition: transform 0.22s var(--ease-out), background-color 0.16s ease, color 0.16s ease;
}
.item[aria-current='page'] {
  color: var(--lens-ink);
  font-weight: 700;
}
.item.is-on {
  color: var(--lens-ink);
}
/* 滑過、打開中的通知／帳號：跟鏡片同一個形狀（收起是圓、展開是膠囊），從中間微微長出來 */
.item::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(31px - var(--pad, 8px) - var(--row) / 2);
  z-index: -1;
  width: var(--row);
  border-radius: 999px;
  background: var(--hover-glass);
  box-shadow: var(--hover-glass-edge);
  opacity: 0;
  transform: scale(0.86);
  transition: opacity 0.16s ease, transform 0.36s var(--ease-glass);
}
.is-open .item::before {
  left: 0;
  width: 100%;
}
.item.is-on::before {
  background: var(--lens);
  box-shadow: var(--lens-edge);
  opacity: 1;
  transform: none;
}
.item:active,
.search:active,
.brand:active {
  transform: scale(0.96);
}
@media (hover: hover) and (pointer: fine) {
  .item:not([aria-current='page']):not(.is-on):hover {
    color: var(--ink);
  }
  .item:not([aria-current='page']):not(.is-on):hover::before {
    opacity: 1;
    transform: none;
  }
  .search:hover {
    color: var(--ink);
  }
}
.item:focus-visible,
.search:focus-visible,
.brand:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: -2px;
}
.item :deep(svg),
.search :deep(svg) {
  flex: none;
}
.rail :deep(.app-icon path) {
  animation: none !important;
  stroke-dashoffset: 0 !important;
}
.sep {
  flex: none;
  height: 1px;
  margin: calc(var(--gap) / 2) 12px;
  background: var(--line);
}

/* 文字：收起時淡出（不用 display:none，伸縮時才不會一格一格跳） */
.lbl {
  opacity: 0;
  transition: opacity 0.2s ease;
}
.is-open .lbl {
  opacity: 1;
}

.ico-wrap {
  position: relative;
  display: inline-flex;
}
/* 聖誕版（12/23–12/25）：logo 戴聖誕帽、鈴鐺掛冬青、搜尋快捷鍵換成雪花 */
.brand-wrap {
  position: relative;
  flex: none;
  display: flex;
}
/* 元旦版：logo 後面的太陽／月亮 */
.ny-sun {
  left: 34px;
  top: 8px;
  width: 17px;
  height: 17px;
}
.hat {
  left: 20px;
  top: 2px;
}
.holly {
  right: -6px;
  top: -3px;
}
.xmas-key {
  margin-right: 16px;
  fill: none;
  stroke: var(--ink-3);
  stroke-width: 1.8;
  stroke-linecap: round;
}
/* 未讀數：右上角紫色小圓，數字變了就彈一下 */
.count {
  position: absolute;
  top: -8px;
  right: -10px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--brand-fill);
  color: var(--on-brand);
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
  animation: badge-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes badge-pop {
  from {
    transform: scale(0.4);
  }
}

.me {
  padding-left: calc(18px - var(--pad, 8px));
}
.me-text {
  overflow: hidden;
  text-overflow: ellipsis;
}
.me-text small {
  margin-left: 4px;
  font-size: 0.75rem;
  color: var(--ink-3);
}


@media (prefers-reduced-motion: reduce) {
  .lens.is-moving {
    animation: none;
  }
  .search,
  .card,
  .top,
  .lens,
  .item::before,
  .lbl {
    transition: none;
  }
  .count {
    animation: none;
  }
}
</style>
