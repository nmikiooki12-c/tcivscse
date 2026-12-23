<script setup>
// 老師帳號第一次登入時問「請問您是哪位老師？」（帳號不是 u＋數字開頭的學校帳號，見 src/utils/studentClass.js）。
// 名單：資訊科老師（教師團隊）在前，其他在資訊科六個班上課的老師在後（從課表整理，src/utils/teacherTimetable.js）。
// 選了之後首頁「今天」和我的帳號會照這位老師在資訊科班級的課表；權限跟學生一樣，不多給。
// 選「我不是老師」之後不再問；按關閉只是這次先不選，下次打開網站再問。之後都可以在「我的帳號」改。
import { computed, ref, shallowRef, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import { useAuth, setMyTeacher } from '@/stores/auth'
import { teacherChoices } from '@/utils/teacherTimetable'

const props = defineProps({
  /** 從我的帳號打開（改選）時為 true；沒傳就是第一次登入自動問 */
  open: { type: Boolean, default: undefined }
})
const emit = defineEmits(['close'])

const { state, isStaff } = useAuth()
const SKIP_KEY = 'cse-teacher-ask-later'
const later = ref(sessionStorage.getItem(SKIP_KEY) === '1')
const manual = computed(() => props.open !== undefined)
const show = computed(() =>
  manual.value ? props.open : isStaff.value && state.role != null && !state.teacher && !later.value
)

const timetable = shallowRef(null)
watch(
  show,
  async (v) => {
    if (v && !timetable.value) timetable.value = (await import('@/data/timetable.json')).default
    if (v) picked.value = state.teacher && state.teacher !== 'none' ? state.teacher : ''
  },
  { immediate: true }
)

const query = ref('')
const picked = ref('')
const groups = computed(() => {
  const { dept, others } = teacherChoices(timetable.value)
  const q = query.value.trim()
  const f = (list) => (q ? list.filter((t) => t.name.includes(q)) : list)
  return [
    { name: '資訊科老師', items: f(dept) },
    { name: '在資訊科班級上課的老師', items: f(others) }
  ].filter((g) => g.items.length)
})
const pickedInfo = computed(() => groups.value.flatMap((g) => g.items).find((t) => t.name === picked.value))

const busy = ref(false)
const error = ref('')
async function save(name) {
  if (!name) return (error.value = '請先選一位老師，或按「我不是老師」')
  busy.value = true
  error.value = ''
  try {
    await setMyTeacher(name)
    close()
  } catch (err) {
    console.error(err)
    error.value = err.code === 'permission-denied' ? '這個帳號不能設定老師身分。' : '沒有存成功，請再試一次。'
  } finally {
    busy.value = false
  }
}
function close() {
  if (manual.value) return emit('close')
  later.value = true
  sessionStorage.setItem(SKIP_KEY, '1')
}
</script>

<template>
  <AppSheet :open="show" kicker="老師帳號" title="請問您是哪位老師？" :busy="busy" @close="close" @submit="save(picked)">
    <p class="sheet-hint">
      選了之後，首頁「今天」會照您在資訊科班級的課表顯示。網站上的權限跟同學一樣，之後可以在「我的帳號」改。
    </p>
    <input v-model="query" class="input" type="search" placeholder="找名字，例如 林" aria-label="找名字" @keydown.enter.prevent />
    <div v-for="g in groups" :key="g.name" class="group">
      <p class="group-name">{{ g.name }}</p>
      <ul class="rows" role="radiogroup" :aria-label="g.name">
        <li v-for="t in g.items" :key="t.name">
          <button
            type="button"
            role="radio"
            class="row"
            :aria-checked="picked === t.name"
            @click="picked = t.name"
          >
            <span class="row-mark" aria-hidden="true"></span>
            <span class="row-title">{{ t.name }}</span>
            <span v-if="t.classes?.length" class="row-sub">{{ t.classes.join('、') }}</span>
          </button>
        </li>
      </ul>
    </div>
    <p v-if="!groups.length" class="sheet-hint">名單裡找不到「{{ query }}」。名單是從資訊科六個班的課表整理的。</p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <button type="button" class="linkish" :disabled="busy" @click="save('none')">我不是老師</button>
      <span class="spacer"></span>
      <button :aria-busy="busy" type="submit" class="btn" :disabled="busy || !picked">{{ busy ? '儲存中…' : pickedInfo ? `我是${pickedInfo.name}老師` : '確定' }}</button>
    </template>
  </AppSheet>
</template>

<style scoped>
.sheet-hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.group {
  display: grid;
}
.group-name {
  margin: 0;
  padding-bottom: 8px;
  border-bottom: 2px solid var(--ink);
  font-variant-numeric: tabular-nums;
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: var(--ink-3);
}
.rows {
  list-style: none;
  margin: 0;
  padding: 0;
}
.rows > li {
  border-bottom: 1px solid var(--line);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 50px;
  padding: 8px 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.row-title {
  font-weight: 600;
  transition: transform var(--dur-2) var(--ease-out);
}
.row-sub {
  margin-left: auto;
  font-size: 0.8125rem;
  color: var(--ink-3);
  text-align: right;
}
/* 選到的：跟全站勾選框同一個圓，填滿、勾號畫出來 */
.row-mark {
  flex: none;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--surface);
  box-shadow: 0 0 0 1.25px var(--ink-3), 0 3px 8px -2px rgb(38 28 74 / 0.24);
  transition: box-shadow var(--dur-1) var(--ease-out), background var(--dur-1) var(--ease-out);
}
.row-mark::after {
  content: '';
  width: 11px;
  height: 11px;
  background: var(--on-brand);
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 6.4 4.8 9 10 3.2' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 6.4 4.8 9 10 3.2' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / contain no-repeat;
  clip-path: inset(0 100% 0 0);
  transition: clip-path var(--dur-2) var(--ease-out);
}
.row[aria-checked='true'] .row-mark {
  background: var(--brand);
  box-shadow: var(--rim);
}
.row[aria-checked='true'] .row-mark::after {
  clip-path: inset(0 0 0 0);
}
.row[aria-checked='true'] .row-title {
  font-weight: 800;
}
@media (hover: hover) {
  .row:hover .row-title {
    transform: translateX(6px);
  }
}
.row:active {
  opacity: 0.6;
}
.linkish {
  padding: 6px 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.875rem;
  color: var(--ink-3);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.linkish:hover:not(:disabled) {
  color: var(--ink);
}
</style>
