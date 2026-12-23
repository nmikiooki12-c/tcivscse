<script setup>
// 通知（只有 admin）：發給誰、什麼類型，大家右上角的鈴鐺會出現。
// 對象：全部／班級（發送時換成那班登入過的每個人）／老師／科幹／管理員／指定的人。
// 新公告不用在這裡發，鈴鐺會自動列出來。
import { computed, inject, onMounted, reactive, ref } from 'vue'
import { listAllUsers, listNotifications, sendNotification, deleteNotification, errorMessage } from '@/stores/admin'
import { classOfUser, isStaffEmail } from '@/utils/studentClass'
import { NOTIF_KINDS, KIND_LABEL } from '@/constants/notifications'

const notify = inject('notify')
const CLASS_ORDER = ['資訊一甲', '資訊一乙', '資訊二甲', '資訊二乙', '資訊三甲', '資訊三乙']
const TARGETS = [
  { id: 'all', label: '全部' },
  { id: 'class', label: '班級' },
  { id: 'staff', label: '老師' },
  { id: 'officer', label: '科幹' },
  { id: 'admin', label: '管理員' },
  { id: 'people', label: '指定的人' }
]

const people = ref([])
const sent = ref([])
const loading = ref(true)
const loadError = ref('')
async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const [list, ns] = await Promise.all([listAllUsers(), listNotifications()])
    people.value = list.map((u) => ({ ...u, cls: isStaffEmail(u.email) ? '' : classOfUser(u.email, u.classCode)?.name ?? '' }))
    sent.value = ns
  } catch (err) {
    loadError.value = errorMessage(err)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const form = reactive({ title: '', body: '', kind: 'notice', link: '', target: 'all', classes: [], picked: [] })
const search = ref('')
const classCounts = computed(() => Object.fromEntries(CLASS_ORDER.map((c) => [c, people.value.filter((p) => p.cls === c).length])))
const found = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return []
  return people.value
    .filter((p) => !form.picked.includes(p.uid) && (p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)))
    .slice(0, 8)
})
const pickedPeople = computed(() => form.picked.map((uid) => people.value.find((p) => p.uid === uid)).filter(Boolean))

const audience = computed(() => {
  switch (form.target) {
    case 'all':
      return { aud: ['all'], label: '全部' }
    case 'staff':
      return { aud: ['staff'], label: '老師' }
    case 'officer':
      return { aud: ['role:officer', 'role:admin'], label: '科幹' }
    case 'admin':
      return { aud: ['role:admin'], label: '管理員' }
    case 'class': {
      const uids = people.value.filter((p) => form.classes.includes(p.cls)).map((p) => `u:${p.uid}`)
      return { aud: uids, label: form.classes.join('、') }
    }
    default:
      return { aud: form.picked.map((uid) => `u:${uid}`), label: pickedPeople.value.map((p) => p.displayName).join('、') }
  }
})
const linkOk = computed(() => !form.link.trim() || /^\/[A-Za-z0-9/_?=&#%.-]*$/.test(form.link.trim()))
const canSend = computed(() => form.title.trim() && audience.value.aud.length && audience.value.aud.length <= 300 && linkOk.value)

const busy = ref(false)
const error = ref('')
async function send() {
  if (!canSend.value) return
  const who = form.target === 'all' ? '所有人' : `${audience.value.label}（${audience.value.aud.length} 個對象）`
  if (!confirm(`要把「${form.title.trim()}」發給${who}嗎？發出去就不能改。`)) return
  busy.value = true
  error.value = ''
  try {
    await sendNotification({ ...form, aud: audience.value.aud, audLabel: audience.value.label })
    notify('通知發出去了')
    Object.assign(form, { title: '', body: '', link: '', classes: [], picked: [] })
    sent.value = await listNotifications()
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
async function remove(n) {
  if (!confirm(`刪掉「${n.title}」？大家的鈴鐺裡也會不見。`)) return
  try {
    await deleteNotification(n.id, n.title)
    sent.value = sent.value.filter((x) => x.id !== n.id)
    notify('刪掉了')
  } catch (err) {
    notify(errorMessage(err))
  }
}
const when = (d) => (d ? `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '')
</script>

<template>
  <section>
    <p class="muted lead">發通知給大家：會出現在鈴鐺（手機右上角、電腦側欄下方），看過可以標已讀。開了手機通知的人，手機也會在 10 到 20 分鐘內跳出來（早上 7 點到晚上 11 點）。新公告不用在這裡發，鈴鐺和手機都會自動通知。</p>

    <form class="admin-form" @submit.prevent="send">
      <div class="field">
        <label class="field-label" for="nf-title">標題</label>
        <input id="nf-title" v-model="form.title" class="input" maxlength="60" placeholder="例如 明天第 5 節改到資訊大樓 3 樓" />
      </div>
      <div class="field">
        <label class="field-label" for="nf-body">內容（可空）</label>
        <textarea id="nf-body" v-model="form.body" class="input" rows="3" maxlength="500"></textarea>
      </div>
      <div class="field">
        <span class="field-label">類型</span>
        <div class="chips" role="radiogroup" aria-label="類型">
          <button v-for="k in NOTIF_KINDS" :key="k.id" type="button" role="radio" class="chip" :aria-checked="form.kind === k.id" :aria-pressed="form.kind === k.id" @click="form.kind = k.id">{{ k.label }}</button>
        </div>
      </div>
      <div class="field">
        <span class="field-label">發給誰</span>
        <div class="chips" role="radiogroup" aria-label="發給誰">
          <button v-for="t in TARGETS" :key="t.id" type="button" role="radio" class="chip" :aria-checked="form.target === t.id" :aria-pressed="form.target === t.id" @click="form.target = t.id">{{ t.label }}</button>
        </div>
      </div>
      <div v-if="form.target === 'class'" class="field">
        <span class="field-label">哪幾班（發送時換成那班登入過的人，之後才登入的收不到）</span>
        <div class="checks">
          <label v-for="c in CLASS_ORDER" :key="c" class="check">
            <input v-model="form.classes" type="checkbox" :value="c" />{{ c }}<span class="muted num">{{ classCounts[c] }} 人</span>
          </label>
        </div>
      </div>
      <div v-if="form.target === 'people'" class="field">
        <label class="field-label" for="nf-who">找人（名字或 email）</label>
        <input id="nf-who" v-model="search" class="input" type="search" autocomplete="off" />
        <ul v-if="found.length" class="found">
          <li v-for="p in found" :key="p.uid">
            <button type="button" class="found-row" @click="form.picked.push(p.uid); search = ''">
              <b>{{ p.displayName }}</b><span class="muted">{{ p.email }}</span>
            </button>
          </li>
        </ul>
        <p v-if="pickedPeople.length" class="picked">
          <button v-for="p in pickedPeople" :key="p.uid" type="button" class="chip" :aria-label="`拿掉 ${p.displayName}`" @click="form.picked = form.picked.filter((x) => x !== p.uid)">{{ p.displayName }} ×</button>
        </p>
      </div>
      <div class="field">
        <label class="field-label" for="nf-link">點了要去哪一頁（可空，站內網址，例如 /calendar）</label>
        <input id="nf-link" v-model="form.link" class="input" placeholder="/news" />
        <p v-if="!linkOk" class="field-hint">只能填站內網址，用 / 開頭。</p>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="send-row">
        <span class="muted">{{ audience.aud.length ? `對象：${audience.label || '—'}` : '還沒選對象' }}</span>
        <button :aria-busy="busy" type="submit" class="btn" :disabled="busy || !canSend">{{ busy ? '發送中…' : '發送' }}</button>
      </div>
    </form>

    <h3 class="sub">發過的</h3>
    <p v-if="loadError" class="form-error" role="alert">{{ loadError }}</p>
    <p v-else-if="loading" class="empty">載入中…</p>
    <p v-else-if="!sent.length" class="empty">還沒發過通知</p>
    <ul v-else class="admin-list">
      <li v-for="n in sent" :key="n.id" class="admin-item">
        <div class="admin-main">
          <p class="admin-meta">{{ when(n.createdAt) }}・{{ KIND_LABEL[n.kind] }}・給 {{ n.audLabel || `${n.count} 個對象` }}{{ n.pushed === null ? '' : `・手機推播 ${n.pushed} 台` }}</p>
          <p class="n-title">{{ n.title }}</p>
          <p v-if="n.body" class="admin-meta">{{ n.body }}</p>
        </div>
        <button class="btn btn--plain btn--sm" type="button" @click="remove(n)">刪除</button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.lead {
  margin-bottom: 16px;
}
.admin-form {
  display: grid;
  gap: 16px;
  max-width: 640px;
}
.checks {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 20px;
}
.check .muted {
  margin-left: 4px;
  font-size: 0.8125rem;
}
.found {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line);
}
.found li {
  border-bottom: 1px solid var(--line);
}
.found-row {
  display: flex;
  gap: 10px;
  width: 100%;
  padding: 10px 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
}
.picked {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
}
.send-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.sub {
  margin: 36px 0 8px;
  font-size: 1rem;
  font-weight: 800;
}
.n-title {
  margin: 4px 0;
  font-weight: 700;
}
</style>
