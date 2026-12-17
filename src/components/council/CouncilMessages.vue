<script setup>
// 「想對科學會說的話」頁（/message，src/views/MessageView.vue）的內容：上面寫留言，科幹以上下面多一個收件匣（還沒處理的在前面，可以標成處理完）。
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuth } from '@/stores/auth'
import { useControl } from '@/stores/content'
import { MSG_MAX, listCouncilMessages, sendCouncilMessage, setCouncilMessageStatus } from '@/stores/councilMessages'

const { state, isSignedIn, isOfficer } = useAuth()
const { control } = useControl() // 後台可以暫停收件
const text = ref('')
const anon = ref(false)
const busy = ref(false)
const sent = ref(false)
const err = ref('')

async function send() {
  if (!text.value.trim() || busy.value) return
  busy.value = true
  err.value = ''
  try {
    await sendCouncilMessage({ text: text.value, anon: anon.value })
    text.value = ''
    sent.value = true
    if (isOfficer.value) load()
  } catch (e) {
    console.error(e)
    err.value = '沒送出去。同一個帳號 3 分鐘只能留一則，等一下再試。'
  } finally {
    busy.value = false
  }
}

// 科幹的收件匣
const list = ref([])
const loading = ref(false)
async function load() {
  loading.value = true
  try {
    list.value = await listCouncilMessages()
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}
watch(() => isOfficer.value && state.user?.uid, (ok) => ok && load(), { immediate: true })
const sorted = computed(() => [...list.value].sort((a, b) => (a.status === b.status ? 0 : a.status === 'open' ? -1 : 1)))
const openCount = computed(() => list.value.filter((m) => m.status === 'open').length)
async function toggle(m) {
  const next = m.status === 'open' ? 'done' : 'open'
  m.status = next
  await setCouncilMessageStatus(m.id, next).catch((e) => {
    console.error(e)
    m.status = next === 'open' ? 'done' : 'open'
  })
}
const when = (d) => (d ? `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '')
</script>

<template>
  <div class="msg glass glass-card">
    <p v-if="control.messagesOff" class="empty">科學會暫停收件中，之後會再開放。</p>
    <p v-else-if="!isSignedIn" class="empty">
      <RouterLink to="/login">登入學校帳號</RouterLink>之後就可以留言。
    </p>
    <form v-else class="form" @submit.prevent="send">
      <textarea v-model="text" class="field" rows="5" :maxlength="MSG_MAX" placeholder="想說什麼？" @input="sent = false"></textarea>
      <div class="row">
        <label class="check"><input v-model="anon" type="checkbox" /> 不具名</label>
        <span class="count num">{{ text.length }}／{{ MSG_MAX }}</span>
        <button :aria-busy="busy" type="submit" class="btn" :disabled="busy || !text.trim()">{{ busy ? '送出中…' : '送出' }}</button>
      </div>
      <p v-if="anon" class="note">科幹看不到你的名字。為了防止有人亂留言，管理員還是查得到是哪個帳號。</p>
      <p v-if="sent" class="ok">收到了，謝謝你。</p>
      <p v-if="err" class="bad">{{ err }}</p>
    </form>

    <template v-if="isOfficer">
      <div class="section-head inbox-head">
        <h3 class="section-title small">收到的留言</h3>
        <span class="head-note">{{ openCount ? `${openCount} 則還沒處理` : '都處理完了' }}・只有科幹看得到</span>
      </div>
      <p v-if="loading && !list.length" class="empty">讀取中…</p>
      <p v-else-if="!list.length" class="empty">還沒有人留言。</p>
      <ul v-else class="inbox">
        <li v-for="m in sorted" :key="m.id" :class="{ done: m.status === 'done' }">
          <p class="who">
            <b>{{ m.anon ? '不具名' : m.name || '同學' }}</b><span class="num">{{ when(m.createdAt) }}</span>
          </p>
          <p class="body">{{ m.text }}</p>
          <button type="button" class="linkish" @click="toggle(m)">{{ m.status === 'open' ? '標成處理完' : '改回沒處理' }}</button>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.msg {
  max-width: 640px;
}
.lead {
  margin: 0 0 16px;
  color: var(--ink-2);
}
.form {
  display: grid;
  gap: 10px;
}
.field {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  line-height: 1.7;
  resize: vertical;
}
.field:focus {
  outline: 2px solid var(--brand);
  outline-offset: 1px;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.9375rem;
}
.count {
  margin-left: auto;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.note,
.ok,
.bad {
  margin: 0;
  font-size: 0.875rem;
}
.note {
  color: var(--ink-3);
}
.ok {
  color: var(--activity);
}
.bad {
  color: var(--exam);
}
.inbox-head {
  margin-top: 40px;
}
.small {
  font-size: 1.125rem;
}
.inbox {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}
.inbox li {
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.inbox li.done {
  opacity: 0.5;
}
.who {
  display: flex;
  gap: 10px;
  margin: 0 0 4px;
  font-size: 0.875rem;
}
.who .num {
  color: var(--ink-3);
}
.body {
  margin: 0 0 6px;
  white-space: pre-wrap;
  line-height: 1.7;
}
.empty a {
  color: var(--brand);
  font-weight: 600;
}
</style>
