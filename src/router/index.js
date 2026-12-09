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
  { path: '/more', name: 'more', component: () => import('@/views/MoreView.vue'), meta: { title: '更多' } },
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
    return saved ?? { top: 0 }
  }
})

router.beforeEach(async (to) => {
  if (!to.meta.minRole) return
  await authReady() // 等 Firebase 確認登入狀態，避免重新整理時被誤擋
  if (!hasRole(to.meta.minRole)) {
    return { name: 'more', query: { denied: '1' } }
  }
})

// 換頁動畫：瀏覽器支援 View Transitions 就用它（動畫寫在 base.css 的 ::view-transition-*）。
// 做法：先讓瀏覽器拍下舊畫面，等 Vue 把新頁面畫好之後才告訴瀏覽器「可以開始動了」。
export const supportsViewTransition =
  typeof document !== 'undefined' &&
  'startViewTransition' in document &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches
let finishTransition = null

router.beforeResolve((to, from) => {
  // 第一次載入、只換 query（例如後台切分頁）都不做換頁動畫
  if (!supportsViewTransition || !from.matched.length || to.path === from.path) return
  return new Promise((resolve) => {
    const transition = document.startViewTransition(
      () =>
        new Promise((done) => {
          finishTransition = done
          resolve()
        })
    )
    // 換頁期間標題由瀏覽器接續移動，頁面自己的標題進場動畫先關掉，避免兩個動畫疊在一起
    const root = document.documentElement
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
