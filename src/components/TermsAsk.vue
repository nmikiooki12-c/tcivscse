<script setup>
// 新帳號第一次登入（等於註冊）分兩步：
//   1. 確認資料：用哪個 Google 帳號、名字、從帳號看出來的身分（資訊科幾年幾班幾號／老師帳號）。不對就換帳號
//   2. 使用條款：讀完、勾選同意，才建立帳號（users/{uid}）。不同意就登出
// 已經有帳號、但同意的是舊版條款的人（state.termsUpdate），只看第 2 步，按同意就更新同意的版本。條款內容在 src/constants/terms.js。
// 預覽網址加 ?demo=signup 可以用假資料看這兩步（不會建立帳號；正式站沒有這個功能）。
import { computed, ref, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { useAuth, acceptTerms, signOut } from '@/stores/auth'
import { TERMS } from '@/constants/terms'
import { isStaffEmail, studentClassOf } from '@/utils/studentClass'
import { canForce } from '@/utils/mobileApp'

const { state } = useAuth()
const demo = ref(canForce() && new URLSearchParams(location.search).get('demo') === 'signup')
const DEMO_USER = { email: 'u410612@tcivs.tc.edu.tw', displayName: '王小明', googlePhoto: '' }
const user = computed(() => (demo.value ? DEMO_USER : state.user))
const update = computed(() => !demo.value && !!state.user && state.termsUpdate && !state.needsTerms)
const open = computed(() => demo.value || (!!state.user && (state.needsTerms || state.termsUpdate)))
const step = ref('confirm') // 'confirm' | 'terms'
const agreed = ref(false)
const busy = ref(false)
const error = ref('')
watch(
  () => state.needsTerms || state.termsUpdate,
  (v) => {
    if (v) {
      agreed.value = false
      step.value = state.termsUpdate && !state.needsTerms ? 'terms' : 'confirm'
      error.value = ''
    }
  }
)

// 從帳號看出來的身分（班級之後可以在「我的帳號」改）
const who = computed(() => {
  const email = user.value?.email ?? ''
  const c = studentClassOf(email)
  if (c) return { label: '資訊科學生', value: `${c.name}${c.seat ? ` ${c.seat} 號` : ''}`, note: `${c.entryYear} 學年入學` }
  if (isStaffEmail(email)) return { label: '老師／職員帳號', value: '下一步之後會問您是哪位老師', note: '' }
  return { label: '學生帳號', value: '看不出是資訊科的班級', note: '內部測試期間只開放資訊科' }
})

async function submit() {
  if (step.value === 'confirm') {
    step.value = 'terms'
    return
  }
  if (!agreed.value) return (error.value = '請先勾選「我已閱讀並同意」')
  if (demo.value) return (demo.value = false)
  busy.value = true
  error.value = ''
  try {
    await acceptTerms()
  } catch (err) {
    console.error(err)
    error.value = update.value ? '沒有存成功，請再試一次。' : '帳號沒有建立成功，請再試一次。'
  } finally {
    busy.value = false
  }
}
async function decline() {
  if (busy.value) return
  if (demo.value) return (demo.value = false)
  await signOut()
}
</script>

<template>
  <AppSheet
    :open="open"
    :kicker="update ? '條款更新' : step === 'confirm' ? '第一次登入・1／2' : '第一次登入・2／2'"
    :title="update ? '使用條款更新了' : step === 'confirm' ? '確認你的資料' : '使用條款'"
    :busy="busy"
    @close="decline"
    @submit="submit"
  >
    <template v-if="step === 'confirm'">
      <p class="sheet-hint">科網會用這個帳號建立你的帳號。資料對了再按下一步，不對就換一個帳號登入。</p>
      <div class="who glass-inset">
        <UserAvatar :photo="''" :google-photo="user?.googlePhoto" :name="user?.displayName" :size="56" />
        <div class="who-text">
          <p class="who-name">{{ user?.displayName }}</p>
          <p class="who-mail">{{ user?.email }}</p>
        </div>
      </div>
      <dl class="facts glass-inset">
        <div>
          <dt>身分</dt>
          <dd>{{ who.label }}</dd>
        </div>
        <div>
          <dt>{{ who.label === '資訊科學生' ? '班級' : '說明' }}</dt>
          <dd>{{ who.value }}<span v-if="who.note" class="fact-note">{{ who.note }}</span></dd>
        </div>
      </dl>
      <p class="sheet-hint small">名字、頭像和班級之後都可以在「我的帳號」改。</p>
    </template>

    <template v-else>
      <p class="sheet-hint">{{ update ? '使用條款最近加了三件事：最後上線時間、小遊戲排行榜和活動報名各會記什麼。讀完按同意就可以繼續用。' : '請讀完下面的使用條款，同意後才會建立帳號。' }}</p>
      <ol class="terms glass-inset">
        <li v-for="(t, i) in TERMS" :key="i">{{ t }}</li>
      </ol>
      <label class="agree glass-inset">
        <input v-model="agreed" type="checkbox" />
        <span>我已閱讀並同意以上使用條款</span>
      </label>
    </template>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <template v-if="step === 'confirm'">
        <button type="button" class="linkish" @click="decline">不是我，換帳號</button>
        <span class="spacer"></span>
        <button type="submit" class="btn">資料正確，下一步</button>
      </template>
      <template v-else>
        <button v-if="!update" type="button" class="linkish" :disabled="busy" @click="step = 'confirm'">上一步</button>
        <button type="button" class="linkish" :disabled="busy" @click="decline">不同意，登出</button>
        <span class="spacer"></span>
        <button :aria-busy="busy" type="submit" class="btn" :disabled="busy || !agreed">{{ update ? (busy ? '儲存中…' : '同意') : busy ? '建立中…' : '同意並建立帳號' }}</button>
      </template>
    </template>
  </AppSheet>
</template>

<style scoped>
.sheet-hint.small {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.who {
  display: flex;
  align-items: center;
  gap: 14px;
}
.who-text {
  min-width: 0;
}
.who-name {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 800;
}
.who-mail {
  margin: 2px 0 0;
  font-variant-numeric: tabular-nums;
  font-size: 0.8125rem;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.facts {
  display: grid;
  margin: 0;
  border-top: 2px solid var(--ink);
}
.facts > div {
  display: grid;
  grid-template-columns: 5em minmax(0, 1fr);
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.facts dt {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.facts dd {
  margin: 0;
  font-weight: 700;
}
/* 手機版：名字和身分放進同一張白色卡片 */
.m-app .who {
  padding: 16px;
  border-radius: 22px 22px 0 0;
  border-bottom: 0 !important;
  background: var(--glass-bg);
}
.m-app .facts {
  margin-top: -18px;
  padding: 0 16px 4px;
  border-top: 0;
  border-radius: 0 0 22px 22px;
  border-top: 0 !important;
  box-shadow: none !important;
  background: var(--glass-bg);
}
.m-app .facts > div:first-child {
  border-top: 1px solid var(--line);
}
.m-app .facts > div:last-child {
  border-bottom: 0;
}
.fact-note {
  display: block;
  margin-top: 2px;
  font-size: 0.8125rem;
  font-weight: 400;
  color: var(--ink-3);
}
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
/* 手機版：條款和勾選都放進白色卡片，勾選那一行整行都按得到 */
.m-app .terms {
  padding: 4px 16px;
  border-top: 0;
  border-radius: 22px;
  background: var(--glass-bg);
}
.m-app .terms li:last-child {
  border-bottom: 0;
}
.m-app .agree {
  min-height: 56px;
  padding: 0 16px;
  border-radius: 18px;
  background: var(--glass-bg);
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
