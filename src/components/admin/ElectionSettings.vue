<script setup>
// 選舉後台：日期、誰能參選、哪幾班投票、誰看得到。時間一律是台灣時間
import { computed, reactive, watch } from 'vue'
import { eid } from '@/election/store'
import { defaultElection, entryLabel, lastDay, tw } from '@/election/logic'
import { CLASS_CHOICES } from '@/utils/studentClass'

const props = defineProps({ d: Object, busy: Boolean, act: Function })
const e = computed(() => props.d.e)
const day = (date) => new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10)
const minute = (date) => new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 16)
const parse = (s) => {
  const [y, m, d, h = 0, min = 0] = String(s).split(/[-T:]/).map(Number)
  return y && m && d ? tw(y, m, d, h, min) : null
}
const form = reactive({})
watch(
  () => [props.d.e, eid.value],
  () => {
    const s = props.d.e ?? defaultElection(eid.value)
    Object.assign(form, {
      applyFrom: day(s.applyFrom), applyTo: day(lastDay(s.applyTo)), listDay: day(s.listDay), voteDay: day(s.voteDay),
      reportFrom: minute(s.reportFrom), reportTo: minute(s.reportTo), entries: [...s.entries], classes: [...s.classes], audience: s.audience
    })
  },
  { immediate: true }
)
const digits = computed(() => [0, 1, 2].map((g) => String((((Number(eid.value) - 1 - g) % 10) + 10) % 10)))
const classes = [...CLASS_CHOICES].reverse().sort((a, b) => (a.code < b.code ? -1 : 1))
const toggle = (key, v) => (form[key] = form[key].includes(v) ? form[key].filter((x) => x !== v) : [...form[key], v].sort())

const values = computed(() => {
  const to = parse(form.applyTo)
  return {
    applyFrom: parse(form.applyFrom), applyTo: to && new Date(to.getTime() + 86400000), listDay: parse(form.listDay), voteDay: parse(form.voteDay),
    reportFrom: parse(form.reportFrom), reportTo: parse(form.reportTo), entries: form.entries, classes: form.classes, audience: form.audience
  }
})
const problem = computed(() => {
  const v = values.value
  if (![v.applyFrom, v.applyTo, v.listDay, v.voteDay, v.reportFrom, v.reportTo].every(Boolean)) return '日期都要填'
  if (v.applyFrom >= v.applyTo) return '登記截止要在開始之後'
  if (v.applyTo > v.reportFrom) return '回報票數要在登記截止之後'
  if (v.reportFrom >= v.reportTo) return '回報截止要在開始之後'
  if (!v.entries.length) return '至少選一個年級可以參選'
  if (!v.classes.length || v.classes.length > 4) return '投票的班級選 1 到 4 個'
  return ''
})
function save() {
  const base = e.value ?? { ...defaultElection(eid.value) }
  const { pairs, yesno, briefOut, listOut, resultOut } = base
  props.act((a) => a.saveElection(!e.value, { ...values.value, pairs, yesno, briefOut, listOut, resultOut }), e.value ? '存好了' : '選舉建立好了')
}
</script>

<template>
  <form class="set" @submit.prevent="!problem && save()">
    <div class="field-row">
      <label class="field"><span class="field-label">開始登記</span><input v-model="form.applyFrom" type="date" class="input num" /></label>
      <label class="field"><span class="field-label">登記最後一天</span><input v-model="form.applyTo" type="date" class="input num" /></label>
      <label class="field"><span class="field-label">預計公布候選人</span><input v-model="form.listDay" type="date" class="input num" /></label>
      <label class="field"><span class="field-label">投票日</span><input v-model="form.voteDay" type="date" class="input num" /></label>
    </div>
    <div class="field-row">
      <label class="field"><span class="field-label">開始回報票數</span><input v-model="form.reportFrom" type="datetime-local" class="input num" /></label>
      <label class="field"><span class="field-label">回報截止</span><input v-model="form.reportTo" type="datetime-local" class="input num" /></label>
    </div>
    <p class="field-hint">登記和回報到時間會自己開、自己關。候選人和結果不會自動公布，要在後台按。</p>
    <div class="field">
      <span class="field-label">可以參選的年級</span>
      <div class="segmented" role="group" aria-label="可以參選的年級">
        <button v-for="x in digits" :key="x" type="button" :aria-pressed="form.entries.includes(x)" @click="toggle('entries', x)">{{ entryLabel(x, eid) }}</button>
      </div>
    </div>
    <div class="field">
      <span class="field-label">投票的班級</span>
      <div class="segmented" role="group" aria-label="投票的班級">
        <button v-for="c in classes" :key="c.code" type="button" :aria-pressed="form.classes.includes(c.code)" @click="toggle('classes', c.code)">{{ c.name.replace('資訊', '') }}</button>
      </div>
    </div>
    <div class="field">
      <span class="field-label">候選人和開票結果給誰看</span>
      <div class="segmented" role="group" aria-label="給誰看">
        <button type="button" :aria-pressed="form.audience === 'school'" @click="form.audience = 'school'">校內帳號登入後</button>
        <button type="button" :aria-pressed="form.audience === 'public'" @click="form.audience = 'public'">所有人</button>
      </div>
    </div>
    <p v-if="problem" class="form-error" role="alert">{{ problem }}</p>
    <div class="admin-actions"><button type="submit" class="btn" :disabled="busy || !!problem">{{ e ? '存日期和設定' : '建立這一屆選舉' }}</button></div>
  </form>
</template>

<style scoped>
.set {
  display: grid;
  gap: 20px;
}
.set .field {
  justify-items: start;
}
</style>
