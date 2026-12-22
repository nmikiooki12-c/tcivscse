<script setup>
// 單篇共學筆記 /sig/notes/:id：顯示連結或轉譯後的 Markdown。
// 作者本人可以改、刪自己的；任何資訊科成員都能檢舉；科幹以上可以下架。
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import { useAuth } from '@/stores/auth'
import { useNote, updateNote, deleteNote, reportNote } from '@/stores/notes'
import { NOTE, NOTE_KINDS, NOTE_TAGS, REPORT_REASONS } from '@/constants/notes'
import { renderMarkdown } from '@/utils/markdown'
import { safeUrl } from '@/utils/safeUrl'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { state, canEdit } = useAuth()

const { item, status } = useNote(() => props.id, onBeforeUnmount)

const isAuthor = computed(() => !!item.value && item.value.authorUid === state.user?.uid)
const link = computed(() => (item.value?.kind === 'link' ? safeUrl(item.value.url) : null))
const html = computed(() => (item.value?.kind === 'markdown' ? renderMarkdown(item.value.body) : ''))
const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
const fullWhen = (d) => (d ? `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}` : '')

// ---------- 編輯（作者本人） ----------
const editing = ref(false)
const form = ref({ kind: 'markdown', title: '', url: '', tag: '', body: '' })
const preview = ref(false)
const saving = ref(false)
const editError = ref('')
function startEdit() {
  const n = item.value
  form.value = { kind: n.kind, title: n.title, url: n.url, tag: n.tag, body: n.body }
  preview.value = false
  editError.value = ''
  editing.value = true
}
const canSave = computed(() =>
  form.value.title.trim() && (form.value.kind === 'link' ? !!safeUrl(form.value.url) : !!form.value.body.trim())
)
async function save() {
  if (!canSave.value || saving.value) return
  saving.value = true
  editError.value = ''
  try {
    await updateNote(props.id, form.value)
    editing.value = false
  } catch (e) {
    console.error(e)
    editError.value = '存不了，請稍後再試一次。'
  } finally {
    saving.value = false
  }
}

// ---------- 刪除／下架 ----------
async function remove(takedown = false) {
  const msg = takedown ? '要下架這則筆記嗎？作者會看不到自己被下架的原因。' : '刪掉這則筆記？刪了就找不回來。'
  if (!confirm(msg)) return
  try {
    await deleteNote(props.id)
    router.replace('/sig/notes')
  } catch (e) {
    console.error(e)
    alert('刪不掉，請稍後再試。')
  }
}

// ---------- 檢舉 ----------
const reporting = ref(false)
const report = ref({ reason: 'inappropriate', detail: '' })
const reportState = ref('') // '' | 'sending' | 'done'
async function sendReport() {
  if (reportState.value === 'sending') return
  reportState.value = 'sending'
  try {
    await reportNote(props.id, report.value)
    reportState.value = 'done'
  } catch (e) {
    // 同一則已經檢舉過：文件已存在，再寫一次會被規則擋（permission-denied）
    if (e?.code === 'permission-denied') {
      reportState.value = 'done'
      return
    }
    console.error(e)
    reportState.value = ''
    alert('檢舉送不出去，請稍後再試。')
  }
}

// 換到別篇時收起編輯／檢舉
watch(() => props.id, () => {
  editing.value = false
  reporting.value = false
  reportState.value = ''
})
</script>

<template>
  <main class="page">
    <PageHero :title="item?.title || '共學筆記'">
      <template #top>
        <RouterLink to="/sig/notes" class="back">← 共學筆記</RouterLink>
      </template>
      <p v-if="item" class="hero-lead meta">
        <span v-if="item.tag" class="tag">{{ item.tag }}</span>
        {{ item.authorName }}・{{ fullWhen(item.createdAt) }}
        <span v-if="item.updatedAt && item.createdAt && item.updatedAt - item.createdAt > 60000" class="muted">（已編輯）</span>
      </p>
    </PageHero>

    <div class="sheet">
      <p v-if="status === 'loading'" class="empty">讀取中…</p>
      <section v-else-if="status === 'locked'" class="section">
        <p class="notice">共學筆記只有資訊科的同學和老師看得到。</p>
        <RouterLink to="/sig/notes" class="btn btn--plain">回共學筆記</RouterLink>
      </section>
      <section v-else-if="status === 'missing'" class="section">
        <p class="empty">找不到這則筆記，可能已經被作者刪除或被下架了。</p>
        <RouterLink to="/sig/notes" class="btn btn--plain">回共學筆記</RouterLink>
      </section>
      <p v-else-if="status === 'error'" class="empty">讀不到這則筆記，請重新整理再試一次。</p>

      <template v-else-if="item">
        <!-- 編輯模式 -->
        <section v-if="editing" class="section">
          <form class="form" @submit.prevent="save">
            <div class="kinds" role="group" aria-label="類型">
              <button v-for="k in NOTE_KINDS" :key="k.value" type="button" class="chip" :aria-pressed="form.kind === k.value" @click="form.kind = k.value">
                {{ k.label }}
              </button>
            </div>
            <label class="field">
              <span class="field-label">標題</span>
              <input v-model="form.title" class="input" :maxlength="NOTE.MAX_TITLE" />
            </label>
            <label v-if="form.kind === 'link'" class="field">
              <span class="field-label">連結網址</span>
              <input v-model="form.url" class="input" type="url" :maxlength="NOTE.MAX_URL" placeholder="https://…" />
            </label>
            <label v-else class="field">
              <span class="field-label">
                內容（Markdown）
                <button type="button" class="mini" @click="preview = !preview">{{ preview ? '改回編輯' : '預覽' }}</button>
              </span>
              <textarea v-if="!preview" v-model="form.body" class="textarea md" :maxlength="NOTE.MAX_BODY"></textarea>
              <div v-else class="prose preview" v-html="renderMarkdown(form.body)"></div>
            </label>
            <label class="field">
              <span class="field-label">科目</span>
              <select v-model="form.tag" class="input">
                <option value="">不分類</option>
                <option v-for="t in NOTE_TAGS" :key="t" :value="t">{{ t }}</option>
              </select>
            </label>
            <p v-if="editError" class="form-error" role="alert">{{ editError }}</p>
            <div class="actions">
              <button :aria-busy="saving" class="btn" :disabled="saving || !canSave">{{ saving ? '儲存中…' : '儲存' }}</button>
              <button type="button" class="btn btn--plain" @click="editing = false">取消</button>
            </div>
          </form>
        </section>

        <!-- 檢視模式 -->
        <template v-else>
          <section class="section content">
            <!-- 連結型 -->
            <div v-if="item.kind === 'link'" class="link-note">
              <a v-if="link" :href="link" target="_blank" rel="noopener nofollow ugc" class="btn link-go" data-cursor="開啟 ↗">
                開啟連結<span aria-hidden="true">↗</span>
              </a>
              <p v-if="link" class="link-host num">{{ hostOf(link) }}</p>
              <p v-else class="empty">這個連結無法開啟。</p>
            </div>
            <!-- Markdown 型 -->
            <div v-else class="prose" v-html="html"></div>
          </section>

          <!-- 操作列 -->
          <div class="row-actions">
            <template v-if="isAuthor">
              <button type="button" class="btn btn--plain btn--sm" @click="startEdit">編輯</button>
              <button type="button" class="btn btn--plain btn--sm" @click="remove(false)">刪除</button>
            </template>
            <template v-else>
              <button type="button" class="btn btn--plain btn--sm" @click="reporting = !reporting">檢舉</button>
              <button v-if="canEdit('notes')" type="button" class="btn btn--plain btn--sm" @click="remove(true)">下架</button>
            </template>
          </div>

          <!-- 檢舉面板 -->
          <section v-if="reporting && !isAuthor" class="section report">
            <div class="section-head"><h2 class="section-title">檢舉這則筆記</h2></div>
            <p v-if="reportState === 'done'" class="notice" role="status">收到了，謝謝你。科幹會盡快看。</p>
            <form v-else class="form" @submit.prevent="sendReport">
              <label class="field">
                <span class="field-label">原因</span>
                <select v-model="report.reason" class="input">
                  <option v-for="r in REPORT_REASONS" :key="r.value" :value="r.value">{{ r.label }}</option>
                </select>
              </label>
              <label class="field">
                <span class="field-label">補充說明（可不填）</span>
                <textarea v-model="report.detail" class="textarea" maxlength="500" placeholder="想讓科幹知道的細節"></textarea>
              </label>
              <div class="actions">
                <button class="btn" :aria-busy="reportState === 'sending'" :disabled="reportState === 'sending'">送出檢舉</button>
                <button type="button" class="btn btn--plain" @click="reporting = false">取消</button>
              </div>
            </form>
          </section>
        </template>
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
.meta {
  font-size: 0.9375rem;
  color: var(--ink-3);
}
.meta .tag {
  margin-right: 6px;
}
.content {
  max-width: 760px;
}
.link-note {
  display: grid;
  gap: 10px;
  justify-items: start;
}
.link-go {
  gap: 8px;
  padding: 14px 28px;
  font-size: 1.0625rem;
}
.link-host {
  font-size: 0.875rem;
  color: var(--ink-3);
}
.form {
  display: grid;
  gap: 16px;
  max-width: 760px;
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
  border: 1px solid var(--line-strong);
}
.actions {
  display: flex;
  gap: 8px;
}
.row-actions {
  display: flex;
  gap: 8px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
.report {
  margin-top: 24px;
}
</style>
