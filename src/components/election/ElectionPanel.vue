<script setup>
// 科學會頁「選舉專區」：現在到哪一步、五個日期、簡章、候選人、開票結果。資料和流程見 src/election/。
import { computed, ref } from 'vue'
import { signIn, useAuth } from '@/stores/auth'
import GoogleMark from '@/components/GoogleMark.vue'
import AppSheet from '@/components/AppSheet.vue'
import { explain, me, now, onSwitch, title, useElection } from '@/election/store'
import { canRun, headline, isReporting, pairState, schedule, stageOf } from '@/election/logic'
import CandidateCard from './CandidateCard.vue'
import ResultBoard from './ResultBoard.vue'
import DemoBar from './DemoBar.vue'

const { state } = useAuth()
const e = ref(null)
const pub = ref({ brief: null, list: [], result: null })
const pair = ref(null) // 我在哪一組（正或副）
const invited = ref(false)
const myClass = ref('') // 我負責回報哪一班
const status = ref('loading')
const error = ref('')
const briefOpen = ref(false)

let run = 0
async function load() {
  const id = ++run
  status.value = 'loading'
  try {
    const api = await useElection()
    const el = await api.election()
    if (id !== run) return
    if (!el) {
      e.value = null
      status.value = 'none'
      return
    }
    const see = el.audience === 'public' || !!me.value
    const p = await api.published(see ? el : { ...el, listOut: false, resultOut: false })
    let mine = null
    let rep = null
    const stage = stageOf(el, now.value)
    if (me.value && ['apply', 'review'].includes(stage) && canRun(me.value.acct, el)) mine = await api.mine()
    if (me.value && stage === 'vote' && /^u\d/.test(me.value.acct)) rep = await api.myReport().catch(() => null)
    if (id !== run) return
    e.value = el
    pub.value = p
    pair.value = mine?.pair ?? mine?.invites.find((x) => x.viceOk) ?? null
    invited.value = !pair.value && !!mine?.invites.length
    myClass.value = rep?.cls ?? ''
    status.value = 'ready'
  } catch (err) {
    if (id !== run) return
    // 還沒設定過選舉、或資料庫規則還沒更新：先寫預定日期
    if (err?.code === 'permission-denied' && !e.value) {
      status.value = 'none'
      return
    }
    error.value = explain(err)
    status.value = 'error'
  }
}
load()
onSwitch(load)

const stage = computed(() => stageOf(e.value, now.value))
const steps = computed(() => schedule(e.value, now.value))
const locked = computed(() => e.value.audience !== 'public' && !me.value) // 要登入才看得到候選人和結果
const act = computed(() => {
  if (stage.value === 'apply' && me.value && canRun(me.value.acct, e.value)) {
    if (pair.value) return { to: '/election/apply', text: '看我的登記', note: pairState(pair.value).text }
    if (invited.value) return { to: '/election/apply', text: '看搭檔邀請', note: '有人找你一起參選' }
    return { to: '/election/apply', text: '登記參選', note: '正副總幹兩人一組，要準備照片和政見' }
  }
  if (stage.value === 'review' && pair.value) return { to: '/election/apply', text: '看我的登記', note: pairState(pair.value).text }
  if (myClass.value && (isReporting(e.value, now.value) || stage.value === 'vote')) return { to: '/election/report', text: '回報票數', note: '班會投完票，拍黑板、填數字' }
  return null
})
const winner = computed(() => {
  const r = pub.value.result
  const c = r?.elected ? pub.value.list[r.elected - 1] : null
  return c ? `${c.lead.name}、${c.vice.name}當選` : ''
})
// 一句話照逗號分成幾段，換行只會換在逗號後面
const lines = computed(() => (stage.value === 'result' && winner.value ? winner.value : headline(e.value, now.value)).split(/(?<=，)/))
</script>

<template>
  <div class="election">
    <DemoBar />
    <p v-if="status === 'loading' && !e" class="empty">載入中…</p>
    <p v-else-if="status === 'error'" class="empty">{{ error }}</p>
    <div v-else-if="status === 'none'" class="vote num">
      <h3 class="vote-title">{{ title }}</h3>
      <p class="vote-date">擬定於4/23（五）舉行</p>
    </div>

    <template v-else-if="e">
      <div class="top">
        <div class="now">
          <p class="now-what num">{{ title }}</p>
          <h3 class="now-line num"><span v-for="(s, i) in lines" :key="i">{{ s }}</span></h3>
          <div v-if="act" class="now-act">
            <RouterLink :to="act.to" class="btn">{{ act.text }}</RouterLink>
            <span class="now-note">{{ act.note }}</span>
          </div>
          <div v-else-if="stage === 'apply' && !me" class="now-act">
            <button type="button" class="btn" :disabled="state.busy" @click="signIn"><GoogleMark />登入後登記參選</button>
          </div>
          <p v-if="stage === 'result' && pub.result?.note" class="now-note">{{ pub.result.note }}</p>
          <button v-if="pub.brief && (pub.brief.text || pub.brief.link)" type="button" class="btn btn--plain brief-btn" @click="briefOpen = true">看選舉簡章</button>
        </div>
        <ol class="steps">
          <li v-for="s in steps" :key="s.key" :class="`is-${s.state}`" :aria-current="s.state === 'now' ? 'step' : undefined">
            <span class="step-date num">{{ s.date }}</span>
            <span class="step-what">{{ s.what }}</span>
          </li>
        </ol>
      </div>

      <section v-if="e.resultOut || e.listOut" class="part">
        <template v-if="locked">
          <h3 class="part-title">{{ e.resultOut ? '開票結果' : '候選人' }}</h3>
          <p class="lock">候選人的照片和政見只給校內看，用學校帳號登入就看得到。</p>
          <button type="button" class="btn" :disabled="state.busy" @click="signIn"><GoogleMark />用學校帳號登入</button>
        </template>
        <template v-else>
          <div v-if="e.resultOut && pub.result" class="result">
            <h3 class="part-title">各組票數</h3>
            <ResultBoard :e="e" :classes="pub.result.classes" :list="pub.list" :elected="pub.result.elected" />
          </div>
          <h3 class="part-title">候選人</h3>
          <div class="cands">
            <CandidateCard v-for="c in pub.list" :key="c.no" v-bind="c" :elected="e.resultOut && pub.result?.elected === c.no" />
          </div>
        </template>
      </section>
    </template>

    <AppSheet :open="briefOpen" title="選舉簡章" @close="briefOpen = false">
      <p class="brief-text">{{ pub.brief?.text }}</p>
      <template v-if="pub.brief?.link" #actions>
        <a :href="pub.brief.link" target="_blank" rel="noopener" class="btn">開簡章檔案</a>
      </template>
    </AppSheet>
  </div>
</template>

<style scoped>
.vote {
  padding: clamp(40px, 10vw, 96px) 0 clamp(64px, 12vw, 120px);
  text-align: center;
}
.vote-title {
  font-size: clamp(1.25rem, 6vw, 3rem);
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.02em;
}
.vote-date {
  margin-top: 12px;
  font-size: clamp(1.125rem, 3vw, 1.5rem);
  font-weight: 500;
  color: var(--ink-2);
}
.top {
  display: grid;
  gap: 32px;
  padding: 20px 0 8px;
}
.now {
  display: grid;
  gap: 14px;
  align-content: start;
  justify-items: start;
}
.now-what {
  color: var(--ink-2);
  font-weight: 500;
}
.now-line {
  margin: 0;
  font-size: clamp(1.75rem, 4.6vw, 3.25rem);
  font-weight: 800;
  line-height: 1.22;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.now-line span {
  display: inline-block;
}
.now-act {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  margin-top: 4px;
}
.now-act .btn,
.brief-btn {
  min-height: 48px;
}
.now-note {
  color: var(--ink-2);
}
.steps {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.steps li {
  display: grid;
  grid-template-columns: 7.5em minmax(0, 1fr);
  align-items: center;
  min-height: 48px;
  padding: 0 20px;
  border-radius: 999px;
}
.step-date {
  font-weight: 700;
}
.is-past {
  color: var(--ink-3);
}
.is-now {
  background: var(--solid-bg);
  color: var(--solid-ink);
  box-shadow: var(--solid-shadow);
  font-weight: 700;
}
.part {
  padding: 40px 0 24px;
}
.part-title {
  margin: 0 0 20px;
  font-size: 1.375rem;
  font-weight: 800;
}
.lock {
  margin: 0 0 16px;
}
.result {
  margin-bottom: 56px;
}
.cands {
  display: grid;
  gap: 48px;
}
.brief-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.8;
}
@media (min-width: 900px) {
  .top {
    grid-template-columns: minmax(0, 1.4fr) minmax(320px, 1fr);
    align-items: center;
    gap: 64px;
    padding: 40px 0 24px;
  }
  .cands {
    grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
    gap: 56px 64px;
  }
}
.m-app .steps li {
  padding: 0 16px;
}
.m-app .steps {
  margin: 0 -8px;
}
</style>
