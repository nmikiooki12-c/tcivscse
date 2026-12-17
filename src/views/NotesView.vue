<script setup>
// 共學筆記 /sig/notes：資訊科的同學分享筆記（連結或自己寫的 Markdown）。
// 只給資訊科成員看、發（規則 isCseMember）。發表有頻率限制（30 秒一則），自己能改刪自己的，科幹能下架。
import { computed, ref, watch } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { useAuth, signIn } from '@/stores/auth'
import { useNotes, createNote, myLastNoteAt } from '@/stores/notes'
import { NOTE, NOTE_KINDS, NOTE_TAGS } from '@/constants/notes'
import { renderMarkdown, markdownExcerpt } from '@/utils/markdown'
import { safeUrl } from '@/utils/safeUrl'

const { state, isSignedIn, isCseMember } = useAuth()
const { notes, tags, status } = useNotes()

// 篩選：科目標籤
const filter = ref('')
const shown = computed(() => (filter.value ? notes.value.filter((n) => n.tag === filter.value) : notes.value))

// ---------- 發表 ----------
const open = ref(false)
const form = ref({ kind: 'markdown', title: '', url: '', tag: '', body: '' })
const preview = ref(false)
const sending = ref(false)
const error = ref('')
const bodyLeft = computed(() => NOTE.MAX_BODY - form.value.body.length)
const canSend = computed(() => {
  if (!form.value.title.trim()) return false
  return form.value.kind === 'link' ? !!safeUrl(form.value.url) : !!form.value.body.trim()
})

// 上一次發表的時間：30 秒內再發會被規則擋，先在畫面上說
const lastAt = ref(null)
watch(isCseMember, async (yes) => (lastAt.value = yes ? await myLastNoteAt() : null), { immediate: true })
const waitSeconds = () => {
  if (!lastAt.value) return 0
  const ms = lastAt.value.getTime() + NOTE.RATE_SECONDS * 1000 - Date.now()
  return ms > 0 ? Math.ceil(ms / 1000) : 0
}

function reset() {
  form.value = { kind: 'markdown', title: '', url: '', tag: '', body: '' }
  preview.value = false
  error.value = ''
}

async function submit() {
  if (!canSend.value || sending.value) return
  error.value = ''
  const wait = waitSeconds()
  if (wait) {
    error.value = `每 ${NOTE.RATE_SECONDS} 秒只能發一則，請 ${wait} 秒後再試。`
    return
  }
  sending.value = true
  try {
    await createNote(form.value)
    lastAt.value = new Date()
    reset()
    open.value = false
  } catch (e) {
    console.error(e)
    error.value =
      e?.code === 'permission-denied'
        ? `發不出去：可能是 ${NOTE.RATE_SECONDS} 秒內已經發過一則，或你不是資訊科成員。`
        : '發不出去，請檢查網路後再試一次。'
  } finally {
    sending.value = false
  }
}

const previewHtml = computed(() => renderMarkdown(form.value.body))

// 顯示用
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
const pad = (n) => String(n).padStart(2, '0')
const when = (d) => (d ? `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '')
const excerpt = (n) => (n.kind === 'link' ? hostOf(n.url) : markdownExcerpt(n.body, 100))
</script>

<template>
  <main class="page">
    <PageHero title="共學筆記">
      <template #top>
        <RouterLink to="/sig" class="back">← 共學社群</RouterLink>
      </template>
      <p class="hero-lead">資訊科的同學互相分享筆記：貼一個好用的連結，或自己寫一篇。只有資訊科的同學和老師看得到。</p>
    </PageHero>

    <div class="sheet">
      <!-- 權限：沒登入／不是資訊科 -->
      <section v-if="status === 'guest'" class="section">
        <p class="notice">用學校帳號登入，才能看共學筆記、分享自己的。</p>
        <button class="btn" type="button" :disabled="!state.ready || state.busy" @click="signIn">用學校帳號登入</button>
      </section>

      <section v-else-if="status === 'other'" class="section">
        <p class="notice">共學筆記只有資訊科的同學和老師看得到。</p>
      </section>

      <p v-else-if="status === 'loading'" class="empty">讀取中…</p>
      <p v-else-if="status === 'error'" class="empty">讀不到共學筆記，請重新整理再試一次。</p>

      <template v-else>
        <!-- 分享筆記 -->
        <section class="section compose">
          <div class="section-head">
            <h2 class="section-title">分享筆記</h2>
            <button type="button" class="section-link" @click="open = !open">
              {{ open ? '收起' : '＋ 我要分享' }}
            </button>
          </div>

          <form v-if="open" class="form" @submit.prevent="submit">
            <div class="kinds" role="group" aria-label="類型">
              <button
                v-for="k in NOTE_KINDS"
                :key="k.value"
                type="button"
                class="chip"
                :aria-pressed="form.kind === k.value"
                @click="form.kind = k.value"
              >
                {{ k.label }}
              </button>
            </div>

            <label class="field">
              <span class="field-label">標題</span>
              <input v-model="form.title" class="input" :maxlength="NOTE.MAX_TITLE" placeholder="例如：遞迴怎麼想、第三次段考重點整理" />
            </label>

            <label v-if="form.kind === 'link'" class="field">
              <span class="field-label">連結網址</span>
              <input v-model="form.url" class="input" type="url" :maxlength="NOTE.MAX_URL" placeholder="https://…" />
              <span class="field-hint">只接受 https 開頭的網址。</span>
            </label>

            <label v-else class="field">
              <span class="field-label">
                內容（支援 Markdown）
                <button type="button" class="mini" @click="preview = !preview">{{ preview ? '改回編輯' : '預覽' }}</button>
              </span>
              <textarea
                v-if="!preview"
                v-model="form.body"
                class="textarea md"
                :maxlength="NOTE.MAX_BODY"
                placeholder="可以用 # 標題、**粗體**、- 清單、`程式碼`、```程式碼區塊```、[文字](網址)…"
              ></textarea>
              <div v-else class="prose preview" v-html="previewHtml"></div>
              <span v-if="!preview" class="field-hint">支援標題、粗體、清單、程式碼、連結。還可以打 {{ bodyLeft }} 字。</span>
            </label>

            <label class="field">
              <span class="field-label">科目（可不選）</span>
              <select v-model="form.tag" class="input">
                <option value="">不分類</option>
                <option v-for="t in NOTE_TAGS" :key="t" :value="t">{{ t }}</option>
              </select>
            </label>

            <p class="muted">會顯示你的名字（{{ state.user?.displayName }}）。請不要分享侵權或不當內容；科幹看到不合適的可以下架。</p>
            <p v-if="error" class="form-error" role="alert">{{ error }}</p>
            <div class="actions">
              <button :aria-busy="sending" class="btn" :disabled="sending || !canSend">{{ sending ? '發表中…' : '發表' }}</button>
              <button type="button" class="btn btn--plain" @click="reset(); open = false">取消</button>
            </div>
          </form>
        </section>

        <!-- 篩選 -->
        <div v-if="tags.length" class="chips filters" role="group" aria-label="科目篩選">
          <button type="button" class="chip" :aria-pressed="filter === ''" @click="filter = ''">全部</button>
          <button v-for="t in tags" :key="t" type="button" class="chip" :aria-pressed="filter === t" @click="filter = t">{{ t }}</button>
        </div>

        <!-- 列表 -->
        <section class="section" aria-label="筆記">
          <p v-if="!shown.length" class="empty">
            {{ filter ? '這個科目還沒有筆記。' : '還沒有人分享筆記，當第一個吧！' }}
          </p>
          <ul v-else class="note-list">
            <li v-for="n in shown" :key="n.id" class="note-item">
              <RouterLink :to="`/sig/notes/${n.id}`" class="note-link" :data-cursor="n.kind === 'link' ? '開啟' : '閱讀'">
                <span class="note-kind" :class="n.kind" aria-hidden="true">{{ n.kind === 'link' ? '↗' : '✎' }}</span>
                <span class="note-main">
                  <span class="note-title">{{ n.title }}</span>
                  <span class="note-excerpt">{{ excerpt(n) }}</span>
                  <span class="note-meta">
                    <span v-if="n.tag" class="tag">{{ n.tag }}</span>
                    {{ n.authorName }}・{{ when(n.createdAt) }}
                  </span>
                </span>
              </RouterLink>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </main>
</template>

<style scoped>
.back {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.form {
  display: grid;
  gap: 16px;
  max-width: 760px;
  margin-top: 12px;
}
.kinds {
  display: flex;
  gap: 8px;
}
.mini {
  margin-left: 8px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--brand);
  cursor: pointer;
}
.textarea.md {
  min-height: 220px;
  font-family: var(--font-mono);
  font-size: 0.9375rem;
  line-height: 1.6;
}
.preview {
  min-height: 220px;
  padding: 12px 14px;
  border: 1px solid var(--line-strong, var(--line));
}
.actions {
  display: flex;
  gap: 8px;
}
.filters {
  margin: 4px 0 8px;
}
.note-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.note-item {
  border-bottom: 1px solid var(--line);
}
.note-link {
  display: grid;
  grid-template-columns: 1.6em minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  padding: 16px 0;
  color: inherit;
}
.note-kind {
  font-family: var(--font-mono);
  font-size: 1.1rem;
  color: var(--ink-3);
  line-height: 1.4;
}
.note-main {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.note-title {
  font-size: 1.0625rem;
  font-weight: 700;
}
.note-excerpt {
  color: var(--ink-2);
  font-size: 0.9375rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.note-meta {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.note-meta .tag {
  margin-right: 6px;
}
/* 滑過整列：標題漲滿紫色（招牌互動，只在能 hover 的裝置） */
@media (hover: hover) {
  .note-link:hover .note-title {
    color: var(--brand);
  }
}
</style>
