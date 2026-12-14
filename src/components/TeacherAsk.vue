<script setup>
// 老師帳號第一次登入時問「請問您是哪位老師？」（帳號不是 u＋數字開頭的學校帳號，見 src/utils/studentClass.js）。
// 名單：資訊科老師（教師團隊）在前，其他在資訊科六個班上課的老師在後（從課表整理，src/utils/teacherTimetable.js）。
// 選了之後首頁「今天」和我的帳號會照這位老師在資訊科班級的課表；權限跟學生一樣，不多給。
// 選「我不是老師」之後不再問；按關閉只是這次先不選，下次打開網站再問。之後都可以在「我的帳號」改。
import { computed, ref, shallowRef, watch } from 'vue'
import EditorDialog from '@/components/admin/EditorDialog.vue'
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
  <EditorDialog :open="show" title="請問您是哪位老師？" :busy="busy" @close="close" @submit="save(picked)">
    <p class="field-hint">
      選了之後，首頁「今天」會照您在資訊科班級的課表顯示。網站上的權限跟同學一樣，之後可以在「我的帳號」改。
    </p>
    <div class="field">
      <label class="field-label" for="teacher-search">找名字</label>
      <input id="teacher-search" v-model="query" class="input" type="search" placeholder="例如 林" @keydown.enter.prevent />
    </div>
    <div v-for="g in groups" :key="g.name" class="choice-group">
      <p class="choice-name">{{ g.name }}</p>
      <div class="choice-list" role="radiogroup" :aria-label="g.name">
        <button
          v-for="t in g.items"
          :key="t.name"
          type="button"
          role="radio"
          class="chip choice"
          :aria-checked="picked === t.name"
          @click="picked = t.name"
        >
          {{ t.name }}
        </button>
      </div>
    </div>
    <p v-if="!groups.length" class="field-hint">名單裡找不到「{{ query }}」。名單是從資訊科六個班的課表整理的。</p>
    <p v-if="pickedInfo" class="picked-note">
      {{ pickedInfo.name }}<template v-if="pickedInfo.classes.length">・這學期在{{ pickedInfo.classes.join('、') }}有課</template>
    </p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <button type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="save('none')">我不是老師</button>
      <span class="spacer"></span>
      <button type="submit" class="btn" :disabled="busy || !picked">{{ busy ? '儲存中…' : '確定' }}</button>
    </template>
  </EditorDialog>
</template>

<style scoped>
.choice-group {
  display: grid;
  gap: 6px;
}
.choice-name {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink-3);
}
.choice-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.choice[aria-checked='true'] {
  background: var(--ink);
  color: var(--bg);
  border-color: var(--ink);
}
.picked-note {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
</style>
