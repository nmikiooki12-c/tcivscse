<script setup>
import { DEPT_SITE } from '@/constants/dept'
import { computed } from 'vue'
import LogoMark from '@/components/LogoMark.vue'
import { useSettings, useSiteContent, isDemo } from '@/stores/content'
import { safeUrl } from '@/utils/safeUrl'
import { departmentHistory } from '@/constants/about'
import { currentVersion } from '@/utils/changelog'
import { SOURCE_URL } from '@/constants/source'
import { isMobileApp } from '@/utils/mobileApp'

const { settings } = useSettings()
const { content } = useSiteContent()
// 常用連結在後台「網站內容」改；網址只接受 http/https
const links = computed(() => content.value.links.items.filter((l) => safeUrl(l.url)))

const year = new Date().getFullYear()
const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
const site = [
  { to: '/', label: '首頁' },
  { to: '/calendar', label: '行事曆' },
  { to: '/news', label: '公告' },
  { to: '/council', label: '科學會' },
  { to: '/sig', label: '共學社群' },
  { to: '/awards', label: '競賽成績' },
  { to: '/fees', label: '科費收支' },
  { to: '/message', label: '想對科學會說的話' },
  { to: '/more', label: '關於資訊科' },
  { to: '/changelog', label: '版本日誌' },
  { to: '/terms', label: '使用條款' },
  { to: '/security', label: '資安回報' },
  // 功能回報在資安回報那頁的最下面（壞掉的地方、建議），排在資安回報下面
  { to: '/security#feedback', label: '功能回報' }
]
</script>

<template>
  <!-- 手機 App 版：不放大頁尾（版本日誌、條款、回報、原始碼、IG 在頭像選單的「關於科網」），只留一行定位聲明 -->
  <footer v-if="isMobileApp" class="app-foot">
    <RouterLink to="/terms" class="app-foot-line">資訊科學生會網站・學生自治，非官方網站<span class="num">・{{ currentVersion }}</span></RouterLink>
  </footer>
  <footer v-else class="site-footer dark">
    <div class="inner">
      <div class="top">
        <div class="about">
          <RouterLink to="/" class="foot-logo" aria-label="回首頁"><LogoMark :size="64" /></RouterLink>
          <p class="foot-name">台中高工資訊科科學會</p>
          <!-- 定位聲明：學生自治的網站，不是資訊科或學校的官方網站 -->
          <p class="muted-dark">科網是台中高工資訊科學生會的網站，屬於學生自治，由學生自行製作與維護，不是資訊科或學校的官方網站。<br />內容有錯或有建議，歡迎到 IG 跟我們說。</p>
          <p class="foot-official"><a :href="DEPT_SITE" target="_blank" rel="noopener">正式公告以資訊科官網為準 ↗</a></p>
          <p class="muted-dark foot-contact num">資訊科辦公室　{{ departmentHistory.contact.phone }}<br />{{ departmentHistory.contact.address }}</p>
        </div>

        <nav class="col col--site" aria-label="網站">
          <p class="col-title">網站</p>
          <RouterLink v-for="l in site" :key="l.to" :to="l.to">{{ l.label }}</RouterLink>
        </nav>
        <nav class="col" aria-label="常用連結">
          <p class="col-title">常用連結</p>
          <a v-for="l in links" :key="l.label" :href="safeUrl(l.url)" target="_blank" rel="noopener">{{ l.label }} ↗</a>
          <a v-if="settings.igUrl" :href="settings.igUrl" target="_blank" rel="noopener">科學會 Instagram ↗</a>
        </nav>
      </div>

      <div class="bottom">
        <span>© {{ year }} 台中高工資訊科科學會<template v-if="isDemo">・目前顯示示範資料（尚未設定 Firebase）</template></span>
        <RouterLink to="/changelog" class="foot-ver num">{{ currentVersion }}</RouterLink>
        <a :href="SOURCE_URL" target="_blank" rel="noopener">原始碼 ↗</a>
        <a href="#" @click.prevent="toTop">回到頂端 ↑</a>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.app-foot {
  padding: 20px var(--gutter) calc(20px + var(--nav-space));
  text-align: center;
}
.app-foot-line {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.foot-official {
  margin-top: 8px;
  font-size: 0.875rem;
}
.foot-official a {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.foot-contact {
  margin-top: 10px;
  font-size: 0.8125rem;
}
.inner {
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 64px var(--gutter) calc(32px + var(--nav-space));
}
@media (min-width: 900px) {
  .inner {
    padding: 96px var(--gutter) 40px;
  }
}

.top {
  display: grid;
  gap: 40px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.about {
  grid-column: 1 / -1;
}
@media (min-width: 900px) {
  .top {
    grid-template-columns: 1.4fr 1.4fr 1fr;
  }
  .about {
    grid-column: auto;
  }
}

/* 電腦版有側邊欄時：頁尾是一塊圓角的黑色，和上面的內容左右對齊（以前會從側邊欄右邊硬切一刀） */
@media (min-width: 1100px) {
  :root.has-side:not(.m-app) .site-footer {
    width: min(100% - var(--gutter) * 2, var(--content-max));
    margin: 0 auto 16px;
    border-radius: 32px;
    overflow: hidden;
  }
  :root.has-side:not(.m-app) .inner {
    padding: 56px 44px 32px;
  }
}
@media (min-width: 900px) {
  .col.col--site {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 24px;
    align-content: start;
  }
  .col--site .col-title {
    grid-column: 1 / -1;
  }
}

/* logo：去背的白色圖形，名字用小字放在下面 */
.foot-logo {
  display: inline-block;
  color: #fff;
  transition: transform var(--dur-2) var(--ease-spring);
}
@media (hover: hover) {
  .foot-logo:hover {
    transform: rotate(-10deg) scale(1.08);
  }
}
.foot-name {
  margin-top: 14px;
  font-variant-numeric: tabular-nums;
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: rgb(255 255 255 / 0.6);
}
.muted-dark {
  margin-top: 14px;
  max-width: 22em;
  font-size: 0.9375rem;
  color: rgb(255 255 255 / 0.55);
}

.col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  font-size: 0.9375rem;
}
.col-title {
  margin-bottom: 4px;
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: rgb(255 255 255 / 0.45);
}
.col a {
  color: rgb(255 255 255 / 0.8);
  transition: color var(--dur-1), transform var(--dur-2) var(--ease-out);
}
.col a:hover {
  color: #fff;
  transform: translateX(4px);
}

.bottom {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  margin-top: 64px;
  padding-top: 24px;
  border-top: 1px solid var(--night-line);
  font-size: 0.8125rem;
  color: rgb(255 255 255 / 0.45);
}
.bottom a:hover {
  color: #fff;
}
.foot-ver {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
</style>
