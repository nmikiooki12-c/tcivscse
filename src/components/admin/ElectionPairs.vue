<script setup>
// 選舉後台：登記審核、排號次、公布候選人
import { computed, reactive, ref, watch } from 'vue'
import { className, pairState, stamp } from '@/election/logic'
import CandidateCard from '@/components/election/CandidateCard.vue'

const props = defineProps({ d: Object, busy: Boolean, act: Function })
const e = computed(() => props.d.e)
const open = ref('')
const asking = reactive({ id: '', status: '', note: '' }) // 補件、退掉要寫原因
const card = (p) => ({ lead: { name: p.name, cls: p.cls, photo: p.photo }, vice: { name: p.viceName, cls: p.viceCls, photo: p.vicePhoto }, platform: p.platform })
const label = (p) => (p.viceName ? `${p.name}、${p.viceName}` : p.name)
const shown = computed(() => [...props.d.pairs].sort((a, b) => (a.status === 'out') - (b.status === 'out') || (a.no || 9) - (b.no || 9)))

function ask(p, status) {
  Object.assign(asking, { id: p.id, status, note: p.note || '' })
}
async function review(p, status, note = '') {
  const ok = { ok: '審核通過', fix: '已請他們補件', out: '已退掉', new: '改回待審' }[status]
  if (await props.act((a) => a.review(p, status, note), ok)) asking.id = ''
}

// 號次：先照登記時間排，可以上下移或隨機抽
const order = ref([])
const ready = computed(() => props.d.pairs.filter((p) => p.status === 'ok' && p.viceOk))
watch(
  ready,
  (list) => {
    const ids = list.map((p) => p.id)
    const kept = order.value.filter((id) => ids.includes(id))
    order.value = [...kept, ...ids.filter((id) => !kept.includes(id))]
  },
  { immediate: true }
)
const ordered = computed(() => order.value.map((id) => ready.value.find((p) => p.id === id)).filter(Boolean))
function move(i, step) {
  const a = [...order.value]
  ;[a[i], a[i + step]] = [a[i + step], a[i]]
  order.value = a
}
function draw() {
  const a = [...order.value]
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  order.value = a
}
const yesno = ref(true)
const left = computed(() => props.d.pairs.filter((p) => p.status !== 'ok' && p.status !== 'out').length)
function publish() {
  const list = ordered.value
  const text = list.map((p, i) => `${i + 1} 號　${label(p)}`).join('\n')
  if (!confirm(`公布這 ${list.length} 組？\n\n${text}\n\n公布後${e.value.audience === 'public' ? '所有人' : '登入的校內帳號'}都看得到姓名、照片和政見，登記的人也不能再改。${left.value ? `\n還有 ${left.value} 組沒審完，不會列進去。` : ''}`)) return
  props.act((a) => a.publishList(e.value, list, yesno.value, props.d.list), '候選人公布了')
}
function takeBack() {
  if (confirm('收回候選人名單？大家會暫時看不到，改好可以再公布。')) props.act((a) => a.unpublishList(), '名單收回了')
}
</script>

<template>
  <div>
    <p v-if="!shown.length" class="empty">{{ e.resultOut ? '登記資料已經刪掉了。' : '還沒有人登記。' }}</p>
    <ul v-else class="admin-list">
      <li v-for="p in shown" :key="p.id" class="pair">
        <div class="admin-item">
          <div class="admin-main">
            <p class="admin-title">{{ p.no && e.listOut ? `${p.no} 號　` : '' }}{{ label(p) }}</p>
            <p class="admin-meta num">{{ pairState(p).text }}・{{ className(p.cls) }} {{ p.id }}<template v-if="p.viceOk">、{{ className(p.viceCls) }} {{ p.vice }}</template>・{{ stamp(p.updatedAt) }} 更新</p>
            <p v-if="p.note" class="admin-meta">寫給他們的：{{ p.note }}</p>
          </div>
          <div class="admin-actions">
            <button type="button" class="btn btn--plain btn--sm" :aria-expanded="open === p.id" @click="open = open === p.id ? '' : p.id">{{ open === p.id ? '收起' : '看登記內容' }}</button>
            <button v-if="!e.listOut && p.viceOk && p.status === 'new'" type="button" class="btn btn--sm" :disabled="busy" @click="review(p, 'ok')">審核通過</button>
          </div>
        </div>
        <div v-if="open === p.id" class="detail">
          <CandidateCard v-bind="card(p)" full class="detail-card" />
          <div v-if="!e.listOut" class="detail-act">
            <button v-if="p.status !== 'fix'" type="button" class="btn btn--plain btn--sm" @click="ask(p, 'fix')">請他們補件</button>
            <button v-if="p.status !== 'out'" type="button" class="btn btn--plain btn--sm" @click="ask(p, 'out')">不列入候選人</button>
            <button v-if="p.status !== 'new'" type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="review(p, 'new')">改回待審</button>
          </div>
          <form v-if="asking.id === p.id" class="ask" @submit.prevent="review(p, asking.status, asking.note)">
            <label class="field">
              <span class="field-label">{{ asking.status === 'fix' ? '要補什麼' : '為什麼不列入' }}</span>
              <input v-model="asking.note" class="input" maxlength="300" />
              <span class="field-hint">他們在登記頁看得到這句。{{ asking.status === 'fix' ? '登記截止後，被請補件的這組還是可以改。' : '' }}</span>
            </label>
            <div class="admin-actions">
              <button type="submit" class="btn btn--sm" :disabled="busy || !asking.note.trim()">{{ asking.status === 'fix' ? '送出補件要求' : '確定不列入' }}</button>
              <button type="button" class="btn btn--plain btn--sm" @click="asking.id = ''">取消</button>
            </div>
          </form>
        </div>
      </li>
    </ul>

    <section v-if="e.listOut" class="pub">
      <h4>候選人已公布，共 {{ e.pairs }} 組</h4>
      <button v-if="!e.resultOut" type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="takeBack">收回名單</button>
      <p class="field-hint">開始回報票數後就不能收回，免得號次跟票數對不上。</p>
    </section>
    <section v-else-if="ordered.length" class="pub">
      <h4>號次</h4>
      <ol class="order">
        <li v-for="(p, i) in ordered" :key="p.id">
          <b class="order-no num">{{ i + 1 }}</b>
          <span class="order-name">{{ label(p) }}</span>
          <button type="button" class="btn btn--plain btn--sm" :disabled="i === 0" @click="move(i, -1)">往前</button>
          <button type="button" class="btn btn--plain btn--sm" :disabled="i === ordered.length - 1" @click="move(i, 1)">往後</button>
        </li>
      </ol>
      <div v-if="ordered.length === 1" class="field">
        <span class="field-label">只有一組，黑板怎麼記票</span>
        <div class="segmented" role="group" aria-label="只有一組時怎麼投">
          <button type="button" :aria-pressed="yesno" @click="yesno = true">同意／不同意</button>
          <button type="button" :aria-pressed="!yesno" @click="yesno = false">只記得票</button>
        </div>
      </div>
      <div class="admin-actions">
        <button type="button" class="btn" :disabled="busy" @click="publish">公布候選人名單</button>
        <button v-if="ordered.length > 1" type="button" class="btn btn--plain" @click="draw">隨機抽號次</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.pair {
  border-bottom: 1px solid var(--line);
}
.pair .admin-item {
  border-bottom: 0;
}
.detail {
  display: grid;
  gap: 18px;
  padding: 8px 0 24px;
}
.detail-card {
  max-width: 520px;
}
.detail-act {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ask {
  display: grid;
  gap: 12px;
  max-width: 520px;
}
.pub {
  display: grid;
  gap: 14px;
  justify-items: start;
  margin-top: 32px;
}
.pub h4 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 800;
}
.order {
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}
.order li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
}
.order-no {
  width: 1.6em;
  font-size: 1.75rem;
  line-height: 1;
}
.order-name {
  flex: 1;
  min-width: 0;
  font-weight: 700;
}
</style>
