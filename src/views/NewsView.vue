<script setup>
import { ref, computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AnnouncementCard from '@/components/AnnouncementCard.vue'
import PageHero from '@/components/PageHero.vue'
import { ANNOUNCEMENT_CATEGORIES } from '@/constants/types'
import { sortAnnouncements } from '@/utils/announcements'
import { useAnnouncements } from '@/stores/content'
import deptNews from '@/data/dept-news.json'

// 訪客的查詢只會拿到公開公告（規則規定），所以這裡不用再過濾
const { announcements, status } = useAnnouncements()
const filter = ref('全部')
// 「資訊科官網」：scripts/fetch-dept-news.mjs 每天從資訊科官網的消息公佈欄抓下來的（競賽成績、升學、營隊…），點了開官網原文
const DEPT = '資訊科官網'
const filters = ['全部', ...ANNOUNCEMENT_CATEGORIES.map((c) => c.value), DEPT]
const dept = deptNews.items ?? []
const deptPreview = dept.slice(0, 5)

const list = computed(() =>
  filter.value === DEPT
    ? []
    : sortAnnouncements(
        filter.value === '全部' ? announcements.value : announcements.value.filter((a) => a.category === filter.value)
      )
)
function showDept() {
  filter.value = DEPT
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
</script>

<template>
  <main class="page">
    <PageHero title="公告">
      <p v-if="status === 'loading'" class="hero-lead">讀取公告中…</p>
      <p v-else-if="filter === DEPT" class="hero-lead">
        資訊科官網的最新 <strong class="num">{{ dept.length }}</strong> 則消息，點了開官網原文
      </p>
      <p v-else class="hero-lead">
        共 <strong class="num">{{ list.length }}</strong> 則{{ filter === '全部' ? '' : `「${filter}」` }}公告，置頂的排在最前面
      </p>
    </PageHero>

    <div class="sheet">
    <div class="pill-seg news-seg" role="group" aria-label="依分類篩選">
      <button v-for="f in filters" :key="f" :aria-pressed="filter === f" @click="filter = f">{{ f }}</button>
    </div>


    <TransitionGroup v-if="filter === DEPT" tag="ul" name="row" class="entries entries--ruled news-list">
      <li v-for="(n, i) in dept" :key="n.id" :style="{ '--i': i }">
        <a :href="n.url" target="_blank" rel="noopener" class="entry" data-cursor="官網 ↗">
          <span class="entry-meta num">{{ n.date.replaceAll('-', '/') }}</span>
          <span class="entry-title">{{ n.title }}</span>
          <span class="entry-aside"><AppIcon name="chevron-right" :size="18" class="entry-go" /></span>
        </a>
      </li>
    </TransitionGroup>
    <TransitionGroup v-else-if="list.length" tag="ul" name="row" class="entries entries--ruled news-list">
      <li v-for="(a, i) in list" :key="a.id" :style="{ '--i': i }"><AnnouncementCard :item="a" /></li>
    </TransitionGroup>
    <p v-else-if="status === 'loading'" class="empty">載入中…</p>
    <p v-else-if="status === 'error'" class="empty">公告讀取失敗，請重新整理再試一次。</p>
    <p v-else class="empty">{{ filter === '全部' ? '目前沒有公告' : '這個分類目前沒有公告' }}</p>

    <!-- 「全部」的最下面：資訊科官網最近的消息 -->
    <section v-if="filter === '全部' && deptPreview.length" v-reveal class="section">
      <div class="section-head">
        <h2 class="section-title">資訊科官網消息</h2>
        <button class="head-link" data-cursor="看全部" @click="showDept">全部 {{ dept.length }} 則 →</button>
      </div>
      <ul class="entries">
        <li v-for="(n, i) in deptPreview" :key="n.id" v-reveal="i * 50">
          <a :href="n.url" target="_blank" rel="noopener" class="entry" data-cursor="官網 ↗">
            <span class="entry-meta num">{{ n.date.replaceAll('-', '/') }}</span>
            <span class="entry-title">{{ n.title }}</span>
            <span class="entry-aside"><AppIcon name="chevron-right" :size="18" class="entry-go" /></span>
          </a>
        </li>
      </ul>
    </section>
    </div>
  </main>
</template>

<style scoped>
/* 分類：跟全站一樣的玻璃分段切換（2026-12-17 新版 UI） */
.news-seg {
  margin: 0 0 12px;
}

.head-link {
  padding: 0;
  border: 0;
  background: none;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
  transition: color var(--dur-1);
}
.head-link:hover {
  color: var(--ink);
}
.hint {
  margin-top: 16px;
}
.news-list {
  margin-top: 0;
}
/* 電腦版（設計稿）：一則一列，左邊 150px 放置頂／類型／日期，滑過去整列淡淡一層 */
@media (min-width: 900px) {
  :root:not(.m-app) .news-list {
    border-top: 0;
  }
  :root:not(.m-app) .news-list :deep(.entry) {
    grid-template-columns: 150px minmax(0, 1fr) 32px;
    column-gap: 24px;
    padding: 20px 16px;
    border-radius: 20px;
  }
  :root:not(.m-app) .news-list :deep(.entry-meta) {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px;
  }
  :root:not(.m-app) .news-list :deep(.entry-title) {
    font-size: 1.1875rem;
  }
}
/* 切換分類時，新出現的公告一列接一列浮上來；位置改變的會滑到新位置 */
.row-enter-active {
  transition: opacity var(--dur-2) var(--ease-out), transform var(--dur-2) var(--ease-out);
  transition-delay: calc(min(var(--i), 8) * 40ms);
}
.row-enter-from {
  opacity: 0;
  transform: translateY(14px);
}
.row-leave-active {
  display: none;
}
.row-move {
  transition: transform var(--dur-2) var(--ease-out);
}
</style>
