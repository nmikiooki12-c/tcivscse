<script setup>
// 後台「共學社群」分頁：改共學社群頁（/sig）和首頁「共學社群」用到的內容（content/sig）。
//   頁首說明、三塊（名稱、小標、一句話、重點、網址；網址空白就顯示「即將推出」）、解題系統教學步驟、常見問題
// 「恢復預設」會刪掉資料庫裡的版本，回到 src/constants/platforms.js 的內容。
import { inject, reactive, ref, watch } from 'vue'
import ListEditor from './ListEditor.vue'
import { useSiteContent, sigModules } from '@/stores/content'
import { saveContent, resetContent, errorMessage } from '@/stores/admin'

const notify = inject('notify')
const { content, custom, status } = useSiteContent()

// 重點在資料庫存成清單，表單裡用「／」分開比較好改
function toDraft(sig) {
  return {
    lead: sig.lead ?? '',
    modules: sigModules(sig.modules).map((m) => ({ id: m.id, label: m.label ?? '', tag: m.tag, lead: m.lead, points: m.points.join('／'), url: m.url })),
    steps: (sig.steps ?? []).map((s) => ({ title: s.title ?? '', text: s.text ?? '' })),
    faq: (sig.faq ?? []).map((f) => ({ q: f.q ?? '', a: f.a ?? '' }))
  }
}

const draft = reactive(toDraft(content.value.sig))
const loaded = ref(false)
// 資料庫的內容到了就填進表單；之後只有儲存、恢復預設時才重新載入，避免打到一半被蓋掉
watch(
  status,
  (s) => {
    if (s !== 'loading' && !loaded.value) {
      Object.assign(draft, toDraft(content.value.sig))
      loaded.value = true
    }
  },
  { immediate: true }
)

const busy = ref(false)
const error = ref('')
const trimRows = (rows) =>
  rows
    .map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])))
    .filter((r) => Object.entries(r).some(([k, v]) => k !== 'id' && v))

function build() {
  return {
    lead: draft.lead.trim(),
    modules: trimRows(draft.modules).map((m) => ({
      ...m,
      points: m.points.split('／').map((p) => p.trim()).filter(Boolean)
    })),
    steps: trimRows(draft.steps),
    faq: trimRows(draft.faq)
  }
}

function check({ lead, modules, steps, faq }) {
  if (!lead) return '請填頁首說明'
  if (!modules.length) return '至少要有一塊'
  for (const m of modules) {
    if (!m.label) return '每一塊都要有名稱'
    if (m.url && !/^https:\/\/\S+$/.test(m.url)) return `「${m.label}」的網址要用 https:// 開頭（還沒上線就空著）`
  }
  for (const s of steps) if (!s.title) return '教學的每一步都要有標題'
  for (const f of faq) if (!f.q || !f.a) return '常見問題的問題和回答都要填'
}

async function save() {
  const fields = build()
  error.value = check(fields) ?? ''
  if (error.value) return
  busy.value = true
  try {
    await saveContent('sig', fields)
    notify('已儲存，共學社群頁馬上會更新')
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

async function reset() {
  if (!confirm('確定要恢復預設內容嗎？在後台改過的共學社群內容會被刪掉。')) return
  busy.value = true
  try {
    await resetContent('sig')
    setTimeout(() => Object.assign(draft, toDraft(content.value.sig)), 300)
    notify('已恢復預設內容')
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-label="共學社群管理">
    <p class="intro">
      共學社群頁和首頁「共學社群」的內容。改完按最下面的「儲存」，網站馬上更新；改壞了可以按「恢復預設」。
      <span class="state" :class="{ 'is-custom': custom.sig }">{{ custom.sig ? '已修改' : '預設內容' }}</span>
    </p>
    <p v-if="status === 'loading'" class="empty">載入中…</p>

    <form v-else @submit.prevent="save">
      <div class="block">
        <div class="section-head"><h2 class="section-title">頁首說明</h2></div>
        <label class="field">
          <span class="field-label">共學社群頁最上面的一段話</span>
          <textarea v-model="draft.lead" class="input" rows="3" maxlength="500"></textarea>
        </label>
      </div>

      <div class="block">
        <div class="section-head"><h2 class="section-title">共學社群的每一塊</h2></div>
        <p class="hint">
          網址填了就顯示「可以用了」和「前往」，<strong>空著就顯示「即將推出」</strong>。重點用「／」分開，例如：入門路線／學長姐筆記／比賽準備。
        </p>
        <ListEditor
          v-model="draft.modules"
          add-label="新增一塊"
          :max="6"
          :columns="[
            { key: 'label', label: '名稱', placeholder: '學習資源', maxlength: 40 },
            { key: 'tag', label: '英文小標（選填）', placeholder: 'Resources', maxlength: 30 },
            { key: 'lead', label: '一句話', wide: true, maxlength: 200 },
            { key: 'points', label: '重點（用／分開）', wide: true, maxlength: 500 },
            { key: 'url', label: '網址（還沒上線就空著）', placeholder: 'https://', wide: true, maxlength: 500 }
          ]"
        />
      </div>

      <div class="block">
        <div class="section-head"><h2 class="section-title">解題系統怎麼用</h2></div>
        <p class="hint">共學社群頁的教學步驟。解題系統的畫面改了就跟著改。</p>
        <ListEditor
          v-model="draft.steps"
          add-label="新增步驟"
          :max="12"
          :columns="[
            { key: 'title', label: '這一步', placeholder: '打開解題系統', maxlength: 60 },
            { key: 'text', label: '說明', wide: true, maxlength: 300 }
          ]"
        />
        <h3 class="mini">遇到問題（常見問題）</h3>
        <ListEditor
          v-model="draft.faq"
          add-label="新增問題"
          :max="20"
          :columns="[
            { key: 'q', label: '問題', placeholder: '登入視窗跳不出來', maxlength: 80 },
            { key: 'a', label: '回答', wide: true, maxlength: 300 }
          ]"
        />
      </div>

      <div class="actions">
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <button v-if="custom.sig" type="button" class="btn btn--plain" :disabled="busy" @click="reset">恢復預設</button>
        <button :aria-busy="busy" class="btn" :disabled="busy">{{ busy ? '儲存中…' : '儲存共學社群' }}</button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.intro {
  margin: 24px 0 0;
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.7;
}
.block {
  margin-top: 40px;
}
.state {
  margin-left: 8px;
  color: var(--ink-3);
  font-family: var(--font-mono);
  font-size: 12px;
}
.state.is-custom {
  color: var(--ink);
}
.hint {
  margin: 8px 0 4px;
  color: var(--ink-3);
  font-size: 13px;
  line-height: 1.6;
}
.mini {
  margin: 24px 0 0;
  font-size: 14px;
}
.field {
  margin-top: 12px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
}
.actions .form-error {
  margin: 0 auto 0 0;
}
</style>
