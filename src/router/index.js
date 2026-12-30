import { flying } from '@/eggs/portal'
import { canForce } from '@/utils/mobileApp'
import { nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { hasRole, authReady } from '@/stores/auth'
import HomeView from '@/views/HomeView.vue'
import { reducedMotion } from '@/utils/motion'
import { SITE, HOME_TITLE, fullTitle, pageInfo } from '@/constants/seo'

const routes = [
  { path: '/', name: 'home', component: HomeView, meta: { title: '首頁' } },
  { path: '/calendar', name: 'calendar', component: () => import('@/views/CalendarView.vue'), meta: { title: '行事曆' } },
  { path: '/news', name: 'news', component: () => import('@/views/NewsView.vue'), meta: { title: '公告' } },
  { path: '/news/:id', name: 'news-detail', component: () => import('@/views/NewsDetailView.vue'), props: true, meta: { title: '公告' } },
  { path: '/council', name: 'council', component: () => import('@/views/CouncilView.vue'), meta: { title: '科學會' } },
  {
    path: '/council/activities/:id',
    name: 'activity',
    component: () => import('@/views/ActivityView.vue'),
    props: true,
    meta: { title: '活動紀錄' }
  },
  {
    path: '/council/:id',
    name: 'officer',
    component: () => import('@/views/OfficerView.vue'),
    props: true,
    meta: { title: '科學會' }
  },
  { path: '/message', name: 'message', component: () => import('@/views/MessageView.vue'), meta: { title: '想對科學會說的話' } },
  { path: '/sig', name: 'sig', component: () => import('@/views/SigView.vue'), meta: { title: '共學社群' } },
  { path: '/awards', name: 'awards', component: () => import('@/views/AwardsView.vue'), meta: { title: '競賽成績' } },
  { path: '/fees', name: 'fees', component: () => import('@/views/FeesView.vue'), meta: { title: '科費收支' } },
  { path: '/more', name: 'more', component: () => import('@/views/MoreView.vue'), meta: { title: '關於資訊科' } },
  // 科幹登入：網站上沒有入口（一般同學不用登入），打開 /admin 沒權限時會被帶來這裡
  { path: '/security', name: 'security', component: () => import('@/views/SecurityView.vue'), meta: { title: '資安回報' } },
  { path: '/changelog', name: 'changelog', component: () => import('@/views/ChangelogView.vue'), meta: { title: '版本日誌' } },
  { path: '/terms', name: 'terms', component: () => import('@/views/TermsView.vue'), meta: { title: '使用條款' } },
  { path: '/recap', name: 'recap', component: () => import('@/views/RecapView.vue'), meta: { title: '學期回顧' } },
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { title: '登入' } },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('@/views/AdminView.vue'),
    // 路由守衛只是第一層；第二階段 firestore.rules 才是真正的限制
    meta: { title: '後台', minRole: 'officer' }
  },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue'), meta: { title: '找不到頁面' } }
]

// 回首頁時停在上次離開首頁的位置。加到主畫面的 App 沒有「上一頁」，大家是按「首頁」回來的，
// 瀏覽器不會替這種換頁記位置，所以離開首頁時自己記下來（只記在這次開著的期間，重新打開就從最上面開始）
let homeScrollY = 0

// 首頁的內容（公告等）是慢慢載入的，頁面還不夠長就捲不下去：等它夠長再捲，最多等 1.5 秒
function scrollWhenReady(top) {
  if (!top) return { top: 0 }
  return new Promise((resolve) => {
    const start = performance.now()
    const tick = () => {
      // 舊頁面還在換頁動畫裡就先不捲，等畫面上只剩首頁
      const ready = document.querySelector('main.home') && document.querySelectorAll('main.page').length === 1
      const max = document.documentElement.scrollHeight - window.innerHeight
      if ((ready && max >= top) || performance.now() - start > 1500) resolve({ top })
      else requestAnimationFrame(tick)
    }
    tick()
  })
}

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (to.name === 'home' && from.name !== 'home' && from.matched.length && !to.hash) {
      return scrollWhenReady(saved?.top ?? homeScrollY)
    }
    if (saved) return saved
    // 同一頁只換分頁（?tab=，例如科學會、後台），不要跳回最上面
    if (to.path === from.path && !to.hash) return false
    // 科幹個人頁換人（上一位、下一位、點名單）：畫面停在原本的位置，不要跳回最上面
    if (to.name === 'officer' && from.name === 'officer') return false
    // 例如首頁的「作息時間 →」連到 /more#bell：捲到那一段，留出上方導覽列的高度
    if (to.hash) return new Promise((r) => setTimeout(() => r({ el: to.hash, top: 96 }), 120))
    return { top: 0 }
  }
})

router.beforeEach((to, from) => {
  if (from.name === 'home' && to.name !== 'home') homeScrollY = window.scrollY
})

router.beforeEach(async (to) => {
  if (!to.meta.minRole) return
  // 預覽網址 /admin?demo=1：只看得到在線名單的樣子（假資料），正式網站不會放行
  if (to.query.demo === '1' && canForce()) return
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
  !reducedMotion()
let finishTransition = null

// 記住最後一次點擊的位置，新頁面從那裡圓形擴散開來（沒有點擊，例如按上一頁，就從畫面中間）
let lastPointer = null
if (supportsViewTransition) {
  window.addEventListener('pointerdown', (e) => (lastPointer = { x: e.clientX, y: e.clientY, t: Date.now(), link: e.target.closest?.('a[href]') }), {
    capture: true,
    passive: true
  })
}

// 照片放大：點科幹的大頭貼進個人頁，那張照片直接長大、移到舞台上；返回時縮回名單裡原本的位置。
// 名單的照片加 data-morph，個人頁的照片加 data-morph-to；兩邊都在畫面上才做，不然就照平常的圓形擴散。
// 公告也一樣（2026-12-30）：列表的標題長成內頁的大標題，返回時縮回那一列。
const MORPH = { officer: ['council', 'home'], 'news-detail': ['news', 'home'] }
let morph = null // { find: 新頁面裡對應的照片 }
const inView = (el) => {
  const r = el?.getBoundingClientRect()
  return !!r && r.width > 0 && r.bottom > 0 && r.top < innerHeight
}
const isText = (el) => !!el && el.tagName !== 'IMG'
// 文字：滑鼠停在那一列時字是反白的，拍下來會看不見，先換回一般的字色
const setMorph = (el) => {
  if (!el) return
  el.style.viewTransitionName = 'morph'
  if (isText(el)) Object.assign(el.style, { color: 'var(--ink)', transition: 'none', backgroundSize: '0 0' })
}
const clearMorph = (el) => Object.assign(el.style, { viewTransitionName: '', ...(isText(el) && { color: '', transition: '', backgroundSize: '' }) })
const listPhoto = (path) => [...document.querySelectorAll(`a[href="${path}"] [data-morph]`)].find(inView)
function prepareMorph(to, from) {
  morph = null
  if (MORPH[to.name]) {
    const link = lastPointer && Date.now() - lastPointer.t < 1500 ? lastPointer.link : null
    const src = link?.getAttribute('href') === to.path ? link.querySelector('[data-morph]') : null
    if (inView(src)) {
      setMorph(src)
      morph = { src, find: () => document.querySelector('[data-morph-to]') }
    }
  } else if (MORPH[from.name]?.includes(to.name)) {
    const src = document.querySelector('[data-morph-to]')
    if (inView(src)) {
      setMorph(src)
      morph = { src, find: () => listPhoto(from.path) }
    }
  }
  document.documentElement.classList.toggle('is-morph', !!morph)
  document.documentElement.classList.toggle('is-morph-text', isText(morph?.src))
}

router.beforeResolve((to, from) => {
  // 從蛋盒跳進別頁的遊戲：替身還在飛，拍成靜態畫面會停住
  // 第一次載入、只換 query（例如後台切分頁）都不做換頁動畫
  if (!supportsViewTransition || !from.matched.length || to.path === from.path || flying.value) return
  // 科幹換人：頁面自己有照片滑進來的動畫，不用整頁圓形擴散
  if (to.name === 'officer' && from.name === 'officer') return
  prepareMorph(to, from)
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
    transition.finished.finally(() => {
      root.classList.remove('is-view-transition', 'is-morph', 'is-morph-text')
      document.querySelectorAll('[data-morph], [data-morph-to]').forEach(clearMorph)
    })
  })
})

router.afterEach(async (to) => {
  // 單篇公告、活動先用這裡的通用標題，內容讀到後頁面自己換成那篇的標題（src/utils/pageTitle.js）
  const title = pageInfo(to.path)?.search ?? to.meta.title
  document.title = title && to.name !== 'home' ? fullTitle(title) : HOME_TITLE
  updateSeo(to)
  if (finishTransition) {
    const done = finishTransition
    finishTransition = null
    await nextTick() // 新頁面畫好了
    if (morph) {
      if (morph.src) clearMorph(morph.src)
      await new Promise((r) => setTimeout(r, 20)) // 等捲動位置回到原本的地方，才找得到那張照片
      const el = morph.find()
      if (el) {
        setMorph(el)
        // 大張照片還沒下載好就等一下下（最多 0.3 秒）
        if (el.tagName === 'IMG' && !el.complete) await Promise.race([el.decode().catch(() => {}), new Promise((r) => setTimeout(r, 300))])
      }
      morph = null
    }
    done()
  }
})

// 搜尋引擎（src/constants/seo.js）：換頁時更新描述、canonical；要登入的頁面和找不到的頁面加 noindex。
// 單篇公告、活動的描述由頁面自己（或部署時做的分享頁）處理，這裡只換 canonical
function setHeadTag(selector, create, attr, value) {
  let el = document.head.querySelector(selector)
  if (value == null) return el?.remove()
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  el.setAttribute(attr, value)
}
function updateSeo(to) {
  const info = pageInfo(to.path)
  const hidden = (info && !info.index) || to.meta.minRole || to.name === 'not-found'
  if (info?.desc) setHeadTag('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' }), 'content', info.desc)
  const canon = to.name === 'not-found' ? null : SITE + (to.path === '/' ? '/' : to.path.replace(/\/+$/, ''))
  setHeadTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', canon)
  // 預覽網址本來就 noindex（index.html），不要拿掉
  if (/^tcivs-cse--/.test(location.hostname)) return
  setHeadTag('meta[name="robots"]', () => Object.assign(document.createElement('meta'), { name: 'robots' }), 'content', hidden ? 'noindex' : null)
}

export default router
