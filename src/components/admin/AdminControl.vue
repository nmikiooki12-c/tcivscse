<script setup>
// 後台「網站開關」（只有管理員；規則 settings/control 也只讓 admin 改）：
//   維護模式：管理員以外的人只看到「維護中」（可以寫一句說明）
//   關閉頁面：勾起來的頁面一般人看到「暫時關閉」
//   想對科學會說的話：暫停收件（規則也擋）
// 改了按「儲存」才生效，大家的畫面會即時更新。
import { inject, reactive, ref, watch } from 'vue'
import { CONTROL_PAGES, useControl } from '@/stores/content'
import { errorMessage, saveControl } from '@/stores/admin'
import { formatFullDate } from '@/utils/date'

const notify = inject('notify')
const { control, status } = useControl()
const form = reactive({ maintenance: false, maintenanceNote: '', closedPages: [], messagesOff: false })
const dirty = ref(false)
const busy = ref(false)

// 還沒改的時候跟著資料庫走；改了就停住，等儲存
watch(
  control,
  (c) => {
    if (dirty.value) return
    Object.assign(form, { maintenance: c.maintenance, maintenanceNote: c.maintenanceNote, closedPages: [...c.closedPages], messagesOff: c.messagesOff })
  },
  { immediate: true }
)
const touch = () => (dirty.value = true)
function togglePage(k) {
  form.closedPages = form.closedPages.includes(k) ? form.closedPages.filter((x) => x !== k) : [...form.closedPages, k]
  touch()
}

async function save() {
  if (form.maintenance && !control.value.maintenance && !confirm('打開維護模式之後，管理員以外的人都只會看到「維護中」。確定嗎？')) return
  busy.value = true
  try {
    await saveControl(form)
    dirty.value = false
    notify('已儲存網站開關')
  } catch (e) {
    notify(errorMessage(e))
  } finally {
    busy.value = false
  }
}
function revert() {
  dirty.value = false
  const c = control.value
  Object.assign(form, { maintenance: c.maintenance, maintenanceNote: c.maintenanceNote, closedPages: [...c.closedPages], messagesOff: c.messagesOff })
}
const pad = (n) => String(n).padStart(2, '0')
const when = (d) => (d ? `${formatFullDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '')
</script>

<template>
  <div class="control">
    <p v-if="status === 'error'" class="empty">讀不到網站開關，重新整理再試一次。</p>

    <section class="block">
      <h3 class="block-title">維護模式</h3>
      <label class="switch-row">
        <input v-model="form.maintenance" type="checkbox" class="switch" @change="touch" />
        <span>
          <b>{{ form.maintenance ? '維護中' : '關閉' }}</b>
          <small>打開後，管理員以外的人都只看到「網站維護中」，管理員照常使用。</small>
        </span>
      </label>
      <label v-if="form.maintenance" class="field">
        <span class="field-label">給大家看的說明（選填）</span>
        <input v-model="form.maintenanceNote" class="input" maxlength="200" placeholder="例如：今晚 10 點前會修好" @input="touch" />
      </label>
    </section>

    <section class="block">
      <h3 class="block-title">頁面</h3>
      <p class="hint">關掉的頁面，一般人點進去只看到「這頁暫時關閉」。</p>
      <ul class="pages">
        <li v-for="p in CONTROL_PAGES" :key="p.key">
          <label class="switch-row">
            <input type="checkbox" class="switch" :checked="!form.closedPages.includes(p.key)" @change="togglePage(p.key)" />
            <span>
              <b>{{ p.label }}</b>
              <small>{{ form.closedPages.includes(p.key) ? '已關閉' : '開放中' }}</small>
            </span>
          </label>
        </li>
      </ul>
    </section>

    <section class="block">
      <h3 class="block-title">收件</h3>
      <label class="switch-row">
        <input type="checkbox" class="switch" :checked="!form.messagesOff" @change="(form.messagesOff = !form.messagesOff), touch()" />
        <span>
          <b>想對科學會說的話</b>
          <small>{{ form.messagesOff ? '暫停收件：頁面會寫「暫停收件中」，也送不出去' : '開放留言' }}</small>
        </span>
      </label>
    </section>

    <div class="actions">
      <button type="button" class="btn" :aria-busy="busy" :disabled="busy || !dirty" @click="save">{{ busy ? '儲存中…' : '儲存' }}</button>
      <button v-if="dirty" type="button" class="btn btn--plain" :disabled="busy" @click="revert">取消修改</button>
      <span v-if="control.updatedAt && !dirty" class="hint num">上次更新 {{ when(control.updatedAt) }}</span>
    </div>
  </div>
</template>

<style scoped>
.block {
  padding: 18px 0;
  border-bottom: 1px solid var(--line);
}
.block:first-child {
  padding-top: 0;
}
.block-title {
  margin: 0 0 10px;
  font-size: 0.9375rem;
  font-weight: 700;
}
.hint {
  margin: -4px 0 10px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.pages {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 4px 24px;
}
.switch-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 48px;
  cursor: pointer;
}
.switch-row span {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}
.switch-row b {
  font-size: 0.9375rem;
}
.switch-row small {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
/* 開關：一個膠囊，打開時紫色、圓點滑到右邊 */
.switch {
  appearance: none;
  flex: none;
  position: relative;
  width: 40px;
  height: 24px;
  margin: 0;
  border-radius: 999px;
  background: var(--line-strong);
  cursor: pointer;
  transition: background var(--dur-1) ease;
}
.switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
  transition: transform 0.2s var(--ease-out);
}
.switch:checked {
  background: var(--brand);
}
.switch:checked::after {
  transform: translateX(16px);
}
.switch:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}
.field {
  margin-top: 8px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding-top: 18px;
}
.actions .hint {
  margin: 0;
}
</style>
