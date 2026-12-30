<script setup>
import { computed, ref, toRef, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { categoryTone } from '@/constants/types'
import { formatFullDate } from '@/utils/date'
import { useAuth } from '@/stores/auth'
import { useAnnouncement, useAnnouncements } from '@/stores/content'
import { useNotifications } from '@/stores/notifications'
import { loadImages } from '@/utils/imageDocs'
import { usePageTitle } from '@/utils/pageTitle'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { isSchoolMember } = useAuth()

const { announcements } = useAnnouncements()
const { item: live, status } = useAnnouncement(toRef(props, 'id'), onBeforeUnmount)
// 列表已經有這則的內容，先直接顯示，不用等「載入中」；讀到最新的再換上去
const item = computed(() => live.value ?? (status.value === 'loading' ? announcements.value.find((a) => a.id === props.id) : null) ?? null)
const ready = computed(() => !!item.value)
// 訪客讀不到的公告（校內公告，或根本不存在）都會被規則拒絕，兩種情況分不出來
const locked = computed(() => status.value === 'locked')
usePageTitle(() => props.id, () => ready.value && item.value.title)

// 內文裡的網址變成可以點的連結（只認 http/https；用文字節點組出來，不用 v-html）
const URL_RE = /(https?:\/\/[^\s<>「」（）()，。、]+)/g
const linkParts = (text) => text.split(URL_RE).map((t, i) => ({ text: t, link: i % 2 === 1 }))

// 內文圖片：[圖1]、[圖2] 記號換成那張圖；沒放記號的圖排在最後面
const IMG_RE = /\[圖(\d+)\]/
const imageData = ref([])
watch(
  () => item.value && `${item.value.id}:${(item.value.images ?? []).join(',')}`,
  async () => {
    const it = item.value
    imageData.value = []
    if (!it?.images?.length) return
    const list = await loadImages('announcements', it.id, 'images', it.images, { keep: it.audience === 'public' })
    if (item.value?.id === it.id) imageData.value = list
  },
  { immediate: true }
)
const blocks = computed(() => {
  const body = item.value?.body ?? ''
  const count = item.value?.images?.length ?? 0
  const used = new Set()
  const out = []
  body.split(/(\[圖\d+\])/).forEach((chunk) => {
    const m = chunk.match(IMG_RE)
    const n = m ? Number(m[1]) : 0
    if (m && n >= 1 && n <= count) {
      used.add(n)
      out.push({ image: n })
    } else if (chunk.trim()) {
      // 圖片前後的換行交給圖片自己的上下間距，不要多空一行
      out.push({ parts: linkParts(chunk.replace(/^\n+|\n+$/g, '')) })
    }
  })
  for (let n = 1; n <= count; n++) if (!used.has(n)) out.push({ image: n })
  return out
})

// 打開就算看過：列表的小點和鈴鐺一起變已讀
const { markRead, readReady } = useNotifications()
watch(
  () => readReady.value && live.value,
  (a) => a?.createdAt && Promise.resolve(markRead({ id: `a:${a.id}`, at: a.createdAt })).catch((err) => console.error(err)),
  { immediate: true }
)

// 前後一則（照日期，不管置頂）：看完可以直接接著看，不用回列表
const byDate = computed(() => announcements.value.filter((a) => a.createdAt).sort((a, b) => b.createdAt - a.createdAt))
const at = computed(() => byDate.value.findIndex((a) => a.id === props.id))
const around = computed(() =>
  at.value < 0
    ? []
    : [
        { label: '下一則公告', item: byDate.value[at.value - 1], side: 'newer' },
        { label: '上一則公告', item: byDate.value[at.value + 1], side: 'older' }
      ].filter((x) => x.item)
)

// 分享：手機用系統的分享選單，電腦（或不支援的瀏覽器）複製連結。校內公告也可以傳，對方要登入才看得到內容
const copied = ref(false)
let copiedTimer = 0
async function share() {
  const url = `${location.origin}/news/${props.id}`
  if (navigator.share) {
    try {
      await navigator.share({ title: `${item.value.title}｜台中高工資訊科科學會`, url })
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
  else router.push('/news')
}
</script>

<template>
  <main class="page">
    <PageHero :title="ready ? item.title : '公告'" :morph="ready">
      <template #top>
        <button class="hero-btn back" @click="back"><AppIcon name="chevron-left" :size="18" />公告</button>
      </template>
      <p v-if="ready" class="hero-lead num">發布於 {{ formatFullDate(item.createdAt) }}</p>
    </PageHero>

    <div class="sheet">
    <p v-if="status === 'loading' && !ready" class="empty">載入中…</p>

    <article v-else-if="ready" v-reveal class="article">
      <p class="meta">
        <span v-if="item.pinned" class="pinned"><AppIcon name="pin" :size="14" />置頂</span>
        <span class="tag" :class="categoryTone(item.category) && `tag--${categoryTone(item.category)}`">{{ item.category }}</span>
        <span v-if="item.audience === 'school'" class="pinned"><AppIcon name="lock" :size="13" />校內</span>
        <button type="button" class="btn btn--ghost btn--sm share" @click="share"><AppIcon name="link" :size="15" />{{ copied ? '已複製連結' : '分享' }}</button>
      </p>
      <div class="body">
        <template v-for="(b, bi) in blocks" :key="bi">
          <figure v-if="b.image" class="body-figure">
            <img v-if="imageData[b.image - 1]" :src="imageData[b.image - 1]" :alt="`${item.title} 圖 ${b.image}`" loading="lazy" />
            <span v-else class="body-figure-loading" aria-hidden="true"></span>
          </figure>
          <p v-else class="body-text"><template v-for="(p, i) in b.parts" :key="i"><a v-if="p.link" :href="p.text" target="_blank" rel="noopener" class="body-link">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></p>
        </template>
      </div>
    </article>

    <div v-else-if="locked" class="empty">
      <AppIcon name="lock" :size="32" />
      <p v-if="isSchoolMember">你沒有權限看這則公告。</p>
      <p v-else>這則公告只給校內同學看（也可能已經被刪除），請用學校帳號登入後再看一次。</p>
      <RouterLink v-if="!isSchoolMember" to="/login" class="btn btn--ghost login-link">前往登入</RouterLink>
    </div>

    <div v-else-if="status === 'error'" class="empty">
      <p>公告讀取失敗，請重新整理再試一次。</p>
    </div>

    <div v-else class="empty">
      <p>找不到這則公告，可能已經被刪除。</p>
    </div>

    <nav v-if="ready && around.length" class="around" aria-label="前後的公告">
      <RouterLink v-for="a in around" :key="a.side" :to="`/news/${a.item.id}`" class="near" :class="a.side">
        <span class="near-label"><AppIcon :name="a.side === 'newer' ? 'chevron-left' : 'chevron-right'" :size="15" /><span>{{ a.label }}</span></span>
        <span class="near-title">{{ a.item.title }}</span>
      </RouterLink>
    </nav>
    </div>
  </main>
</template>

<style scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 12px 0 6px;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.75rem;
}
.pinned {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 700;
  color: var(--ink-2);
}
.article {
  max-width: 760px;
}
.share {
  margin-left: auto;
}
/* 前後一則：左邊新的、右邊舊的，中間一條細線 */
.around {
  display: grid;
  grid-template-columns: 1fr 1fr;
  max-width: 760px;
  margin-top: 40px;
  border-top: 1px solid var(--line-strong);
}
.near {
  display: grid;
  align-content: start;
  gap: 6px;
  padding: 18px 20px 18px 0;
  border-radius: 14px;
  transition: opacity 160ms ease;
}
.near:active {
  opacity: 0.6;
}
.near.older {
  grid-column: 2;
  padding: 18px 0 18px 20px;
  text-align: right;
}
.near-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.near.older .near-label {
  flex-direction: row-reverse;
}
.near-title {
  display: -webkit-box;
  overflow: hidden;
  font-weight: 700;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
@media (hover: hover) and (pointer: fine) {
  .near:hover .near-title {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
}
.body-link {
  text-decoration: underline;
  text-underline-offset: 3px;
  word-break: break-all;
}
.body {
  margin-top: 14px;
  line-height: 1.85;
  font-size: 1.0625rem;
}
.body-text {
  white-space: pre-line;
}
.body-figure {
  margin: 22px 0;
}
.body-figure img {
  display: block;
  width: 100%;
  height: auto;
}
.body-figure-loading {
  display: block;
  aspect-ratio: 4 / 3;
  background: var(--surface-2);
}
.empty {
  display: grid;
  justify-items: start;
  gap: 10px;
}
.login-link {
  margin-top: 4px;
}
</style>
