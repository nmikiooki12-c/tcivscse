<script setup>
import { reactive, ref, inject, watch } from 'vue'
import ListEditor from './ListEditor.vue'
import { useSiteContent, CONTENT_DEFAULTS } from '@/stores/content'
import { saveContent, resetContent, errorMessage } from '@/stores/admin'

// 網站內容：作息時間、常用連結、新生專區、資訊大樓、科系簡介。
// 每個區塊各自儲存；「恢復預設」會刪掉資料庫裡的版本，網站回到程式裡的預設內容。
const notify = inject('notify')
const { content, custom, status } = useSiteContent()

const clone = (v) => JSON.parse(JSON.stringify(v))

// 新生專區的步驟在資料庫裡存成扁平的 linkLabel、link（站內頁面 /calendar，或 https 網址）
const stepToRow = (s) => ({
  title: s.title ?? '',
  desc: s.desc ?? '',
  linkLabel: s.linkLabel ?? s.action?.label ?? '',
  link: s.link ?? s.action?.to ?? s.action?.href ?? ''
})

function toDraft(c) {
  return {
    bell: clone(c.bell.items).map((b) => ({ label: b.label, start: b.start, end: b.end, kind: b.kind ?? 'class', note: b.note ?? '' })),
    links: clone(c.links.items),
    steps: c.freshman.steps.map(stepToRow),
    faq: clone(c.freshman.faq),
    building: clone(c.building.items),
    lead: c.intro.lead,
    topics: clone(c.intro.topics),
    certificates: clone(c.intro.certificates),
    future: clone(c.intro.future)
  }
}

const draft = reactive(toDraft(CONTENT_DEFAULTS))
const loaded = ref(false)
// 資料庫的內容到了就填進表單；之後只有在儲存、恢復預設時才重新載入，避免打到一半被蓋掉
watch(
  status,
  (s) => {
    if (s !== 'loading' && !loaded.value) {
      Object.assign(draft, toDraft(content.value))
      loaded.value = true
    }
  },
  { immediate: true }
)
function reloadSection(keys) {
  const fresh = toDraft(content.value)
  for (const k of keys) draft[k] = fresh[k]
}

const busy = reactive({})
const errors = reactive({})
const trimRows = (rows) =>
  rows
    .map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])))
    .filter((r) => Object.values(r).some((v) => v && v !== 'class' && v !== 'other'))

// 每個區塊：存到哪個文件、從表單組出哪些欄位、怎麼檢查
const SECTIONS = {
  bell: {
    keys: ['bell'],
    build: () => ({ items: trimRows(draft.bell) }),
    check: ({ items }) => {
      if (!items.length) return '至少要有一段作息'
      for (const b of items) {
        if (!b.label) return '每一段都要有名稱，例如「第 1 節」'
        if (!/^\d{2}:\d{2}$/.test(b.start) || !/^\d{2}:\d{2}$/.test(b.end)) return `「${b.label}」的時間沒填完整`
        if (b.end <= b.start) return `「${b.label}」的結束時間要晚於開始時間`
      }
      for (let i = 1; i < items.length; i++) {
        if (items[i].start < items[i - 1].end) return `「${items[i].label}」和上一段的時間重疊了，順序要從早排到晚`
      }
    }
  },
  links: {
    keys: ['links'],
    build: () => ({ items: trimRows(draft.links) }),
    check: ({ items }) => {
      for (const l of items) {
        if (!l.label) return '每個連結都要有名稱'
        if (!/^https?:\/\/\S+$/.test(l.url)) return `「${l.label}」的網址要用 https:// 開頭`
      }
    }
  },
  freshman: {
    keys: ['steps', 'faq'],
    build: () => ({ steps: trimRows(draft.steps), faq: trimRows(draft.faq) }),
    check: ({ steps, faq }) => {
      for (const s of steps) {
        if (!s.title) return '每個步驟都要有標題'
        if (s.link && !/^\/[\w\-/#?=]*$/.test(s.link) && !/^https?:\/\/\S+$/.test(s.link)) {
          return `「${s.title}」的連結要是站內頁面（例如 /calendar）或 https:// 網址`
        }
        if (s.link && !s.linkLabel) return `「${s.title}」有連結，請填按鈕文字`
      }
      for (const f of faq) if (!f.q || !f.a) return '常見問題的問題和回答都要填'
    }
  },
  building: {
    keys: ['building'],
    build: () => ({ items: trimRows(draft.building) }),
    check: ({ items }) => {
      for (const f of items) if (!f.floor || !f.rooms) return '每一層都要填樓層和教室'
    }
  },
  intro: {
    keys: ['lead', 'topics', 'certificates', 'future'],
    build: () => ({
      lead: draft.lead.trim(),
      topics: trimRows(draft.topics),
      certificates: trimRows(draft.certificates),
      future: trimRows(draft.future)
    }),
    check: ({ lead, topics, certificates }) => {
      if (!lead) return '請填一句話的簡介'
      for (const t of topics) if (!t.title) return '「學什麼」每一項都要有標題'
      for (const c of certificates) if (!c.name) return '證照每一項都要有職類'
    }
  }
}

async function save(section) {
  const s = SECTIONS[section]
  const fields = s.build()
  const problem = s.check(fields)
  errors[section] = problem ?? ''
  if (problem) return
  busy[section] = true
  try {
    await saveContent(section, fields)
    notify('已儲存，網站馬上會更新')
  } catch (err) {
    errors[section] = errorMessage(err)
  } finally {
    busy[section] = false
  }
}

async function reset(section) {
  if (!confirm('確定要恢復預設內容嗎？在後台改過的內容會被刪掉。')) return
  busy[section] = true
  try {
    await resetContent(section)
    // 等監聽拿到刪除後的資料再重新載入表單
    setTimeout(() => reloadSection(SECTIONS[section].keys), 300)
    notify('已恢復預設內容')
  } catch (err) {
    errors[section] = errorMessage(err)
  } finally {
    busy[section] = false
  }
}

const KIND_OPTIONS = [
  { value: 'class', label: '上課' },
  { value: 'other', label: '其他' }
]
</script>

<template>
  <section aria-label="網站內容管理">
    <p class="intro">
      「更多」頁和首頁用到的內容。每個區塊改完各自按「儲存」，網站馬上更新；改壞了可以按「恢復預設」。
    </p>
    <p v-if="status === 'loading'" class="empty">載入中…</p>

    <template v-else>
      <!-- 作息時間 -->
      <form class="block" @submit.prevent="save('bell')">
        <div class="section-head">
          <h2 class="section-title">作息時間</h2>
          <span class="state" :class="{ 'is-custom': custom.bell }">{{ custom.bell ? '已修改' : '預設內容' }}</span>
        </div>
        <p class="hint">首頁的「現在第幾節」、「更多」頁的作息表、終端機的 <code>bell</code> 都會用。順序要從早排到晚。</p>
        <ListEditor
          v-model="draft.bell"
          add-label="新增一段"
          :columns="[
            { key: 'label', label: '名稱', placeholder: '第 1 節', width: 'minmax(80px, 1fr)' },
            { key: 'start', label: '開始', type: 'time' },
            { key: 'end', label: '結束', type: 'time' },
            { key: 'kind', label: '類型', type: 'select', options: KIND_OPTIONS, width: '88px' },
            { key: 'note', label: '備註（選填）', placeholder: '例如：輔導課，有選才要上' }
          ]"
        />
        <div class="actions">
          <p v-if="errors.bell" class="form-error" role="alert">{{ errors.bell }}</p>
          <button v-if="custom.bell" type="button" class="btn btn--plain" :disabled="busy.bell" @click="reset('bell')">恢復預設</button>
          <button class="btn" :disabled="busy.bell">{{ busy.bell ? '儲存中…' : '儲存作息時間' }}</button>
        </div>
      </form>

      <!-- 常用連結 -->
      <form class="block" @submit.prevent="save('links')">
        <div class="section-head">
          <h2 class="section-title">常用連結</h2>
          <span class="state" :class="{ 'is-custom': custom.links }">{{ custom.links ? '已修改' : '預設內容' }}</span>
        </div>
        <p class="hint">顯示在首頁、「更多」頁和頁尾。科學會 IG 在「行事曆」分頁的首頁設定。</p>
        <ListEditor
          v-model="draft.links"
          add-label="新增連結"
          :columns="[
            { key: 'label', label: '名稱', placeholder: '學校首頁', maxlength: 40 },
            { key: 'url', label: '網址', placeholder: 'https://', wide: true, maxlength: 500 }
          ]"
        />
        <div class="actions">
          <p v-if="errors.links" class="form-error" role="alert">{{ errors.links }}</p>
          <button v-if="custom.links" type="button" class="btn btn--plain" :disabled="busy.links" @click="reset('links')">恢復預設</button>
          <button class="btn" :disabled="busy.links">{{ busy.links ? '儲存中…' : '儲存常用連結' }}</button>
        </div>
      </form>

      <!-- 新生專區 -->
      <form class="block" @submit.prevent="save('freshman')">
        <div class="section-head">
          <h2 class="section-title">新生專區</h2>
          <span class="state" :class="{ 'is-custom': custom.freshman }">{{ custom.freshman ? '已修改' : '預設內容' }}</span>
        </div>
        <h3 class="mini">剛入學要做的事</h3>
        <ListEditor
          v-model="draft.steps"
          add-label="新增步驟"
          :columns="[
            { key: 'title', label: '標題', placeholder: '看一下行事曆' },
            { key: 'desc', label: '說明', wide: true, maxlength: 500 },
            { key: 'linkLabel', label: '按鈕文字（選填）', placeholder: '打開行事曆' },
            { key: 'link', label: '連到（選填）', placeholder: '/calendar 或 https://' }
          ]"
        />
        <h3 class="mini">常見問題</h3>
        <ListEditor
          v-model="draft.faq"
          add-label="新增問題"
          :columns="[
            { key: 'q', label: '問題', placeholder: '科服怎麼買？' },
            { key: 'a', label: '回答', wide: true, maxlength: 500 }
          ]"
        />
        <div class="actions">
          <p v-if="errors.freshman" class="form-error" role="alert">{{ errors.freshman }}</p>
          <button v-if="custom.freshman" type="button" class="btn btn--plain" :disabled="busy.freshman" @click="reset('freshman')">恢復預設</button>
          <button class="btn" :disabled="busy.freshman">{{ busy.freshman ? '儲存中…' : '儲存新生專區' }}</button>
        </div>
      </form>

      <!-- 資訊大樓 -->
      <form class="block" @submit.prevent="save('building')">
        <div class="section-head">
          <h2 class="section-title">資訊大樓</h2>
          <span class="state" :class="{ 'is-custom': custom.building }">{{ custom.building ? '已修改' : '預設內容' }}</span>
        </div>
        <p class="hint">由上到下排（4F 在最上面）。⚠ 預設內容是示範，請照實際位置修改。</p>
        <ListEditor
          v-model="draft.building"
          add-label="新增樓層"
          :columns="[
            { key: 'floor', label: '樓層', placeholder: '3F', maxlength: 10 },
            { key: 'rooms', label: '教室', placeholder: '電腦教室 A／B', wide: true },
            { key: 'note', label: '備註（選填）', placeholder: '放學後開放到 18:00', wide: true }
          ]"
        />
        <div class="actions">
          <p v-if="errors.building" class="form-error" role="alert">{{ errors.building }}</p>
          <button v-if="custom.building" type="button" class="btn btn--plain" :disabled="busy.building" @click="reset('building')">恢復預設</button>
          <button class="btn" :disabled="busy.building">{{ busy.building ? '儲存中…' : '儲存資訊大樓' }}</button>
        </div>
      </form>

      <!-- 科系簡介 -->
      <form class="block" @submit.prevent="save('intro')">
        <div class="section-head">
          <h2 class="section-title">科系簡介</h2>
          <span class="state" :class="{ 'is-custom': custom.intro }">{{ custom.intro ? '已修改' : '預設內容' }}</span>
        </div>
        <label class="field">
          <span class="field-label">一句話簡介</span>
          <input v-model="draft.lead" class="input" maxlength="500" />
        </label>
        <h3 class="mini">學什麼</h3>
        <ListEditor
          v-model="draft.topics"
          add-label="新增科目"
          :columns="[
            { key: 'title', label: '科目', placeholder: '程式設計' },
            { key: 'desc', label: '說明', wide: true, maxlength: 500 }
          ]"
        />
        <h3 class="mini">在校可以考的證照</h3>
        <ListEditor
          v-model="draft.certificates"
          add-label="新增證照"
          :columns="[
            { key: 'name', label: '職類', placeholder: '電腦硬體裝修' },
            { key: 'level', label: '級別', placeholder: '丙級', maxlength: 10 },
            { key: 'when', label: '大概什麼時候', placeholder: '高二' }
          ]"
        />
        <h3 class="mini">畢業以後</h3>
        <ListEditor
          v-model="draft.future"
          add-label="新增出路"
          :columns="[
            { key: 'title', label: '標題', placeholder: '升學' },
            { key: 'desc', label: '說明', wide: true, maxlength: 500 }
          ]"
        />
        <div class="actions">
          <p v-if="errors.intro" class="form-error" role="alert">{{ errors.intro }}</p>
          <button v-if="custom.intro" type="button" class="btn btn--plain" :disabled="busy.intro" @click="reset('intro')">恢復預設</button>
          <button class="btn" :disabled="busy.intro">{{ busy.intro ? '儲存中…' : '儲存科系簡介' }}</button>
        </div>
      </form>
    </template>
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
  margin-left: auto;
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
  margin: 20px 0 0;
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
  margin-top: 16px;
}
.actions .form-error {
  margin: 0 auto 0 0;
}
</style>
