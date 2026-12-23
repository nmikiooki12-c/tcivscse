<script setup>
// 「想對科學會說的話」頁（/message，src/views/MessageView.vue）的內容：上面寫留言，科幹以上下面多一個收件匣（還沒處理的在前面，可以標成處理完）。
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useAuth, signIn } from '@/stores/auth'
import GoogleMark from '@/components/GoogleMark.vue'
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
const show = ref('open')
const shown = computed(() => list.value.filter((m) => (show.value === 'open' ? m.status === 'open' : m.status !== 'open')))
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
  <div class="msg" :class="{ 'has-inbox': isOfficer }">
    <section class="glass gcard" aria-labelledby="msg-write">
      <div class="gcard-head">
        <h2 id="msg-write" class="gcard-title">寫留言</h2>
        <span class="gcard-note">最多 {{ MSG_MAX }} 字</span>
      </div>
      <p v-if="control.messagesOff" class="empty">科學會暫停收件中，之後會再開放。</p>
      <!-- 沒登入：直接給登入按鈕（跟功能回報一樣），不用再跳去登入頁找 -->
      <div v-else-if="!isSignedIn" class="signin-ask">
        <p class="empty">用學校帳號登入，就可以直接留言給科學會。</p>
        <button class="btn" type="button" :disabled="!state.ready || state.busy" @click="signIn"><GoogleMark />用學校帳號登入</button>
      </div>
      <form v-else class="form" @submit.prevent="send">
        <textarea
          v-model="text"
          class="field"
          rows="5"
          :maxlength="MSG_MAX"
          aria-label="留言內容"
          placeholder="想說什麼？活動建議、想辦的事、哪裡可以更好都可以"
          @input="sent = false"
        ></textarea>
        <div class="row">
          <label class="anon">
            <input v-model="anon" type="checkbox" class="switch" />
            <span class="anon-text">
              <b>不具名</b>
              <small>{{ anon ? '科幹看不到你的名字' : `會顯示你的名字：${state.user?.displayName || '同學'}` }}</small>
            </span>
          </label>
          <span class="count num">{{ text.length }}／{{ MSG_MAX }}</span>
          <button :aria-busy="busy" type="submit" class="btn send" :disabled="busy || !text.trim()">{{ busy ? '送出中…' : '送出' }}</button>
        </div>
        <p v-if="anon" class="note">為了防止有人亂留言，管理員還是查得到是哪個帳號。</p>
        <p v-if="sent" class="ok">收到了，謝謝你。</p>
        <p v-if="err" class="bad">{{ err }}</p>
      </form>
    </section>

    <section v-if="isOfficer" class="glass gcard" aria-labelledby="msg-inbox">
      <div class="gcard-head">
        <h2 id="msg-inbox" class="gcard-title">收到的留言</h2>
        <span class="gcard-note">{{ openCount ? `${openCount} 則還沒處理` : '都處理完了' }}</span>
      </div>
      <div class="inbox-bar">
        <span class="only"><AppIcon name="shield" :size="14" />只有科幹看得到</span>
        <div class="segmented" role="tablist" aria-label="篩選留言">
          <button role="tab" :aria-selected="show === 'open'" @click="show = 'open'">還沒處理</button>
          <button role="tab" :aria-selected="show === 'done'" @click="show = 'done'">處理完</button>
        </div>
      </div>
      <p v-if="loading && !list.length" class="empty">讀取中…</p>
      <p v-else-if="!shown.length" class="empty">{{ list.length ? (show === 'open' ? '都處理完了。' : '還沒有處理完的留言。') : '還沒有人留言。' }}</p>
      <TransitionGroup v-else tag="ul" name="inbox" class="inbox">
        <li v-for="m in shown" :key="m.id">
          <p class="who">
            <b>{{ m.anon ? '不具名' : m.name || '同學' }}</b><span class="num">{{ when(m.createdAt) }}</span>
          </p>
          <p class="body">{{ m.text }}</p>
          <button type="button" class="mini-btn" @click="toggle(m)">{{ m.status === 'open' ? '標成處理完' : '改回沒處理' }}</button>
        </li>
      </TransitionGroup>
    </section>
  </div>
</template>

<style scoped>
.msg {
  display: grid;
  gap: 16px;
  max-width: 680px;
}
@media (min-width: 900px) {
  .msg.has-inbox {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    max-width: none;
  }
}
.form {
  display: grid;
  gap: 12px;
}
.field {
  width: 100%;
  min-height: 136px;
  padding: 14px 16px;
  border: 1px solid var(--line-strong);
  border-radius: 20px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  line-height: 1.7;
  resize: vertical;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
.field:focus {
  outline: none;
  border-color: var(--brand);
  box-shadow: 0 0 0 4px var(--brand-soft);
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.anon {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}
.anon-text {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}
.anon-text b {
  font-size: 0.9375rem;
}
.anon-text small {
  font-size: 0.75rem;
  color: var(--ink-3);
}
.count {
  margin-left: auto;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.send {
  min-width: 88px;
}
.send:disabled {
  background: var(--brand-soft);
  color: color-mix(in srgb, var(--brand) 45%, transparent);
  box-shadow: none;
}
@media (max-width: 899.98px) {
  .send {
    order: 3;
  }
  .count {
    order: 2;
  }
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
.inbox-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}
.only {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--brand);
}
.inbox {
  margin: 0;
  padding: 0;
  list-style: none;
}
.inbox li {
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.who {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin: 0 0 4px;
  font-size: 0.875rem;
}
.who .num {
  color: var(--ink-3);
}
.body {
  margin: 0 0 10px;
  white-space: pre-wrap;
  line-height: 1.7;
}
.mini-btn {
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid var(--line-strong);
  border-radius: 18px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.16s var(--ease-out), border-color 0.16s ease;
}
.mini-btn:active {
  transform: scale(0.96);
}
@media (hover: hover) and (pointer: fine) {
  .mini-btn:hover {
    border-color: var(--brand);
    color: var(--brand);
  }
}
.inbox-enter-active,
.inbox-leave-active {
  transition: opacity 0.2s ease, transform 0.25s var(--ease-out);
}
.inbox-enter-from,
.inbox-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
.empty a {
  color: var(--brand);
  font-weight: 600;
}
.signin-ask {
  display: grid;
  justify-items: start;
  gap: 14px;
}
</style>
