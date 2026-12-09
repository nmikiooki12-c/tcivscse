<script setup>
import { links } from '@/constants/links'
import { useSettings, isDemo } from '@/stores/content'

const { settings } = useSettings()

const year = new Date().getFullYear()
const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
const site = [
  { to: '/', label: '首頁' },
  { to: '/calendar', label: '行事曆' },
  { to: '/news', label: '公告' },
  { to: '/council', label: '科學會' },
  { to: '/more', label: '更多' }
]
</script>

<template>
  <footer v-spotlight class="site-footer dark">
    <div class="inner">
      <div class="top">
        <div class="about">
          <p class="big">
            台中高工<br />資訊科<span class="cursor" aria-hidden="true">_</span>
          </p>
          <p class="muted-dark">科學會維護的科網。統測倒數、行事曆、公告都在這裡。</p>
        </div>

        <nav class="col" aria-label="網站">
          <p class="col-title">網站</p>
          <RouterLink v-for="l in site" :key="l.to" :to="l.to">{{ l.label }}</RouterLink>
        </nav>
        <nav class="col" aria-label="課表">
          <p class="col-title">課表</p>
          <a v-for="l in links.timetable" :key="l.label" :href="l.url" target="_blank" rel="noopener">{{ l.label }} ↗</a>
        </nav>
        <nav class="col" aria-label="常用連結">
          <p class="col-title">常用連結</p>
          <a v-for="l in links.common" :key="l.label" :href="l.url" target="_blank" rel="noopener">{{ l.label }} ↗</a>
          <a v-if="settings.igUrl" :href="settings.igUrl" target="_blank" rel="noopener">科學會 Instagram ↗</a>
        </nav>
      </div>

      <div class="bottom">
        <span>© {{ year }} 台中高工資訊科科學會<template v-if="isDemo">・目前顯示示範資料（尚未設定 Firebase）</template></span>
        <a href="#" @click.prevent="toTop">回到頂端 ↑</a>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.inner {
  max-width: calc(var(--content-max) + var(--gutter) * 2);
  margin: 0 auto;
  padding: 64px var(--gutter) calc(32px + var(--nav-h) + env(safe-area-inset-bottom));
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
    grid-template-columns: 2fr 1fr 1fr 1fr;
  }
  .about {
    grid-column: auto;
  }
}

.big {
  font-size: clamp(2rem, 4vw, 3.25rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
}
.cursor {
  color: var(--brand-light);
  animation: blink 1.1s steps(1) infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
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
  transition: color 0.2s, transform 0.3s var(--ease-out);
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
</style>
