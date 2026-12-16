<script setup>
// 後台「競賽成績」分頁：改 /awards 頁的工科技藝競賽、全國技能競賽、臺灣國際科展（content/awards）。
//   一列一個人；網站會自動照年份分組、排順序，上面的統計圖也自動重算。
// 「恢復預設」會刪掉資料庫裡的版本，回到 src/constants/competitions.js 的內容。
import { inject, reactive, ref, watch } from 'vue'
import ListEditor from './ListEditor.vue'
import { useAwards } from '@/stores/content'
import { saveContent, resetContent, errorMessage } from '@/stores/admin'
import { CRAFT_CATEGORIES, SKILL_CATEGORIES } from '@/constants/competitions'
import { AWARD_LIMITS, normRank } from '@/utils/awardsData'

const notify = inject('notify')
const { flat, custom, status } = useAwards()

const parts = [
  { key: 'craft', label: '工科技藝競賽' },
  { key: 'skills', label: '全國技能競賽' },
  { key: 'fair', label: '臺灣國際科展' }
]
const part = ref('craft')

const COLUMNS = {
  craft: [
    { key: 'year', label: '學年度', placeholder: '116', width: '76px', maxlength: 3 },
    { key: 'venue', label: '比賽地點', placeholder: '岡山農工', maxlength: 30 },
    { key: 'category', label: '職類', type: 'select', options: CRAFT_CATEGORIES.map((c) => ({ value: c, label: c })) },
    { key: 'name', label: '選手', maxlength: 20 },
    { key: 'rank', label: '名次', placeholder: '1', width: '76px', maxlength: 10 },
    { key: 'teacher', label: '指導老師', maxlength: 40 }
  ],
  skills: [
    { key: 'edition', label: '屆', placeholder: '57', width: '64px', maxlength: 3 },
    { key: 'year', label: '學年度', placeholder: '116', width: '76px', maxlength: 3 },
    {
      key: 'stage',
      label: '賽別',
      type: 'select',
      options: [
        { value: 'regional', label: '分區賽' },
        { value: 'national', label: '全國賽' }
      ]
    },
    { key: 'category', label: '職類', type: 'select', options: SKILL_CATEGORIES.map((c) => ({ value: c.id, label: c.name })) },
    { key: 'name', label: '選手', maxlength: 20 },
    { key: 'rank', label: '名次', placeholder: '1', width: '76px', maxlength: 10 },
    { key: 'teacher', label: '指導老師', maxlength: 40 }
  ],
  fair: [
    { key: 'year', label: '年（西元）', placeholder: '2028', width: '88px', maxlength: 4 },
    { key: 'group', label: '組別', placeholder: '工程 B 組', maxlength: 30 },
    { key: 'title', label: '作品題目', wide: true, maxlength: 200 },
    { key: 'names', label: '學生（用、分開）', maxlength: 80 },
    { key: 'teacher', label: '指導老師', maxlength: 40 },
    { key: 'rank', label: '獎項', placeholder: '四等獎', maxlength: 20 }
  ]
}

const copy = (rows) => rows.map((r) => ({ ...r, rank: r.rank === undefined ? '' : String(r.rank) }))
const draft = reactive({ craft: [], skills: [], fair: [] })
function fill() {
  draft.craft = copy(flat.value.craft)
  draft.skills = copy(flat.value.skills)
  draft.fair = copy(flat.value.fair)
}
const loaded = ref(false)
// 資料庫的內容到了就填進表單；之後只有儲存、恢復預設時才重新載入，避免打到一半被蓋掉
watch(
  status,
  (s) => {
    if (s !== 'loading' && !loaded.value) {
      fill()
      loaded.value = true
    }
  },
  { immediate: true }
)

const busy = ref(false)
const error = ref('')
const s = (v) => String(v ?? '').trim()
const int = (v) => (/^\d{1,4}$/.test(s(v)) ? Number(s(v)) : null)
const blankRow = (r) => Object.entries(r).every(([k, v]) => k === 'stage' || k === 'category' || !s(v))

function build() {
  return {
    craft: draft.craft.filter((r) => !blankRow(r)).map((r) => ({
      year: int(r.year), venue: s(r.venue), category: s(r.category), name: s(r.name), rank: normRank(r.rank), teacher: s(r.teacher)
    })),
    skills: draft.skills.filter((r) => !blankRow(r)).map((r) => ({
      edition: int(r.edition), year: int(r.year) ?? (int(r.edition) ? int(r.edition) + 59 : null), stage: r.stage === 'national' ? 'national' : 'regional',
      category: s(r.category), name: s(r.name), rank: normRank(r.rank), teacher: s(r.teacher)
    })),
    fair: draft.fair.filter((r) => !blankRow(r)).map((r) => ({
      year: int(r.year), group: s(r.group), title: s(r.title), names: s(r.names), teacher: s(r.teacher), rank: normRank(r.rank)
    }))
  }
}

function check({ craft, skills, fair }) {
  for (const [i, r] of craft.entries()) {
    if (!r.year || !r.name) return `工科技藝競賽第 ${i + 1} 列：學年度（數字）和選手都要填`
  }
  for (const [i, r] of skills.entries()) {
    if (!r.edition || !r.name) return `全國技能競賽第 ${i + 1} 列：屆（數字）和選手都要填`
  }
  for (const [i, r] of fair.entries()) {
    if (!r.year) return `臺灣國際科展第 ${i + 1} 列：年要填西元年（數字）`
  }
}

async function save() {
  const fields = build()
  error.value = check(fields) ?? ''
  if (error.value) return
  busy.value = true
  try {
    await saveContent('awards', fields)
    notify('已儲存，競賽成績頁和統計圖馬上會更新')
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}

async function reset() {
  if (!confirm('確定要恢復預設內容嗎？在後台改過的競賽成績會被刪掉。')) return
  busy.value = true
  try {
    await resetContent('awards')
    setTimeout(fill, 300)
    notify('已恢復預設內容')
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-label="競賽成績管理">
    <p class="intro">
      競賽成績頁的資料，一列一個人。新的成績加在最下面就好，網站會自動照年份排，最上面的統計圖也會自動重算。改完按「儲存」。
      <span class="state" :class="{ 'is-custom': custom }">{{ custom ? '已修改' : '預設內容' }}</span>
    </p>
    <p v-if="status === 'loading'" class="empty">載入中…</p>

    <form v-else @submit.prevent="save">
      <div class="segmented parts" role="tablist" aria-label="競賽">
        <button
          v-for="p in parts"
          :key="p.key"
          type="button"
          role="tab"
          :aria-selected="part === p.key"
          @click="part = p.key"
        >
          {{ p.label }}<span class="n num">{{ draft[p.key].length }}</span>
        </button>
      </div>

      <p class="hint">
        <template v-if="part === 'craft'">名次寫數字；沒有名次就寫官網上的字（例如「優勝」），或空著。</template>
        <template v-else-if="part === 'skills'">
          名次寫數字，或寫「佳作」「優勝」。網路安全、機器人系統整合是兩人一組：兩個人各寫一列，同一屆、同一賽別、同一個名次會自動合成一組。學年度空著就用屆數推算。
        </template>
        <template v-else>還沒比賽的寫「即將參展」，題目和學生可以先空著。</template>
      </p>

      <ListEditor
        :key="part"
        v-model="draft[part]"
        add-label="新增一列"
        :max="AWARD_LIMITS[part]"
        :columns="COLUMNS[part]"
      />

      <div class="actions">
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <button v-if="custom" type="button" class="btn btn--plain" :disabled="busy" @click="reset">恢復預設</button>
        <button :aria-busy="busy" class="btn" :disabled="busy">{{ busy ? '儲存中…' : '儲存競賽成績' }}</button>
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
.state {
  margin-left: 8px;
  color: var(--ink-3);
  font-family: var(--font-mono);
  font-size: 12px;
}
.state.is-custom {
  color: var(--ink);
}
.parts {
  margin-top: 24px;
}
.n {
  margin-left: 6px;
  color: var(--ink-3);
  font-size: 12px;
}
.hint {
  margin: 12px 0 4px;
  color: var(--ink-3);
  font-size: 13px;
  line-height: 1.6;
}
.actions {
  position: sticky;
  bottom: calc(var(--nav-space) + 12px);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
  padding: 12px 0;
  background: var(--bg);
  border-top: 1px solid var(--line);
}
.actions .form-error {
  margin: 0 auto 0 0;
}
</style>
