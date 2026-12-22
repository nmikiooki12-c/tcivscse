<script setup>
// 活動紀錄單篇（/council/activities/:id）：一場活動一頁，可以分享連結。
// 資料跟科學會頁「活動紀錄」同一份（後台的活動紀錄＋行事曆裡已結束的科學會活動）。
// 照片排成格子，點一張從那張開始開相簿；照片一張一張讀，不一次下載整本。
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { useActivities } from '@/stores/content'
import { formatFullDate, formatRange } from '@/utils/date'
import { loadImage } from '@/utils/imageDocs'
import { usePageTitle } from '@/utils/pageTitle'

const PhotoGallery = defineAsyncComponent(() => import('@/components/PhotoGallery.vue'))

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { history, loading } = useActivities()

const item = computed(() => history.value.find((a) => a.id === props.id) ?? null)
const photos = computed(() => item.value?.photos ?? [])
usePageTitle(() => props.id, () => item.value?.title)
const when = computed(() => {
  const a = item.value
  if (!a) return ''
  return a.end && +a.end !== +a.start ? formatRange(a.start, a.end) : formatFullDate(a.start)
})

// 照片縮圖：一張一張讀，讀到就顯示
const thumbs = ref({})
watch(
  () => item.value && `${item.value.id}:${photos.value.join(',')}`,
  () => {
    thumbs.value = {}
    const a = item.value
    if (!a) return
    for (const pid of photos.value) {
      loadImage('activities', a.id, 'photos', pid).then((data) => {
        if (item.value?.id === a.id) thumbs.value = { ...thumbs.value, [pid]: data }
      })
    }
  },
  { immediate: true }
)

const gallery = ref({ open: false, start: 0 })
function openAt(i) {
  gallery.value = { open: true, start: i }
}

// 分享：手機用系統的分享選單，電腦（或不支援的瀏覽器）複製連結
const copied = ref(false)
let copiedTimer = 0
async function share() {
  const url = `${location.origin}/council/activities/${props.id}`
  const title = item.value?.title ? `${item.value.title}｜資訊科科學會` : '資訊科科學會活動紀錄'
  if (navigator.share) {
    try {
      await navigator.share({ title, url })
      return
    } catch (err) {
      if (err?.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => (copied.value = false), 2400)
  } catch {
    window.prompt('複製這個連結', url)
  }
}

function back() {
  if (window.history.state?.back) router.back()
  else router.push('/council?tab=activities')
}
</script>

<template>
  <main class="page">
    <PageHero :title="item ? item.title : '活動紀錄'">
      <template #top>
        <button class="hero-btn back" data-cursor="返回" @click="back"><AppIcon name="chevron-left" :size="18" />活動紀錄</button>
      </template>
      <p v-if="item" class="hero-lead num">{{ when }}</p>
    </PageHero>

    <div class="sheet">
      <p v-if="!item && loading" class="empty">載入中…</p>

      <article v-else-if="item" v-reveal class="activity">
        <div class="activity-bar">
          <span class="entry-type"><span class="dot dot--activity"></span>活動</span>
          <span v-if="photos.length" class="head-note num">{{ photos.length }} 張照片</span>
          <button type="button" class="btn btn--ghost share" @click="share">
            <AppIcon name="link" :size="16" />{{ copied ? '已複製連結' : '分享' }}
          </button>
        </div>

        <p v-if="item.note" class="note">{{ item.note }}</p>
        <a v-if="item.igUrl" :href="item.igUrl" target="_blank" rel="noopener" class="ig-link">
          在 IG 看這篇貼文<AppIcon name="external" :size="14" />
        </a>

        <ul v-if="photos.length" class="grid" aria-label="活動照片">
          <li v-for="(pid, i) in photos" :key="pid">
            <button type="button" class="cell" :aria-label="`看第 ${i + 1} 張照片`" data-cursor="看照片" @click="openAt(i)">
              <img v-if="thumbs[pid]" :src="thumbs[pid]" alt="" loading="lazy" />
              <span v-else class="cell-loading" aria-hidden="true"></span>
            </button>
          </li>
        </ul>
        <img v-else-if="item.photo" :src="item.photo" :alt="item.title" class="single" />
        <p v-else class="empty">這場活動還沒有照片。</p>
      </article>

      <div v-else class="empty">
        <p>找不到這場活動，可能已經被刪除。</p>
        <RouterLink to="/council?tab=activities" class="btn btn--ghost">看全部活動紀錄</RouterLink>
      </div>
    </div>

    <PhotoGallery
      v-if="item && photos.length"
      :open="gallery.open"
      :activity-id="item.id"
      :ids="photos"
      :title="item.title"
      :start="gallery.start"
      @close="gallery.open = false"
    />
  </main>
</template>

<style scoped>
.head-note {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 12px 0 6px;
}
.activity {
  max-width: 960px;
}
.activity-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.share {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.note {
  margin-top: 16px;
  max-width: 760px;
  line-height: 1.85;
  font-size: 1.0625rem;
  white-space: pre-line;
}
.ig-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  font-weight: 600;
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.grid {
  list-style: none;
  margin: 22px 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 6px;
}
.cell {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: var(--surface);
  cursor: pointer;
  overflow: hidden;
  aspect-ratio: 4 / 3;
}
.cell img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform var(--dur-3) var(--ease-out);
}
.cell-loading {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--surface-2);
}
@media (hover: hover) {
  .cell:hover img {
    transform: scale(1.03);
  }
}
@media (max-width: 600px) {
  .grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 4px;
  }
}
.single {
  display: block;
  width: 100%;
  max-width: 760px;
  margin-top: 22px;
}
.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
}
.m-app .cell {
  border-radius: 10px;
}
</style>
