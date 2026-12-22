<script setup>
// 功能回報：壞掉的地方、建議。放在 /security 的資安回報下面（2026-12-17 起；內部測試時是最上面那條的「回報問題」）。
// 存在 Firestore 的 reports（跟內測時同一個地方，規則本來就不限內測期間：校內帳號能送、科幹以上在後台「問題回報」看）。
import GoogleMark from '@/components/GoogleMark.vue'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { MAX_SHOTS, REPORT_KINDS, prepareShot, sendReport } from '@/stores/reports'
import { useAuth, signIn } from '@/stores/auth'

const route = useRoute()
const { state, isSignedIn } = useAuth()

const MAX_TEXT = 2000
const kind = ref('bug')
const page = ref(typeof route.query.from === 'string' ? route.query.from.slice(0, 300) : '')
const text = ref('')
const sending = ref(false)
const done = ref(false)
const error = ref('')
const left = computed(() => MAX_TEXT - text.value.length)

// 截圖：選檔案，或直接在表單裡貼上（Ctrl+V）。在瀏覽器先壓縮好，最多 3 張
const shots = ref([])
const shotBusy = ref(false)
const fileInput = ref(null)
async function addFiles(files) {
  const list = [...files].filter((f) => f.type.startsWith('image/'))
  if (!list.length) return
  error.value = ''
  shotBusy.value = true
  try {
    for (const f of list) {
      if (shots.value.length >= MAX_SHOTS) {
        error.value = `截圖最多 ${MAX_SHOTS} 張`
        break
      }
      shots.value = [...shots.value, await prepareShot(f)]
    }
  } catch (e) {
    error.value = e.message || '這張圖片讀不到，請換一張'
  } finally {
    shotBusy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}
function onPaste(e) {
  const files = [...(e.clipboardData?.items || [])].filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter(Boolean)
  if (files.length) {
    e.preventDefault()
    addFiles(files)
  }
}
const removeShot = (i) => (shots.value = shots.value.filter((_, j) => j !== i))

async function submit() {
  if (!text.value.trim() || sending.value || shotBusy.value) return
  sending.value = true
  error.value = ''
  try {
    await sendReport({ kind: kind.value, text: text.value, page: page.value.trim() || '/security', shots: shots.value })
    text.value = ''
    page.value = ''
    shots.value = []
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
  <template v-if="!isSignedIn">
    <p class="lead">用學校帳號登入，就可以直接在這裡告訴科學會哪裡壞掉、想要什麼功能。</p>
    <button class="btn" type="button" :disabled="!state.ready || state.busy" @click="signIn"><GoogleMark />用學校帳號登入</button>
  </template>

  <div v-else-if="done" class="done" role="status">
    <p class="done-title">收到了，謝謝！</p>
    <p class="muted">科學會會看每一則回報。還有別的問題可以再回報一次。</p>
    <button class="btn btn--plain" type="button" @click="done = false">再回報一個</button>
  </div>

  <form v-else class="form" @submit.prevent="submit" @paste="onPaste">
    <div class="chips" role="group" aria-label="回報類型">
      <button v-for="k in REPORT_KINDS" :key="k.value" type="button" class="chip" :aria-pressed="kind === k.value" @click="kind = k.value">{{ k.label }}</button>
    </div>

    <label class="field">
      <span class="field-label">在哪一頁？（可以不填）</span>
      <input v-model="page" class="input" maxlength="300" placeholder="例如：/calendar，或是首頁的倒數" />
    </label>

    <label class="field">
      <span class="field-label">發生什麼事？</span>
      <textarea v-model="text" class="textarea" :maxlength="MAX_TEXT" placeholder="例如：在行事曆按「清單」之後，畫面一片空白。我是用 iPhone 加到主畫面的版本。"></textarea>
      <span class="field-hint">怎麼弄出來的、預期看到什麼、實際看到什麼，寫越清楚越好修。還可以打 {{ left }} 字</span>
    </label>

    <div class="field">
      <span class="field-label">截圖（可以不附，最多 {{ MAX_SHOTS }} 張）</span>
      <div class="shots">
        <figure v-for="(s, i) in shots" :key="i" class="shot">
          <img :src="s" :alt="`截圖 ${i + 1}`" />
          <button type="button" class="shot-x" :aria-label="`拿掉截圖 ${i + 1}`" @click="removeShot(i)">×</button>
        </figure>
        <label v-if="shots.length < MAX_SHOTS" class="shot-add" :class="{ 'is-busy': shotBusy }">
          <input ref="fileInput" type="file" accept="image/*" multiple class="sr-only" :disabled="shotBusy" @change="addFiles($event.target.files)" />
          <span>{{ shotBusy ? '處理中…' : '＋ 加截圖' }}</span>
        </label>
      </div>
      <span class="field-hint">電腦可以直接按 Ctrl+V 貼上剛截的圖。截圖裡如果有別人的名字或私人資料，請先裁掉</span>
    </div>

    <p class="muted">會一起送出你的學校信箱、手機或電腦、瀏覽器和畫面大小，方便我們找問題。科幹以上看得到。</p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <div class="actions">
      <button :aria-busy="sending" class="btn" :disabled="sending || shotBusy || !text.trim()">{{ sending ? '送出中…' : '送出功能回報' }}</button>
    </div>
  </form>
</template>

<style scoped>
.lead {
  margin-bottom: 16px;
}
.form {
  display: grid;
  gap: 16px;
  max-width: 760px;
}
.form .muted {
  font-size: 0.875rem;
}
.chips {
  justify-self: start;
}
.actions {
  display: flex;
  gap: 8px;
}
.done {
  display: grid;
  gap: 12px;
  max-width: 760px;
  justify-items: start;
}
.done-title {
  font-size: 1.25rem;
  font-weight: 800;
}
.shots {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.shot {
  position: relative;
  width: 96px;
  height: 96px;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: 14px;
}
.shot img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.shot-x {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 50%;
  background: var(--ink);
  color: var(--bg);
  font-size: 1rem;
  line-height: 1;
}
.shot-add {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border: 1px dashed var(--line-strong);
  border-radius: 14px;
  color: var(--ink-2);
  font-size: 0.875rem;
  cursor: pointer;
  transition: border-color var(--dur-1), color var(--dur-1);
}
.shot-add:hover,
.shot-add:focus-within {
  border-color: var(--ink);
  color: var(--ink);
}
.shot-add.is-busy {
  cursor: progress;
}
</style>
