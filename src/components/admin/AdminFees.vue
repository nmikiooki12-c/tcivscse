<script setup>
// 後台「科費收支」分頁（科幹以上）：科學會的科費帳本。
// 兩種輸入方式：
//   1. 從試算表貼上：在 Google 試算表全選（連標題列）複製，貼進來，先看預覽和檢查結果再匯入。
//   2. 一筆一筆新增或修改。
// 前台 /fees 只給校內帳號看（firestore.rules）。
import { computed, inject, reactive, ref, watch } from 'vue'
import EditorDialog from './EditorDialog.vue'
import { useFees, totalsOf, formatMoney, signedMoney, withRunning, saveFee, removeFee, parseLedger, importLedger } from '@/stores/fees'
import { errorMessage } from '@/stores/admin'
import { formatDate, schoolYear } from '@/utils/date'
import { toDateInput, fromDateInput } from '@/utils/dateInput'

const notify = inject('notify')
const { fees, terms, status } = useFees()

const thisTerm = String(schoolYear(new Date()))
const term = ref(thisTerm)
watch(
  terms,
  (list) => {
    if (list.length && !list.includes(term.value) && term.value === thisTerm) term.value = list[0]
  },
  { immediate: true }
)
const termChoices = computed(() => [...new Set([thisTerm, ...terms.value])].sort((a, b) => b - a))
const list = computed(() => fees.value.filter((f) => f.term === term.value))
const rows = computed(() => withRunning(list.value))
const totals = computed(() => totalsOf(list.value))

// ---------- 從試算表貼上 ----------
const pasteOpen = ref(false)
const pasteText = ref('')
const replaceOld = ref(false)
const importing = ref(false)
const pasteError = ref('')
const ledger = computed(() => (pasteText.value.trim() ? parseLedger(pasteText.value) : null))
const preview = computed(() => {
  if (!ledger.value) return null
  const income = ledger.value.rows.filter((r) => r.kind === 'income').reduce((n, r) => n + r.amount, 0)
  const expense = ledger.value.rows.filter((r) => r.kind === 'expense').reduce((n, r) => n + r.amount, 0)
  return { income, expense, balance: ledger.value.opening + income - expense }
})
const canImport = computed(
  () => !!ledger.value?.rows.length && (!list.value.length || replaceOld.value) && !importing.value
)

function startPaste() {
  pasteText.value = ''
  replaceOld.value = false
  pasteError.value = ''
  pasteOpen.value = true
}
async function doImport() {
  if (!canImport.value) return
  importing.value = true
  pasteError.value = ''
  try {
    const n = await importLedger(term.value, ledger.value, replaceOld.value ? list.value.map((f) => f.id) : [])
    notify(`已匯入 ${n} 筆到 ${term.value} 學年，科費收支頁馬上會更新`)
    pasteOpen.value = false
  } catch (err) {
    pasteError.value = errorMessage(err)
  } finally {
    importing.value = false
  }
}

// ---------- 一筆一筆 ----------
const empty = () => ({ date: '', kind: 'expense', title: '', amount: '', note: '' })
const form = reactive(empty())
const editing = ref(null)
const open = ref(false)
const busy = ref(false)
const error = ref('')

function startNew() {
  Object.assign(form, empty())
  editing.value = null
  error.value = ''
  open.value = true
}
function startEdit(f) {
  Object.assign(form, {
    date: f.date ? toDateInput(f.date) : '',
    kind: f.kind,
    title: f.title,
    amount: String(f.amount),
    note: f.note
  })
  editing.value = f
  error.value = ''
  open.value = true
}

async function submit() {
  const amount = Number(String(form.amount).replace(/[,\s$]/g, '').replace(/^−/, '-'))
  const date = form.date ? fromDateInput(form.date) : null
  if (!form.title.trim()) return (error.value = '請填用途，例如「飲料錢」')
  if (!Number.isInteger(amount)) return (error.value = '金額要是整數（元）')
  if (form.kind !== 'opening' && amount <= 0) return (error.value = '收入、支出的金額要大於 0')
  if (Math.abs(amount) > 10000000) return (error.value = '金額太大了，請確認一下')
  const seq = editing.value ? editing.value.seq : form.kind === 'opening' ? 0 : Math.max(0, ...list.value.map((f) => f.seq)) + 1
  busy.value = true
  error.value = ''
  try {
    await saveFee(editing.value?.id ?? null, { ...form, date, amount, term: term.value, seq })
    notify(editing.value ? '已更新這一筆' : '已新增在帳本最後面')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
async function remove() {
  if (!confirm(`確定要刪除「${form.title}」這一筆嗎？刪除後無法復原。`)) return
  busy.value = true
  try {
    await removeFee(editing.value.id, form.title)
    notify('已刪除這一筆')
    open.value = false
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

const kindLabel = { opening: '上期結餘', income: '收入', expense: '支出' }
</script>

<template>
  <section aria-label="科費收支管理">
    <p class="intro">
      這裡是科學會的科費帳本，<RouterLink to="/fees">科費收支頁</RouterLink>只有登入的校內帳號看得到。最快的方法是把 Google 試算表整份貼上；之後要補一筆或改一筆，點那一筆就能改。
    </p>

    <div class="chips term-chips" role="group" aria-label="學年度">
      <button v-for="t in termChoices" :key="t" type="button" class="chip" :aria-pressed="term === t" @click="term = t">{{ t }} 學年</button>
    </div>

    <div class="admin-bar">
      <p>
        結餘 <strong class="num">{{ signedMoney(totals.balance) }}</strong>（上期 {{ signedMoney(totals.opening) }}、收入
        {{ formatMoney(totals.income) }}、支出 {{ formatMoney(totals.expense) }}）
      </p>
      <span class="spacer"></span>
      <button class="btn btn--ghost" @click="startNew">＋ 新增一筆</button>
      <button class="btn" @click="startPaste">從試算表貼上</button>
    </div>

    <p v-if="status === 'loading'" class="empty">載入中…</p>
    <p v-else-if="!list.length" class="empty">{{ term }} 學年還沒有帳。按「從試算表貼上」把整份帳本匯進來。</p>
    <ul v-else class="admin-list">
      <li v-for="f in rows" :key="f.id" class="admin-item">
        <div class="admin-main">
          <p class="admin-title">{{ f.title }}</p>
          <p class="admin-meta num">
            <span>{{ kindLabel[f.kind] }}</span>
            <span v-if="f.date">{{ formatDate(f.date) }}</span>
            <span>結算 {{ signedMoney(f.running) }}</span>
            <span v-if="f.note">{{ f.note }}</span>
          </p>
        </div>
        <span class="amount num" :class="f.kind">
          {{ f.kind === 'opening' ? signedMoney(f.amount) : (f.kind === 'income' ? '+' : '−') + formatMoney(f.amount) }}
        </span>
        <button class="btn btn--ghost btn--sm" @click="startEdit(f)">編輯</button>
      </li>
    </ul>

    <!-- 從試算表貼上 -->
    <EditorDialog :open="pasteOpen" :title="`貼上 ${term} 學年的帳本`" :busy="importing" @close="pasteOpen = false" @submit="doImport">
      <p class="hint">
        在 Google 試算表按 Ctrl＋A（Mac 是 ⌘＋A）全選、複製，連第一列的標題（用途、餘額、收入、支出、結算）一起貼到下面。第一列的「餘額」會當成上期結餘。
      </p>
      <label class="field">
        <span class="field-label">貼在這裡</span>
        <textarea v-model="pasteText" class="input paste" rows="8" spellcheck="false" placeholder="用途	餘額	收入	支出	結算"></textarea>
      </label>

      <div v-if="ledger" class="preview" aria-live="polite">
        <template v-if="ledger.rows.length">
          <p class="preview-head">
            讀到 <strong>{{ ledger.rows.length }}</strong> 筆：上期結餘 {{ signedMoney(ledger.opening) }}、收入 {{ formatMoney(preview.income) }}、支出
            {{ formatMoney(preview.expense) }}，結餘 <strong class="num">{{ signedMoney(preview.balance) }}</strong>
          </p>
          <p v-if="ledger.closing !== null && ledger.closing === preview.balance && !ledger.problems.length" class="ok">
            跟試算表最後的結算一樣，每一列也都對得起來。
          </p>
        </template>
        <ul v-if="ledger.problems.length" class="problems" role="alert">
          <li v-for="p in ledger.problems" :key="p">{{ p }}</li>
        </ul>
      </div>

      <label v-if="list.length" class="check">
        <input v-model="replaceOld" type="checkbox" />
        先刪掉 {{ term }} 學年原本的 {{ list.length }} 筆，換成貼上的這份
      </label>
      <p v-if="pasteError" class="form-error" role="alert">{{ pasteError }}</p>

      <template #actions>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="importing" @click="pasteOpen = false">取消</button>
        <button :aria-busy="importing" type="submit" class="btn" :disabled="!canImport">{{ importing ? '匯入中…' : '匯入' }}</button>
      </template>
    </EditorDialog>

    <!-- 一筆 -->
    <EditorDialog :open="open" :title="editing ? '編輯這一筆' : '新增一筆'" :busy="busy" @close="open = false" @submit="submit">
      <fieldset class="field plain">
        <legend class="field-label">類型</legend>
        <div class="radio-row">
          <label class="check"><input v-model="form.kind" type="radio" value="income" />收入（+）</label>
          <label class="check"><input v-model="form.kind" type="radio" value="expense" />支出（−）</label>
          <label class="check"><input v-model="form.kind" type="radio" value="opening" />上期結餘</label>
        </div>
      </fieldset>
      <label class="field">
        <span class="field-label">用途</span>
        <input v-model="form.title" class="input" maxlength="100" placeholder="例如：飲料錢" required />
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">金額（元）</span>
          <input v-model="form.amount" class="input" inputmode="numeric" placeholder="1200" required />
        </label>
        <label class="field">
          <span class="field-label">日期（選填）</span>
          <input v-model="form.date" type="date" class="input" />
        </label>
      </div>
      <label class="field">
        <span class="field-label">備註（選填）</span>
        <input v-model="form.note" class="input" maxlength="300" placeholder="例如：收據編號、誰經手" />
      </label>
      <p v-if="!editing" class="hint">新的一筆會加在 {{ term }} 學年帳本的最後面。</p>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <template #actions>
        <button v-if="editing" type="button" class="btn btn--plain" :disabled="busy" @click="remove">刪除</button>
        <span class="spacer"></span>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="open = false">取消</button>
        <button :aria-busy="busy" type="submit" class="btn" :disabled="busy">{{ busy ? '儲存中…' : '儲存' }}</button>
      </template>
    </EditorDialog>
  </section>
</template>

<style scoped>
.intro {
  margin: 24px 0 0;
  color: var(--ink-2);
  font-size: 14px;
  line-height: 1.7;
}
.intro a {
  text-decoration: underline;
}
.term-chips {
  margin-top: 16px;
}
.spacer {
  flex: 1;
}
.amount {
  flex: none;
  font-family: var(--font-mono);
  font-weight: 700;
}
.amount.expense,
.amount.opening {
  font-weight: 500;
  color: var(--ink-2);
}
.plain {
  margin: 0;
  padding: 0;
  border: 0;
}
.hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
}
.paste {
  font-family: var(--font-mono);
  font-size: 13px;
  white-space: pre;
}
.preview {
  font-size: 14px;
  line-height: 1.7;
}
.preview-head,
.ok {
  margin: 0;
}
.ok {
  color: var(--ink-2);
}
.problems {
  margin: 4px 0 0;
  padding-left: 1.2em;
  color: var(--ink);
  font-weight: 600;
}
</style>
