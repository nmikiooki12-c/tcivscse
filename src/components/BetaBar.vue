<script setup>
// 內部測試期間固定在最上面的一條：「內部測試中」＋「回報問題」。按了跳出回報表單，送到 Firestore 的 reports。
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { BETA } from '@/constants/beta'
import { REPORT_KINDS, sendReport } from '@/stores/reports'
import { useAuth } from '@/stores/auth'
import { formatFullDate } from '@/utils/date'

const props = defineProps({ adminPreview: { type: Boolean, default: false } }) // 開始前／結束後，只有管理員看得到網站時
const route = useRoute()

// 這一條固定在最上面，上方導覽列和內容往下移（見下面的 :global 樣式）
onMounted(() => document.documentElement.classList.add('has-beta-bar'))
onBeforeUnmount(() => document.documentElement.classList.remove('has-beta-bar'))
const { isSignedIn } = useAuth()

const pad = (n) => String(n).padStart(2, '0')
const endText = `${formatFullDate(BETA.END)} ${pad(BETA.END.getHours())}:${pad(BETA.END.getMinutes())}`

const dialog = ref(null)
const textarea = ref(null)
const kind = ref('bug')
const text = ref('')
const sending = ref(false)
const done = ref(false)
const error = ref('')
const left = computed(() => 2000 - text.value.length)

async function open() {
  done.value = false
  error.value = ''
  dialog.value?.showModal()
  await nextTick()
  textarea.value?.focus()
}
function close() {
  dialog.value?.close()
}
async function submit() {
  if (!text.value.trim() || sending.value) return
  sending.value = true
  error.value = ''
  try {
    await sendReport({ kind: kind.value, text: text.value, page: route.fullPath })
    text.value = ''
    kind.value = 'bug'
    done.value = true
  } catch (e) {
    console.error(e)
    error.value = e?.code === 'permission-denied' ? '送不出去：要先用學校帳號登入。' : '送不出去，請檢查網路後再試一次。'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="beta-bar" role="status">
    <p class="beta-text">
      <span class="beta-dot" aria-hidden="true"></span>
      <template v-if="props.adminPreview"><b>管理員模式</b><span class="beta-sub">其他人現在看到的是內部測試的等待頁</span></template>
      <template v-else><b>目前正在進行內部測試</b><span class="beta-sub">到 {{ endText }}・看到怪怪的地方請回報</span></template>
    </p>
    <button class="beta-btn" type="button" :disabled="!isSignedIn" @click="open">回報問題</button>
  </div>

  <dialog ref="dialog" class="report" aria-labelledby="report-title" @click.self="close">
    <form v-if="!done" method="dialog" class="report-body" @submit.prevent="submit">
      <h2 id="report-title" class="report-title">回報問題</h2>
      <p class="report-lead">會一起送出你現在在哪一頁（{{ route.fullPath }}）、手機或電腦、瀏覽器和畫面大小，方便我們找問題。</p>

      <div class="chips" role="group" aria-label="類型">
        <button v-for="k in REPORT_KINDS" :key="k.value" type="button" class="chip" :aria-pressed="kind === k.value" @click="kind = k.value">{{ k.label }}</button>
      </div>

      <label class="field">
        <span class="field-label">發生什麼事？</span>
        <textarea ref="textarea" v-model="text" class="input" rows="6" maxlength="2000" placeholder="例如：在行事曆按「清單」之後，畫面一片空白。我是用 iPhone 加到主畫面的版本。"></textarea>
        <span class="field-hint">怎麼弄出來的、預期看到什麼、實際看到什麼，寫越清楚越好修。還可以打 {{ left }} 字</span>
      </label>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="report-actions">
        <button class="btn" :disabled="sending || !text.trim()">{{ sending ? '送出中…' : '送出' }}</button>
        <button class="btn btn--plain" type="button" @click="close">取消</button>
      </div>
    </form>
    <div v-else class="report-body">
      <h2 class="report-title">收到了，謝謝！</h2>
      <p class="report-lead">科學會會看每一則回報。還有別的問題可以再回報一次。</p>
      <div class="report-actions">
        <button class="btn" type="button" @click="done = false">再回報一個</button>
        <button class="btn btn--plain" type="button" @click="close">關閉</button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.beta-bar {
  position: fixed;
  inset: 0 0 auto;
  z-index: 25;
  height: calc(var(--beta-h) + env(safe-area-inset-top));
  padding-top: env(safe-area-inset-top);
  white-space: nowrap;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-left: var(--gutter);
  padding-right: var(--gutter);
  background: var(--ink);
  color: var(--bg);
  font-size: 0.875rem;
}
.beta-text {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  min-width: 0;
  overflow: hidden;
}
.beta-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brand);
  animation: blink 1.6s var(--ease-out) infinite;
}
.beta-sub {
  opacity: 0.7;
}
.beta-btn {
  flex: none;
  padding: 4px 12px;
  border: 1px solid currentColor;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: background var(--dur-1) var(--ease-out), color var(--dur-1) var(--ease-out);
}
.beta-btn:hover:not(:disabled) {
  background: var(--bg);
  color: var(--ink);
}
.beta-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
:global(html.has-beta-bar) {
  --beta-h: 40px;
}
:global(html.has-beta-bar body) {
  padding-top: var(--beta-h);
}
:global(html.has-beta-bar .site-header) {
  top: calc(var(--beta-h) + env(safe-area-inset-top));
  padding-top: 0;
}
@keyframes blink {
  50% {
    opacity: 0.25;
  }
}

.report {
  width: min(560px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  padding: 0;
  border: 0;
  border-top: 3px solid var(--ink);
  background: var(--bg);
  color: var(--ink);
}
.report::backdrop {
  background: rgb(0 0 0 / 0.5);
}
.report-body {
  display: grid;
  gap: 16px;
  padding: 24px;
}
.report-title {
  font-size: 1.5rem;
  font-weight: 800;
}
.report-lead {
  color: var(--ink-2);
  font-size: 0.9375rem;
}
.report textarea {
  resize: vertical;
  min-height: 120px;
}
.report-actions {
  display: flex;
  gap: 8px;
}
@media (max-width: 899.98px) {
  .beta-sub {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .beta-dot {
    animation: none;
  }
}
</style>
