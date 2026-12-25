<script setup>
// /election/apply：登記參選。正總幹候選人填自己的資料、搭檔的帳號和政見；副總幹候選人登入後同意、填自己的名字和照片。
// 期限、一人一組、誰看得到都寫在 firestore.rules 的 elections/{eid}/pairs。
import { computed, reactive, ref } from 'vue'
import PageHero from '@/components/PageHero.vue'
import GoogleMark from '@/components/GoogleMark.vue'
import CandidateCard from '@/components/election/CandidateCard.vue'
import FacePick from '@/components/election/FacePick.vue'
import DemoBar from '@/components/election/DemoBar.vue'
import { signIn, useAuth } from '@/stores/auth'
import { CLASS_CHOICES } from '@/utils/studentClass'
import { eid, explain, isDemo, me, now, onSwitch, useElection } from '@/election/store'
import { ACCOUNT, canRun, entryLabel, lastDay, mdw, pairState, stageOf } from '@/election/logic'

const PLAT_MAX = 1000
const { state } = useAuth()
const e = ref(null)
const pair = ref(null)
const role = ref('lead') // 'lead' 正 ｜ 'vice' 副（有人找我，或我已經同意）
const invites = ref([])
const status = ref('loading')
const error = ref('')
const busy = ref(false)
const done = ref('')
const solo = ref(false) // 有人找我，但我要自己選正總幹
const form = reactive({ name: '', cls: '', photo: '', vice: '', platform: '' })

let run = 0
async function load(keep = false) {
  const id = ++run
  if (!keep) {
    solo.value = false
    status.value = 'loading'
    done.value = ''
  }
  error.value = ''
  try {
    const api = await useElection()
    const el = await api.election()
    let m = null
    if (el && me.value && canRun(me.value.acct, el)) m = await api.mine()
    if (id !== run) return
    e.value = el
    invites.value = m?.invites ?? []
    const joined = invites.value.find((x) => x.viceOk)
    if (m?.pair) open('lead', m.pair)
    else if (joined) open('vice', joined)
    else open('lead', null)
    status.value = 'ready'
  } catch (err) {
    if (id !== run) return
    error.value = explain(err)
    status.value = 'error'
  }
}
load()
onSwitch(() => load())

function open(as, p) {
  role.value = as
  pair.value = p
  const mine = as === 'vice' ? { name: p.viceName, cls: p.viceCls, photo: p.vicePhoto } : p
  form.name = mine?.name || me.value?.name || ''
  form.cls = mine?.cls || me.value?.cls || ''
  form.photo = mine?.photo || ''
  form.vice = p?.vice || ''
  form.platform = p?.platform || ''
}

const stage = computed(() => (e.value ? stageOf(e.value, now.value) : 'none'))
const editable = computed(() => !!e.value && !e.value.listOut && pair.value?.status !== 'out' && (stage.value === 'apply' || pair.value?.status === 'fix'))
const allowed = computed(() => !!me.value && !!e.value && canRun(me.value.acct, e.value))
const grades = computed(() => e.value?.entries.map((d) => entryLabel(d, eid.value)).join('、'))
const vice = computed(() => form.vice.trim().toLowerCase().split('@')[0])
const ps = computed(() => pairState(pair.value))

const problem = computed(() => {
  if (!form.name.trim()) return '填你的姓名'
  if (form.name.trim().length > 20) return '姓名最多 20 個字'
  if (!form.cls) return '選你的班級'
  if (!form.photo) return '選一張你的照片'
  if (role.value === 'vice') return ''
  if (!ACCOUNT.test(vice.value)) return '填搭檔的學校帳號，例如 u510612'
  if (vice.value === me.value.acct) return '搭檔不能是自己'
  if (!canRun(vice.value, e.value)) return `搭檔要是${grades.value}`
  if (!form.platform.trim()) return '寫政見'
  if (form.platform.trim().length > PLAT_MAX) return `政見最多 ${PLAT_MAX} 字，多了 ${form.platform.trim().length - PLAT_MAX} 字`
  return ''
})
const preview = computed(() => {
  const mine = { name: form.name.trim(), cls: form.cls, photo: form.photo }
  const p = pair.value
  if (role.value === 'vice') return { lead: { name: p.name, cls: p.cls, photo: p.photo }, vice: mine, platform: p.platform }
  const same = p && p.vice === vice.value
  return { lead: mine, vice: { name: (same && p.viceName) || '', cls: (same && p.viceCls) || '', photo: (same && p.vicePhoto) || '' }, platform: form.platform.trim() }
})

async function act(fn, ok) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await fn(await useElection())
    await load(true)
    done.value = ok
  } catch (err) {
    error.value = explain(err)
  } finally {
    busy.value = false
  }
}
const tried = ref(false)
function save() {
  tried.value = true
  if (problem.value) return
  tried.value = false
  const f = { ...form, vice: vice.value }
  if (role.value === 'vice') return act((a) => a.accept(pair.value, f), '你同意參選了，接下來等科學會審核。')
  const first = !pair.value
  const waits = !pair.value?.viceOk || pair.value.vice !== f.vice
  act((a) => a.savePair(pair.value, f), `${first ? '登記送出了' : '改好了'}。${waits ? `請搭檔（${f.vice}）登入科網，在同一頁按同意。` : '科學會會重新審核。'}`)
}
function withdraw() {
  if (confirm('撤回登記？你們兩個人的資料和照片都會刪掉，截止前可以重新登記。')) act((a) => a.withdraw(pair.value), '已經撤回，資料都刪掉了。')
}
function decline(p) {
  if (confirm(`不跟${p.name}一起參選？`)) act((a) => a.decline(p), '已經回覆不參選。')
}
</script>

<template>
  <main class="page">
    <PageHero title="登記參選">
      <p v-if="e && stage === 'apply'" class="hero-lead num">正副總幹兩人一組，{{ mdw(lastDay(e.applyTo)) }}截止，截止前都可以改。</p>
    </PageHero>
    <div class="sheet">
      <DemoBar />
      <p v-if="status === 'loading'" class="empty">載入中…</p>
      <p v-else-if="status === 'error'" class="empty">{{ error }}</p>
      <section v-else-if="!me" class="glass gcard">
        <div class="gcard-head"><h2 class="gcard-title">先登入</h2></div>
        <p class="lead">登記要用自己的學校帳號，搭檔也要用自己的帳號登入同意。</p>
        <button type="button" class="btn" :disabled="state.busy" @click="signIn"><GoogleMark />用學校帳號登入</button>
      </section>
      <section v-else-if="!e || (!allowed && !pair)" class="glass gcard">
        <p class="lead">{{ e ? `這次開放${grades}的資訊科同學參選，你的帳號（${me.acct}）不在範圍內。` : '這一屆的選舉還沒開始。' }}</p>
        <RouterLink :to="{ path: '/council', query: { tab: 'election' } }" class="btn btn--plain">回選舉專區</RouterLink>
      </section>

      <template v-else>
        <p v-if="done" class="say" role="status">{{ done }}</p>
        <section v-if="pair && role === 'lead'" class="state">
          <h2 class="state-line">{{ ps.text }}</h2>
          <p v-if="pair.note" class="state-note">科學會說：{{ pair.note }}</p>
          <p v-else-if="ps.key === 'wait' && !pair.vice" class="state-note">搭檔回覆不參選，換一位搭檔再送出。</p>
          <p v-else-if="ps.key === 'wait'" class="state-note">請搭檔用這個帳號登入科網，到「登記參選」按同意。兩個人都好了才算完成登記。</p>
          <p v-else-if="ps.key === 'ok'" class="state-note num">{{ mdw(e.listDay) }}公布候選人名單和號次。</p>
        </section>
        <section v-else-if="pair" class="state">
          <h2 class="state-line">{{ pair.viceOk ? ps.text : `${pair.name}找你一起參選` }}</h2>
          <p v-if="pair.note" class="state-note">科學會說：{{ pair.note }}</p>
          <p v-else-if="!pair.viceOk" class="state-note">先看完政見。同意的話，填自己的姓名和照片再送出。</p>
        </section>

        <!-- 有人找我當搭檔，還沒回覆 -->
        <section v-if="editable && !pair && invites.length" class="glass gcard invites">
          <div class="gcard-head"><h2 class="gcard-title">有人找你當副總幹候選人</h2></div>
          <ul class="admin-list">
            <li v-for="p in invites" :key="p.id" class="admin-item">
              <div class="admin-main"><p class="admin-title">{{ p.name }}</p><p class="admin-meta num">{{ p.id }}</p></div>
              <div class="admin-actions">
                <button type="button" class="btn btn--sm" @click="open('vice', p)">看政見再決定</button>
                <button type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="decline(p)">不參選</button>
              </div>
            </li>
          </ul>
          <p v-if="!solo" class="invites-solo"><button type="button" class="btn btn--plain btn--sm" @click="solo = true">我要自己選正總幹</button></p>
        </section>

        <p v-if="!editable && !pair" class="empty">{{ stage === 'soon' ? `${mdw(e.applyFrom)}開放登記，到時候在這裡填。` : '登記已經截止。' }}</p>

        <div v-if="pair || (editable && (solo || !invites.length))" class="cols" :class="{ 'is-read': !editable }">
          <form v-if="editable" class="glass gcard form" novalidate @submit.prevent="save">
            <h2 class="form-title">你（{{ role === 'vice' ? '副' : '正' }}總幹候選人）</h2>
            <FacePick v-model="form.photo" />
            <div class="field-row">
              <label class="field"><span class="field-label">姓名</span><input v-model="form.name" class="input" maxlength="20" autocomplete="name" /></label>
              <label class="field">
                <span class="field-label">班級</span>
                <select v-model="form.cls" class="select">
                  <option value="" disabled>選班級</option>
                  <option v-for="c in CLASS_CHOICES" :key="c.code" :value="c.code">{{ c.name }}</option>
                </select>
              </label>
            </div>
            <template v-if="role === 'lead'">
              <h2 class="form-title">搭檔（副總幹候選人）</h2>
              <label class="field">
                <span class="field-label">學校帳號</span>
                <input v-model="form.vice" class="input num" inputmode="email" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="u5106xx" />
                <span class="field-hint">{{ isDemo ? '預覽可以填 u510792，再把上面的身分換成副總幹候選人。' : '搭檔的姓名和照片由對方自己登入填，不用你代填。' }}</span>
              </label>
              <label class="field">
                <span class="form-title">政見</span>
                <textarea v-model="form.platform" class="textarea" rows="8" placeholder="想做的事一點一行，寫得出什麼時候做、怎麼做最好。"></textarea>
                <span class="field-hint num">{{ form.platform.trim().length }}／{{ PLAT_MAX }} 字</span>
              </label>
            </template>
            <p v-if="error || (tried && problem)" class="form-error" role="alert">{{ error || problem }}</p>
            <p class="consent">送出後，科學會看得到登記的內容。審核通過的話，你們的姓名、班級、照片和政見會公布在選舉專區。</p>
            <div class="form-foot">
              <button type="submit" class="btn" :aria-busy="busy" :disabled="busy">{{ role === 'vice' ? (pair.viceOk ? '儲存修改' : '同意參選') : pair ? '儲存修改' : '送出登記' }}</button>
              <button v-if="role === 'vice'" type="button" class="btn btn--plain" :disabled="busy" @click="decline(pair)">{{ pair.viceOk ? '退出這一組' : '不參選' }}</button>
              <button v-else-if="pair && stage === 'apply'" type="button" class="btn btn--plain" :disabled="busy" @click="withdraw">撤回登記</button>
            </div>
          </form>
          <section class="look">
            <h2 class="form-title">{{ editable ? '公布後會長這樣' : '登記的內容' }}</h2>
            <CandidateCard v-bind="preview" full />
          </section>
        </div>
      </template>
    </div>
  </main>
</template>

<style scoped>
.lead {
  margin-bottom: 16px;
}
.say {
  margin: 0 0 20px;
  padding: 14px 20px;
  border-radius: 24px;
  background: var(--brand-soft);
  font-weight: 700;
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
.invites {
  margin-bottom: 24px;
}
.invites-solo {
  margin-top: 14px;
}
.cols {
  display: grid;
  gap: 32px;
}
.form {
  display: grid;
  gap: 18px;
  align-content: start;
}
.form-title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 800;
}
.form .form-title:not(:first-child) {
  margin-top: 14px;
}
.consent {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.form-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.form-foot .btn {
  min-height: 48px;
}
.look {
  display: grid;
  gap: 16px;
  align-content: start;
}
@media (min-width: 900px) {
  .cols:not(.is-read) {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    gap: 56px;
  }
  .cols.is-read {
    max-width: 560px;
  }
  .look {
    position: sticky;
    top: 32px;
  }
}
.m-app .look {
  padding: var(--card-pad);
  border-radius: var(--card-radius);
  background: var(--surface);
}
</style>
