import { nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { hasRole, authReady } from '@/stores/auth'
import HomeView from '@/views/HomeView.vue'

const routes = [
  { path: '/', name: 'home', component: HomeView, meta: { title: '首頁' } },
  { path: '/calendar', name: 'calendar', component: () => import('@/views/CalendarView.vue'), meta: { title: '行事曆' } },
  { path: '/news', name: 'news', component: () => import('@/views/NewsView.vue'), meta: { title: '公告' } },
  { path: '/news/:id', name: 'news-detail', component: () => import('@/views/NewsDetailView.vue'), props: true, meta: { title: '公告' } },
  { path: '/council', name: 'council', component: () => import('@/views/CouncilView.vue'), meta: { title: '科學會' } },
  {
    path: '/council/:id',
    name: 'officer',
    component: () => import('@/views/OfficerView.vue'),
    props: true,
    meta: { title: '科學會' }
  },
  { path: '/sig', name: 'sig', component: () => import('@/views/SigView.vue'), meta: { title: '共學社群' } },
  { path: '/awards', name: 'awards', component: () => import('@/views/AwardsView.vue'), meta: { title: '競賽成績' } },
  { path: '/more', name: 'more', component: () => import('@/views/MoreView.vue'), meta: { title: '更多' } },
  // 科幹登入：網站上沒有入口（一般同學不用登入），打開 /admin 沒權限時會被帶來這裡
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { title: '科幹登入' } },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('@/views/AdminView.vue'),
    // 路由守衛只是第一層；第二階段 firestore.rules 才是真正的限制
    meta: { title: '後台', minRole: 'officer' }
  },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue'), meta: { title: '找不到頁面' } }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    // 同一頁只換分頁（?tab=，例如科學會、後台），不要跳回最上面
    if (to.path === from.path && !to.hash) return false
    // 例如首頁的「作息時間 →」連到 /more#bell：捲到那一段，留出上方導覽列的高度
    if (to.hash) return new Promise((r) => setTimeout(() => r({ el: to.hash, top: 96 }), 120))
    return { top: 0 }
  }
})

router.beforeEach(async (to) => {
  if (!to.meta.minRole) return
  await authReady() // 等 Firebase 確認登入狀態，避免重新整理時被誤擋
  if (!hasRole(to.meta.minRole)) {
    return { name: 'login', query: { next: to.fullPath } }
  }
})

// 換頁動畫：瀏覽器支援 View Transitions 就用它（動畫寫在 base.css 的 ::view-transition-*）。
// 做法：先讓瀏覽器拍下舊畫面，等 Vue 把新頁面畫好之後才告訴瀏覽器「可以開始動了」。
export const supportsViewTransition =
  typeof document !== 'undefined' &&
  'startViewTransition' in document &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches
let finishTransition = null

// 記住最後一次點擊的位置，新頁面從那裡圓形擴散開來（沒有點擊，例如按上一頁，就從畫面中間）
let lastPointer = null
if (supportsViewTransition) {
  window.addEventListener('pointerdown', (e) => (lastPointer = { x: e.clientX, y: e.clientY, t: Date.now() }), {
    capture: true,
    passive: true
  })
}

router.beforeResolve((to, from) => {
  // 第一次載入、只換 query（例如後台切分頁）都不做換頁動畫
  if (!supportsViewTransition || !from.matched.length || to.path === from.path) return
  const root = document.documentElement
  const fresh = lastPointer && Date.now() - lastPointer.t < 1500
  root.style.setProperty('--vt-x', fresh ? `${lastPointer.x}px` : '50%')
  root.style.setProperty('--vt-y', fresh ? `${lastPointer.y}px` : '50%')
  return new Promise((resolve) => {
    const transition = document.startViewTransition(
      () =>
        new Promise((done) => {
          finishTransition = done
          resolve()
        })
    )
    // 連續快速換頁時，前一個動畫會被跳過，ready 會丟 AbortError：這是正常的，不用報錯
    transition.ready.catch(() => {})
    root.classList.add('is-view-transition')
    transition.finished.finally(() => root.classList.remove('is-view-transition'))
  })
})

router.afterEach(async (to) => {
  document.title = to.meta.title && to.name !== 'home' ? `${to.meta.title}｜台中高工資訊科` : '台中高工資訊科'
  if (finishTransition) {
    const done = finishTransition
    finishTransition = null
    await nextTick() // 新頁面畫好了
    done()
  }
})

export default router
