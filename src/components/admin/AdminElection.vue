<script setup>
// 後台「選舉」：審登記、公布候選人、指定各班回報的人、核對票數、公布結果。流程見 src/election/，限制見 firestore.rules。
// 科學會這邊只能核准或退回，不能改登記的內容和票數；自己有參選的人整頁看不到。
import { computed, inject, ref } from 'vue'
import { explain, me, now, onSwitch, title, useElection } from '@/election/store'
import { headline, stageOf, stamp } from '@/election/logic'
import ElectionPairs from './ElectionPairs.vue'
import ElectionCounts from './ElectionCounts.vue'
import ElectionSettings from './ElectionSettings.vue'
import ElectionBrief from './ElectionBrief.vue'

const notify = inject('notify', () => {})
const d = ref(null)
const status = ref('loading')
const error = ref('')
const busy = ref(false)
const TABS = [
  { key: 'pairs', label: '登記和候選人' },
  { key: 'counts', label: '票數' },
  { key: 'brief', label: '簡章' },
  { key: 'dates', label: '日期和設定' },
  { key: 'log', label: '紀錄' }
]
const tab = ref('')

let run = 0
async function load(keep = false) {
  const id = ++run
  if (!keep) {
    status.value = 'loading'
    tab.value = ''
  }
  try {
    const data = await (await useElection()).office()
    if (id !== run) return
    d.value = data
    status.value = 'ready'
    if (!tab.value) tab.value = !data.e ? 'dates' : { soon: data.e.briefOut ? 'pairs' : 'brief', apply: 'pairs', review: 'pairs', list: 'counts', vote: 'counts', result: 'counts' }[stageOf(data.e, now.value)]
  } catch (err) {
    if (id !== run) return
    status.value = err?.code === 'permission-denied' ? 'denied' : 'error'
    error.value = explain(err)
  }
}
load()
onSwitch(() => load())

/** 子頁按了什麼都走這裡：做完重讀一次，畫面上永遠是資料庫裡的樣子 */
async function act(fn, ok) {
  if (busy.value) return false
  busy.value = true
  try {
    await fn(await useElection())
    await load(true)
    notify(ok)
    return true
  } catch (err) {
    notify(explain(err))
    return false
  } finally {
    busy.value = false
  }
}

const todo = computed(() => {
  const { e, pairs, reports, reporters } = d.value
  if (!e) return '先確認日期，按「建立」之後選舉專區才會換成新的頁面。'
  const out = []
  if (!e.briefOut) out.push('簡章還沒公布')
  if (!e.listOut) {
    const fresh = pairs.filter((p) => p.viceOk && p.status === 'new').length
    const wait = pairs.filter((p) => !p.viceOk && p.status !== 'out').length
    if (fresh) out.push(`${fresh} 組等你審核`)
    if (wait) out.push(`${wait} 組還缺搭檔同意`)
    if (!pairs.length && now.value >= e.applyFrom) out.push('還沒有人登記')
  } else if (!e.resultOut) {
    const none = e.classes.filter((c) => !reporters.some((r) => r.cls === c)).length
    const sent = reports.filter((r) => r.status === 'sent').length
    const ok = e.classes.filter((c) => reports.some((r) => r.id === c && r.status === 'ok')).length
    if (none) out.push(`${none} 個班還沒指定誰回報`)
    if (sent) out.push(`${sent} 個班等你核對`)
    if (now.value >= e.voteDay) out.push(ok === e.classes.length ? '每一班都核准了，可以公布結果' : `核准了 ${ok}／${e.classes.length} 個班`)
  } else if (pairs.length) out.push('結果公布了，登記資料和照片還沒刪')
  return out.length ? out.join('，') + '。' : '目前沒有要處理的事。'
})
</script>

<template>
  <section class="admin-election">
    <p v-if="status === 'loading' && !d" class="empty">載入中…</p>
    <p v-else-if="status === 'error'" class="empty">{{ error }}</p>
    <p v-else-if="status === 'denied'" class="empty">這裡打不開。如果你有登記參選，這一屆的登記和票數不會給你看，請交給沒有參選的科幹。</p>
    <template v-else-if="d">
      <p class="what num">{{ title }}</p>
      <h3 class="line num">{{ d.e ? headline(d.e, now) : '還沒建立' }}</h3>
      <p class="todo num">{{ todo }}</p>
      <div v-if="d.e" class="segmented tabs" role="tablist" aria-label="選舉後台">
        <button v-for="t in TABS" :key="t.key" type="button" role="tab" :aria-selected="tab === t.key" @click="tab = t.key">{{ t.label }}</button>
      </div>
      <ElectionPairs v-if="tab === 'pairs' && d.e" :d="d" :busy="busy" :act="act" />
      <ElectionCounts v-else-if="tab === 'counts' && d.e" :d="d" :busy="busy" :act="act" />
      <ElectionBrief v-else-if="tab === 'brief' && d.e" :d="d" :busy="busy" :act="act" />
      <ol v-else-if="tab === 'log' && d.e" class="log">
        <li v-for="l in d.log" :key="l.id"><span class="log-at num">{{ stamp(l.at) }}</span><span>{{ l.what }}<small class="num">{{ l.who === me?.email ? '你' : l.who }}</small></span></li>
      </ol>
      <ElectionSettings v-else :d="d" :busy="busy" :act="act" />
    </template>
  </section>
</template>

<style scoped>
.what {
  color: var(--ink-2);
}
.line {
  margin: 4px 0 6px;
  font-size: clamp(1.375rem, 2.6vw, 1.875rem);
  font-weight: 800;
  line-height: 1.3;
}
.todo {
  margin-bottom: 20px;
}
.tabs {
  margin-bottom: 24px;
}
.log {
  margin: 0;
  padding: 0;
  list-style: none;
}
.log li {
  display: grid;
  grid-template-columns: 6.5em minmax(0, 1fr);
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.log-at {
  color: var(--ink-2);
}
.log small {
  display: block;
  color: var(--ink-3);
}
</style>
