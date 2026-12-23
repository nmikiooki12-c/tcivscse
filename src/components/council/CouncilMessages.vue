<script setup>
// 「想對科學會說的話」頁（/message，src/views/MessageView.vue）的內容：左邊寫留言（沒登入也可以先寫，要送出才登入）、右邊寫可以寫什麼和送出以後會怎樣；科幹以上下面多一個收件匣（還沒處理的在前面，可以標成處理完）。
import { computed, nextTick, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useAuth, signIn } from '@/stores/auth'
import GoogleMark from '@/components/GoogleMark.vue'
import { useControl } from '@/stores/content'
import { MSG_MAX, listCouncilMessages, sendCouncilMessage, setCouncilMessageStatus } from '@/stores/councilMessages'

const { state, isSignedIn, isOfficer } = useAuth()
const { control } = useControl() // 後台可以暫停收件
// 寫到一半的字留在這個分頁：登入、換頁回來都還在，送出就清掉
const DRAFT = 'cse-msg-draft'
const readDraft = () => {
  try {
    return sessionStorage.getItem(DRAFT) || ''
  } catch {
    return ''
  }
}
const text = ref(readDraft())
watch(text, (t) => {
  try {
    t ? sessionStorage.setItem(DRAFT, t) : sessionStorage.removeItem(DRAFT)
  } catch {
    /* 存不了就算了 */
  }
})
const anon = ref(false)
const busy = ref(false)
const sent = ref(false)
const err = ref('')

// 可以寫什麼：點一個，把要交代的幾件事帶進輸入框（已經寫了的字留著，接在後面）
const IDEAS = [
  { title: '想辦的活動', desc: '想辦什麼、什麼時候、大概多少人', lines: ['想辦的活動：', '時間：', '大概多少人：'] },
  { title: '辦過的活動', desc: '哪一場、哪裡可以更好', lines: ['哪一場：', '可以更好的地方：'] },
  { title: '科學會和科網', desc: '想要多什麼、哪裡不方便', lines: ['想要多什麼：', '不方便的地方：'] }
]
const box = ref(null)
async function use(idea) {
  const start = text.value.trim() ? text.value.trimEnd() + '\n\n' : ''
  const next = start + idea.lines.join('\n')
  if (next.length > MSG_MAX) return
  text.value = next
  sent.value = false
  await nextTick()
  // 游標放在第一個要填的地方
  const at = start.length + idea.lines[0].length
  box.value?.focus()
  box.value?.setSelectionRange(at, at)
}

async function send() {
  if (!text.value.trim() || busy.value) return
  if (!isSignedIn.value) return signIn()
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
      <form v-else class="form" @submit.prevent="send">
        <textarea
          ref="box"
          v-model="text"
          class="field"
          rows="5"
          :maxlength="MSG_MAX"
          aria-label="留言內容"
          placeholder="想說什麼，直接寫"
          @input="sent = false"
        ></textarea>
        <div class="row">
          <label class="anon">
            <input v-model="anon" type="checkbox" class="switch" />
            <span class="anon-text">
              <b>不具名</b>
              <small>{{ anon ? '科幹看不到你的名字' : isSignedIn ? `會顯示你的名字：${state.user?.displayName || '同學'}` : '會顯示你的名字' }}</small>
            </span>
          </label>
          <span class="count num">{{ text.length }}／{{ MSG_MAX }}</span>
          <button v-if="isSignedIn" :aria-busy="busy" type="submit" class="btn send" :disabled="busy || !text.trim()">{{ busy ? '送出中…' : '送出' }}</button>
          <!-- 還沒登入：可以先寫，寫好再登入，字會留著 -->
          <button v-else type="button" class="btn send" :disabled="!state.ready || state.busy" @click="signIn"><GoogleMark />{{ state.busy ? '登入中…' : '登入後送出' }}</button>
        </div>
        <p v-if="!isSignedIn" class="note">送出前要用學校帳號登入，寫到一半的字會留著。</p>
        <p v-if="!isSignedIn && state.error" class="bad" role="alert">{{ state.error }}</p>
        <p v-if="anon" class="note">為了防止有人亂留言，管理員還是查得到是哪個帳號。</p>
        <p v-if="sent" class="ok">收到了，謝謝你。</p>
        <p v-if="err" class="bad">{{ err }}</p>
      </form>
    </section>

    <!-- 不是科幹的人：右邊寫清楚可以寫什麼、送出以後會怎樣（直接寫在頁面上，不再放一張卡） -->
    <aside v-if="!isOfficer" class="guide">
      <section v-if="!control.messagesOff" aria-labelledby="msg-ideas">
        <h2 id="msg-ideas" class="guide-title">可以寫什麼</h2>
        <ul class="ideas">
          <li v-for="i in IDEAS" :key="i.title">
            <button type="button" class="idea" @click="use(i)">
              <b>{{ i.title }}</b><span>{{ i.desc }}</span>
            </button>
          </li>
        </ul>
        <p class="guide-note">點一個，要寫的項目會先幫你列好。</p>
      </section>
      <section aria-labelledby="msg-after">
        <h2 id="msg-after" class="guide-title">送出以後</h2>
        <dl class="facts">
          <div><dt>誰看得到</dt><dd>只有科幹，不會公開在網站上</dd></div>
          <div><dt>接下來</dt><dd>科幹收到通知，處理完會做記號</dd></div>
          <div><dt>想要回覆</dt><dd>這裡不會回覆，請在留言裡寫怎麼找你</dd></div>
        </dl>
      </section>
    </aside>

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
  gap: 32px;
}
.msg.has-inbox {
  gap: 16px;
}
@media (min-width: 900px) {
  .form .field {
    min-height: 236px;
  }
  .msg {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: 64px;
    align-items: start;
  }
  .msg.has-inbox {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}
/* 右邊的說明：標題＋細線分隔的列，不加框 */
.guide {
  display: grid;
  gap: 36px;
}
.guide-title {
  margin: 0 0 8px;
  font-size: 1.375rem;
  font-weight: 800;
}
.ideas,
.facts {
  margin: 0;
  padding: 0;
  list-style: none;
}
.idea,
.facts > div {
  display: grid;
  grid-template-columns: 7em minmax(0, 1fr);
  align-items: baseline;
  gap: 16px;
  width: 100%;
  min-height: 48px;
  padding: 12px 0;
  border: 0;
  border-top: 1px solid var(--line-strong);
}
.idea {
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: color 0.16s ease, transform 0.16s var(--ease-out);
}
.idea b,
.facts dt {
  font-weight: 800;
}
.idea span,
.facts dd {
  margin: 0;
  color: var(--ink-2);
}
.idea:active {
  transform: scale(0.98);
}
@media (hover: hover) and (pointer: fine) {
  .idea:hover b {
    color: var(--brand);
  }
}
.guide-note {
  margin: 8px 0 0;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.form {
  display: grid;
  gap: 12px;
}
.field {
  width: 100%;
  min-height: 150px;
  padding: 14px 18px;
  border: 0;
  border-radius: 22px;
  background: color-mix(in srgb, var(--well) 55%, transparent);
  box-shadow: var(--well-edge);
  color: var(--ink);
  font: inherit;
  line-height: 1.7;
  resize: vertical;
  transition: background-color 0.16s ease, box-shadow 0.16s ease;
}
.field:focus {
  outline: none;
  background: var(--surface);
  box-shadow: 0 0 0 2px var(--brand), 0 0 0 6px color-mix(in srgb, var(--brand) 18%, transparent);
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
  border: 0;
  border-radius: 999px;
  background: var(--clear);
  box-shadow: var(--clear-edge);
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
</style>
