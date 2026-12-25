<script setup>
// 選舉後台：指定各班誰回報、對照黑板照片核准或退回、公布結果、選完清資料
import { computed, reactive, ref, watch } from 'vue'
import { me, now, useElection } from '@/election/store'
import { ACCOUNT, className, options, stamp, totals } from '@/election/logic'
import TallyMarks from '@/components/election/TallyMarks.vue'
import ResultBoard from '@/components/election/ResultBoard.vue'

const props = defineProps({ d: Object, busy: Boolean, act: Function })
const e = computed(() => props.d.e)
const labels = computed(() => options(e.value))
const STATE = { sent: '等你核對', ok: '核准了', back: '退回去了，等他們重送' }
const rows = computed(() =>
  e.value.classes.map((cls) => ({ cls, who: props.d.reporters.find((r) => r.cls === cls)?.id ?? '', report: props.d.reports.find((r) => r.id === cls) ?? null }))
)

// ---------- 誰回報 ----------
const acct = reactive({})
watch(rows, (l) => l.forEach((r) => (acct[r.cls] = r.who)), { immediate: true })
const clean = (v) => String(v || '').trim().toLowerCase().split('@')[0]
const runners = computed(() => new Set(props.d.pairs.filter((p) => p.status !== 'out').flatMap((p) => [p.id, p.viceOk ? p.vice : ''])))
function whoProblem(r) {
  const v = clean(acct[r.cls])
  if (!v || v === r.who) return ''
  if (!ACCOUNT.test(v)) return '帳號長得像 u510601'
  if (runners.value.has(v)) return '這位有參選，請換一位回報'
  const other = rows.value.find((x) => x.cls !== r.cls && x.who === v)
  return other ? `這位已經負責${className(other.cls)}` : ''
}
const changed = (r) => clean(acct[r.cls]) !== r.who
const assign = (r) => props.act((a) => a.setReporter(r.cls, clean(acct[r.cls]), r.who), `${className(r.cls)}存好了`)

// ---------- 核對 ----------
const pics = reactive({})
const opening = ref('')
async function look(r) {
  const key = `${r.cls}-${r.report.ver}`
  if (pics[key]) return void delete pics[key]
  opening.value = r.cls
  try {
    pics[key] = await (await useElection()).shots(r.cls, r.report.ver, r.report.shots)
  } catch {
    pics[key] = []
  } finally {
    opening.value = ''
  }
}
const big = ref('')
const back = reactive({ cls: '', note: '' })
const approve = (r) => props.act((a) => a.checkReport(r.report, true), `${className(r.cls)}核准了`)
async function sendBack(r) {
  if (await props.act((a) => a.checkReport(r.report, false, back.note), `${className(r.cls)}退回去了`)) back.cls = ''
}

// ---------- 公布 ----------
const byClass = computed(() => Object.fromEntries(props.d.reports.filter((r) => e.value.classes.includes(r.id) && r.status === 'ok').map((r) => [r.id, r])))
const t = computed(() => totals(e.value, byClass.value))
const ready = computed(() => t.value.done === t.value.all)
const elected = ref(null) // null 還沒選｜0 不寫當選｜n 號
const note = ref('')
const verdicts = computed(() => [...(e.value.yesno ? [{ n: 1, label: '當選' }] : labels.value.map((l, i) => ({ n: i + 1, label: `${l}當選` }))), { n: 0, label: '先不寫當選' }])
function publish() {
  const v = verdicts.value.find((x) => x.n === elected.value).label
  if (!confirm(`公布開票結果？\n\n${labels.value.map((l, i) => `${l}　${t.value.votes[i]} 票`).join('\n')}\n廢票　${t.value.invalid} 票\n\n${v}`)) return
  props.act((a) => a.publishResult(e.value, props.d.reports, elected.value, note.value), '開票結果公布了')
}
function takeBack() {
  if (confirm('收回開票結果？大家會暫時看不到。收回後可以退回某一班重報，再公布一次。')) props.act((a) => a.unpublishResult(), '結果收回了')
}
function clean2() {
  if (confirm('刪掉登記資料、黑板照片和候選人照片？刪了找不回來。\n\n會留下：候選人的姓名、班級和政見，各班票數，處理紀錄。')) props.act((a) => a.cleanup(), '資料清好了')
}
const dirty = computed(() => props.d.pairs.length > 0 || props.d.reporters.length > 0)
</script>

<template>
  <div>
    <p v-if="!e.listOut" class="field-hint hint">先把每班回報的人填好。候選人公布後，他們登入科網打開選舉專區就會看到「回報票數」。</p>
    <ul class="admin-list">
      <li v-for="r in rows" :key="r.cls" class="cls">
        <div class="cls-head">
          <h4>{{ className(r.cls) }}</h4>
          <span class="cls-state">{{ r.report ? STATE[r.report.status] : r.who ? (now >= e.reportFrom && e.listOut ? '還沒回報' : '還沒開始回報') : '還沒指定誰回報' }}</span>
        </div>
        <form v-if="!r.report && !e.resultOut" class="who" @submit.prevent="!whoProblem(r) && assign(r)">
          <span class="who-label">誰回報</span>
          <input v-model="acct[r.cls]" class="input num" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="班長的學校帳號，例如 u510601" :aria-label="`${className(r.cls)}誰回報`" />
          <button v-if="changed(r)" type="submit" class="btn btn--sm" :disabled="busy || !!whoProblem(r)">存</button>
        </form>
        <p v-if="whoProblem(r)" class="field-hint">{{ whoProblem(r) }}</p>

        <template v-if="r.report">
          <dl class="nums">
            <div v-for="(l, i) in labels" :key="l"><dt class="num">{{ l }}</dt><dd><b class="num">{{ r.report.votes[i] }}</b><TallyMarks :n="r.report.votes[i]" :size="16" /></dd></div>
            <div><dt>廢票</dt><dd><b class="num">{{ r.report.invalid }}</b><TallyMarks :n="r.report.invalid" :size="16" /></dd></div>
            <div><dt>投票</dt><dd><b class="num">{{ r.report.cast }}</b><span class="of num">全班 {{ r.report.size }} 人</span></dd></div>
          </dl>
          <p class="admin-meta num">{{ r.report.acct }} 第 {{ r.report.ver }} 次送出，{{ stamp(r.report.at) }}<template v-if="r.report.note">・{{ r.report.note }}</template><template v-if="r.report.reply">・你寫的：{{ r.report.reply }}</template></p>
          <div class="admin-actions">
            <button type="button" class="btn btn--sm" :class="{ 'btn--plain': r.report.status !== 'sent' || pics[`${r.cls}-${r.report.ver}`] }" :aria-busy="opening === r.cls" @click="look(r)">{{ pics[`${r.cls}-${r.report.ver}`] ? '收起黑板照片' : '看黑板照片' }}</button>
            <template v-if="!e.resultOut">
              <button v-if="r.report.status === 'sent' && pics[`${r.cls}-${r.report.ver}`]" type="button" class="btn btn--sm" :disabled="busy || r.report.by === me?.uid" @click="approve(r)">跟黑板一樣，核准</button>
              <button v-if="r.report.status !== 'back'" type="button" class="btn btn--plain btn--sm" @click="Object.assign(back, { cls: r.cls, note: '' })">退回</button>
            </template>
          </div>
          <p v-if="r.report.by === me?.uid && r.report.status === 'sent'" class="field-hint">這班是你回報的，要請別的科幹核准。</p>
          <div v-if="pics[`${r.cls}-${r.report.ver}`]" class="pics">
            <button v-for="(p, i) in pics[`${r.cls}-${r.report.ver}`]" :key="i" type="button" class="pic" @click="big = p"><img :src="p" :alt="`${className(r.cls)}的黑板照片`" /></button>
            <p v-if="!pics[`${r.cls}-${r.report.ver}`].some(Boolean)" class="field-hint">照片讀不到或已經刪掉了。</p>
          </div>
          <form v-if="back.cls === r.cls" class="ask" @submit.prevent="sendBack(r)">
            <label class="field"><span class="field-label">哪裡要改</span><input v-model="back.note" class="input" maxlength="300" placeholder="例如：1 號少算一個正字" /></label>
            <div class="admin-actions">
              <button type="submit" class="btn btn--sm" :disabled="busy || !back.note.trim()">退回</button>
              <button type="button" class="btn btn--plain btn--sm" @click="back.cls = ''">取消</button>
            </div>
          </form>
        </template>
      </li>
    </ul>

    <section v-if="e.listOut && t.done" class="sum">
      <h4>{{ e.resultOut ? '已公布的結果' : '合計（只算核准的班）' }}</h4>
      <ResultBoard :e="e" :classes="byClass" :list="d.list" :elected="e.resultOut ? d.result?.elected ?? 0 : 0" :table="false" />
    </section>

    <section v-if="!e.resultOut && ready" class="publish">
      <h4>公布結果</h4>
      <p v-if="t.tie" class="num">{{ t.leaders.map((i) => labels[i]).join('、') }}同票，怎麼決定照簡章。</p>
      <div class="segmented" role="group" aria-label="誰當選">
        <button v-for="v in verdicts" :key="v.n" type="button" class="num" :aria-pressed="elected === v.n" @click="elected = v.n">{{ v.label }}</button>
      </div>
      <label class="field"><span class="field-label">附註（可以不填，大家看得到）</span><input v-model="note" class="input" maxlength="300" /></label>
      <button type="button" class="btn" :disabled="busy || elected === null" @click="publish">公布開票結果</button>
      <p class="field-hint">當選要不要過門檻，系統不會替你判斷，照簡章選。公布的票數只會是核准過的數字。</p>
    </section>
    <section v-if="e.resultOut" class="publish">
      <div class="admin-actions">
        <button type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="takeBack">收回結果</button>
        <button v-if="dirty" type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="clean2">刪掉登記資料和照片</button>
      </div>
      <p v-if="dirty" class="field-hint">確定沒有人有疑問之後再刪。使用條款寫的是公布結果後 30 天內刪掉。</p>
    </section>

    <div v-if="big" class="big" role="dialog" aria-label="黑板照片" @click="big = ''"><img :src="big" alt="黑板照片（放大）" /></div>
  </div>
</template>

<style scoped>
.hint {
  margin-bottom: 12px;
}
.cls {
  display: grid;
  gap: 12px;
  padding: 20px 0;
  border-bottom: 1px solid var(--line);
}
.cls-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
}
h4 {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 800;
}
.cls-state {
  color: var(--ink-2);
}
.who {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 460px;
}
.who-label {
  flex: none;
  font-weight: 700;
}
.nums {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 36px;
  margin: 0;
}
.nums dt {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.nums dd {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
}
.nums b {
  font-size: 1.75rem;
  line-height: 1.2;
}
.of {
  color: var(--ink-3);
}
.pics {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.pic {
  max-width: min(100%, 520px);
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 20px;
  background: none;
}
.pic img {
  display: block;
  width: 100%;
}
.ask,
.publish {
  display: grid;
  gap: 12px;
  justify-items: start;
}
.ask .field,
.publish .field {
  width: min(100%, 520px);
}
.sum,
.publish {
  margin-top: 36px;
}
.sum h4 {
  margin-bottom: 20px;
}
.big {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgb(0 0 0 / 0.86);
}
.big img {
  max-width: 100%;
  max-height: calc(100dvh - 32px);
}
</style>
