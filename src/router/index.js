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

router.afterEach((to) => {
  document.title = to.meta.title && to.name !== 'home' ? `${to.meta.title}｜台中高工資訊科` : '台中高工資訊科'
})

export default router
