<script setup>
// /election/report：班長回報自己班的票數（科學會在後台指定誰可以回報哪一班）。
// 數字一打，旁邊就畫出正字，可以直接跟黑板比；加起來對不上就送不出去（規則也會擋）。
import { computed, reactive, ref } from 'vue'
import PageHero from '@/components/PageHero.vue'
import GoogleMark from '@/components/GoogleMark.vue'
import TallyMarks from '@/components/election/TallyMarks.vue'
import DemoBar from '@/components/election/DemoBar.vue'
import { signIn, useAuth } from '@/stores/auth'
import { compressPhoto } from '@/utils/imageDocs'
import { explain, fakePhoto, isDemo, me, now, onSwitch, useElection } from '@/election/store'
import { className, countProblem, hm, isReporting, lastDay, mdw, options, stamp, sum } from '@/election/logic'

const { state } = useAuth()
const e = ref(null)
const cls = ref('')
const report = ref(null)
const list = ref([])
const editing = ref(false)
const status = ref('loading')
const error = ref('')
const busy = ref('')
const photos = ref([])
const form = reactive({ size: '', cast: '', invalid: '', votes: [], note: '' })

let run = 0
async function load() {
  const id = ++run
  status.value = 'loading'
  error.value = ''
  try {
    const api = await useElection()
    const el = await api.election()
    const mine = el && me.value ? await api.myReport() : { cls: '', report: null }
    const pub = el?.listOut && me.value ? await api.published({ ...el, briefOut: false, resultOut: false }) : { list: [] }
    if (id !== run) return
    e.value = el
    cls.value = mine.cls
    report.value = mine.report
    list.value = pub.list
    editing.value = false
    if (el?.listOut) fill(mine.report)
    status.value = 'ready'
  } catch (err) {
    if (id !== run) return
    error.value = explain(err)
    status.value = 'error'
  }
}
load()
onSwitch(load)

function fill(r) {
  photos.value = []
  Object.assign(form, { size: r?.size ?? '', cast: r?.cast ?? '', invalid: r?.invalid ?? '', note: r?.note ?? '', votes: options(e.value).map((_, i) => r?.votes[i] ?? '') })
}
const int = (v) => (/^\d{1,3}$/.test(String(v).trim()) ? Number(v) : NaN)
const count = computed(() => ({ size: int(form.size), cast: int(form.cast), invalid: int(form.invalid), votes: form.votes.map(int), note: form.note }))
const labels = computed(() => (e.value ? options(e.value) : []))
const names = (i) => {
  const c = e.value.yesno ? null : list.value[i]
  return c ? `${c.lead.name}、${c.vice.name}` : ''
}
const added = computed(() => sum(count.value.votes) + (count.value.invalid || 0))
const filled = computed(() => [count.value.cast, count.value.invalid, ...count.value.votes].every(Number.isInteger))
const problem = computed(() => countProblem(count.value, labels.value.length))
const canSend = computed(() => !!e.value && (isReporting(e.value, now.value) || report.value?.status === 'back') && report.value?.status !== 'ok' && !e.value.resultOut)
const showForm = computed(() => canSend.value && (!report.value || editing.value || report.value.status === 'back'))

const picker = ref(null)
async function onPick(ev) {
  const files = [...(ev.target.files ?? [])].slice(0, 3 - photos.value.length)
  ev.target.value = ''
  error.value = ''
  busy.value = 'photo'
  try {
    for (const f of files) photos.value.push(await compressPhoto(f))
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = ''
  }
}
const tried = ref(false)
async function send() {
  tried.value = true
  if (problem.value || !photos.value.length || busy.value) return
  busy.value = 'send'
  error.value = ''
  try {
    await (await useElection()).sendReport(cls.value, report.value, count.value, photos.value)
    tried.value = false
    await load()
  } catch (err) {
    error.value = explain(err)
  } finally {
    busy.value = ''
  }
}
const STATUS = { sent: '送出了，等科學會核對', ok: '核對完成，不用再做什麼', back: '科學會退回來，請改好再送一次' }
</script>

<template>
  <main class="page">
    <PageHero title="回報票數">
      <p v-if="cls && showForm" class="hero-lead">{{ className(cls) }}。黑板先不要擦，拍完照、數字對上再送出。</p>
    </PageHero>
    <div class="sheet">
      <DemoBar />
      <p v-if="status === 'loading'" class="empty">載入中…</p>
      <p v-else-if="status === 'error'" class="empty">{{ error }}</p>
      <section v-else-if="!me" class="glass gcard">
        <div class="gcard-head"><h2 class="gcard-title">先登入</h2></div>
        <p class="lead">用科學會登記好的那個學校帳號登入。</p>
        <button type="button" class="btn" :disabled="state.busy" @click="signIn"><GoogleMark />用學校帳號登入</button>
      </section>
      <section v-else-if="!cls || !e?.listOut" class="glass gcard">
        <p class="lead">{{ cls ? '候選人還沒公布，投票那天再來。' : `你的帳號（${me.acct}）沒有負責回報的班級。如果應該是你，請跟科學會說。` }}</p>
        <RouterLink :to="{ path: '/council', query: { tab: 'election' } }" class="btn btn--plain">回選舉專區</RouterLink>
      </section>

      <template v-else>
        <section v-if="report" class="state">
          <h2 class="state-line">{{ STATUS[report.status] }}</h2>
          <p v-if="report.reply" class="state-note">科學會說：{{ report.reply }}</p>
          <p class="state-note num">第 {{ report.ver }} 次送出，{{ stamp(report.at) }}</p>
        </section>
        <p v-else-if="!canSend" class="empty num">{{ now < e.reportFrom ? `${mdw(e.reportFrom)} ${hm(e.reportFrom)} 開始可以回報。` : `回報時間到 ${mdw(lastDay(e.reportTo))}為止，請直接跟科學會說。` }}</p>

        <!-- 送出過的 -->
        <section v-if="report && !showForm" class="glass gcard sent">
          <dl>
            <div v-for="(l, i) in labels" :key="l"><dt><b class="num">{{ l }}</b> {{ names(i) }}</dt><dd class="num">{{ report.votes[i] }}</dd></div>
            <div><dt>廢票</dt><dd class="num">{{ report.invalid }}</dd></div>
            <div><dt>投票人數（全班 {{ report.size }} 人）</dt><dd class="num">{{ report.cast }}</dd></div>
          </dl>
          <button v-if="canSend" type="button" class="btn btn--plain" @click="editing = true">數字有錯，更正</button>
        </section>

        <form v-if="showForm" class="glass gcard form" novalidate @submit.prevent="send">
          <div class="rows">
            <label v-for="(l, i) in labels" :key="l" class="row">
              <span class="row-name"><b class="num">{{ l }}</b> {{ names(i) }}</span>
              <TallyMarks :n="count.votes[i] || 0" class="row-tally" />
              <input v-model="form.votes[i]" class="input count num" inputmode="numeric" maxlength="2" :aria-label="`${l}票數`" />
            </label>
            <label class="row">
              <span class="row-name">廢票</span>
              <TallyMarks :n="count.invalid || 0" class="row-tally" />
              <input v-model="form.invalid" class="input count num" inputmode="numeric" maxlength="2" aria-label="廢票" />
            </label>
            <label class="row row--sum">
              <span class="row-name">投票人數</span>
              <span class="row-check" :class="{ 'is-ok': filled && added === count.cast }" role="status">{{ !filled ? '' : added === count.cast ? '對上了' : added < count.cast ? `還少 ${count.cast - added} 票` : `多了 ${added - count.cast} 票` }}</span>
              <input v-model="form.cast" class="input count num" inputmode="numeric" maxlength="2" aria-label="投票人數" />
            </label>
            <label class="row">
              <span class="row-name">全班人數</span>
              <span></span>
              <input v-model="form.size" class="input count num" inputmode="numeric" maxlength="2" aria-label="全班人數" />
            </label>
          </div>

          <div class="field">
            <span class="field-label">黑板照片</span>
            <div class="shots">
              <button v-for="(p, i) in photos" :key="i" type="button" class="shot" :aria-label="`拿掉第 ${i + 1} 張`" @click="photos.splice(i, 1)"><img :src="p" alt="黑板計票" /><span>拿掉</span></button>
              <button v-if="photos.length < 3" type="button" class="shot shot--add" :disabled="!!busy" @click="picker.click()">{{ busy === 'photo' ? '處理中…' : photos.length ? '再加一張' : '拍照或選照片' }}</button>
            </div>
            <button v-if="isDemo && !photos.length" type="button" class="btn btn--plain btn--sm fake" @click="fakePhoto('board').then((p) => photos.push(p))">預覽：用假照片（1 號 20 票、2 號 14 票、廢票 1）</button>
            <span class="field-hint">最多 3 張。計票的字要看得清楚，盡量不要拍到同學的臉。只有科學會核對用，不會公布。</span>
            <input ref="picker" type="file" accept="image/*" multiple hidden @change="onPick" />
          </div>
          <label class="field">
            <span class="field-label">補充（可以不填）</span>
            <input v-model="form.note" class="input" maxlength="300" />
          </label>
          <p v-if="error || (tried && (problem || !photos.length))" class="form-error" role="alert">{{ error || problem || '還沒放黑板照片' }}</p>
          <div class="form-foot">
            <button type="submit" class="btn" :aria-busy="busy === 'send'" :disabled="!!busy">{{ report ? '送出更正' : '送出票數' }}</button>
            <button v-if="editing" type="button" class="btn btn--plain" @click="editing = false">先不改</button>
          </div>
          <p class="field-hint">科學會核准前都可以更正，每次送出都會留紀錄。</p>
        </form>
      </template>
    </div>
  </main>
</template>

<style scoped>
.lead {
  margin-bottom: 16px;
}
.state {
  margin: 0 0 24px;
}
.state-line {
  margin: 0;
  font-size: clamp(1.5rem, 3.6vw, 2.25rem);
  font-weight: 800;
  line-height: 1.3;
}
.state-note {
  margin-top: 6px;
  color: var(--ink-2);
}
.form,
.sent {
  display: grid;
  gap: 24px;
  max-width: 760px;
}
.sent {
  justify-items: start;
}
.sent dl {
  width: 100%;
  margin: 0;
}
.sent dl div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.sent dd {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
}
.row {
  display: grid;
  grid-template-columns: minmax(8em, 13em) minmax(0, 1fr) 88px;
  align-items: center;
  gap: 6px 16px;
  min-height: 76px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.row-name {
  line-height: 1.4;
}
.row--sum .row-name {
  font-weight: 700;
}
.count {
  min-height: 56px;
  padding: 0;
  text-align: center;
  font-size: 1.5rem;
  font-weight: 700;
}
.row-check {
  font-weight: 700;
  color: var(--ink-2);
}
.row-check.is-ok {
  color: var(--brand);
}
.shots {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.shot {
  position: relative;
  width: 168px;
  height: 126px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 20px;
  background: var(--clear);
  color: var(--ink);
  font: inherit;
  font-weight: 700;
  transition: transform 160ms var(--ease-out);
}
.shot:active {
  transform: scale(0.97);
}
.shot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.shot span {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.6);
  color: #fff;
  font-size: 0.8125rem;
}
.fake {
  justify-self: start;
}
.form-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.form-foot .btn {
  min-height: 48px;
}
@media (max-width: 599.98px) {
  .row {
    grid-template-columns: minmax(0, 1fr) 88px;
  }
  .row-tally,
  .row-check {
    grid-column: 1;
    grid-row: 2;
  }
  .row > :nth-child(2):empty {
    display: none;
  }
  .row-name:has(+ :empty) {
    grid-row: 1 / span 2;
  }
  .count {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  .shot {
    width: calc(50% - 5px);
  }
}
</style>
