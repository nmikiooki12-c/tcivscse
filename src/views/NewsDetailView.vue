<script setup>
import { computed, ref, toRef, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import PageHero from '@/components/PageHero.vue'
import { categoryTone } from '@/constants/types'
import { formatFullDate } from '@/utils/date'
import { useAuth } from '@/stores/auth'
import { useAnnouncement } from '@/stores/content'
import { loadImages } from '@/utils/imageDocs'
import { usePageTitle } from '@/utils/pageTitle'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { isSchoolMember } = useAuth()

const { item, status } = useAnnouncement(toRef(props, 'id'), onBeforeUnmount)
const ready = computed(() => status.value === 'ready' && item.value)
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

function back() {
  if (window.history.state?.back) router.back()
  else router.push('/news')
}
</script>

<template>
  <main class="page">
    <PageHero :title="ready ? item.title : '公告'">
      <template #top>
        <button class="hero-btn back" @click="back"><AppIcon name="chevron-left" :size="18" />公告</button>
      </template>
      <p v-if="ready" class="hero-lead num">發布於 {{ formatFullDate(item.createdAt) }}</p>
    </PageHero>

    <div class="sheet">
    <p v-if="status === 'loading'" class="empty">載入中…</p>

    <article v-else-if="ready" v-reveal class="article">
      <p class="meta">
        <span v-if="item.pinned" class="pinned"><AppIcon name="pin" :size="14" />置頂</span>
        <span class="tag" :class="categoryTone(item.category) && `tag--${categoryTone(item.category)}`">{{ item.category }}</span>
        <span v-if="item.audience === 'school'" class="pinned"><AppIcon name="lock" :size="13" />校內</span>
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
