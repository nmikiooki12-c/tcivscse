<script setup>
// 新帳號第一次登入：先讀使用條款、勾選同意，才建立帳號（users/{uid}）。不同意就登出。
// 已經有帳號的人不會看到。條款內容在 src/constants/terms.js。
import { ref, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import { useAuth, acceptTerms, signOut } from '@/stores/auth'
import { TERMS } from '@/constants/terms'

const props = defineProps({ demo: { type: Boolean, default: false } })
const { state } = useAuth()
const agreed = ref(false)
const busy = ref(false)
const error = ref('')
watch(
  () => state.needsTerms,
  (v) => {
    if (v) agreed.value = false
  }
)

async function submit() {
  if (!agreed.value) return (error.value = '請先勾選「我已閱讀並同意」')
  busy.value = true
  error.value = ''
  try {
    await acceptTerms()
  } catch (err) {
    console.error(err)
    error.value = '帳號沒有建立成功，請再試一次。'
  } finally {
    busy.value = false
  }
}
async function decline() {
  if (busy.value) return
  await signOut()
}
</script>

<template>
  <AppSheet :open="props.demo || (!!state.user && state.needsTerms)" kicker="第一次登入" title="使用條款" :busy="busy" @close="decline" @submit="submit">
    <p class="sheet-hint">第一次登入，請先讀完下面的使用條款，同意後才會建立帳號。</p>
    <ol class="terms">
      <li v-for="(t, i) in TERMS" :key="i">{{ t }}</li>
    </ol>
    <label class="agree">
      <input v-model="agreed" type="checkbox" />
      <span>我已閱讀並同意以上使用條款</span>
    </label>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <button type="button" class="linkish" :disabled="busy" @click="decline">不同意，登出</button>
      <span class="spacer"></span>
      <button type="submit" class="btn" :disabled="busy || !agreed">{{ busy ? '建立中…' : '同意並建立帳號' }}</button>
    </template>
  </AppSheet>
</template>

<style scoped>
.sheet-hint {
  margin: 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.terms {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
  counter-reset: term;
  border-top: 2px solid var(--ink);
  font-size: 0.9375rem;
  line-height: 1.65;
}
.terms li {
  display: grid;
  grid-template-columns: 2.2em minmax(0, 1fr);
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  counter-increment: term;
}
.terms li::before {
  content: counter(term, decimal-leading-zero);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  line-height: 1.9;
  color: var(--ink-3);
}
.agree {
  display: flex;
  gap: 12px;
  align-items: center;
  font-weight: 700;
  cursor: pointer;
}
.linkish {
  padding: 6px 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.875rem;
  color: var(--ink-3);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.linkish:hover:not(:disabled) {
  color: var(--ink);
}
</style>
