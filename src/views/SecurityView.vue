<script setup>
// 資安回報 /security：發現科網的資安漏洞從這裡私下告訴管理員。跟內部測試無關，正式開放後也一直保留。
// 用學校帳號登入才能從網站送（存在 securityReports，只有 admin 看得到、同一個帳號 10 分鐘一則）；
// 沒有學校帳號、或登不進來的人寄信給 SECURITY.CONTACT。原則和信箱在 src/constants/security.js。
import { computed, ref, watch } from 'vue'
import GoogleMark from '@/components/GoogleMark.vue'
import { useRoute } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import FeedbackForm from '@/components/FeedbackForm.vue'
import { SECURITY, SECURITY_RULES } from '@/constants/security'
import { useAuth, signIn } from '@/stores/auth'
import { myLastSecurityReport, sendSecurityReport } from '@/stores/securityReports'
import { reducedMotion } from '@/utils/motion'

const route = useRoute()
const { state, isSignedIn } = useAuth()

const where = ref(typeof route.query.from === 'string' ? route.query.from.slice(0, 300) : '')
const text = ref('')
const sending = ref(false)
const done = ref(false)
const error = ref('')
const left = computed(() => SECURITY.MAX_TEXT - text.value.length)

// 上一次送出的時間：10 分鐘內再送會被規則擋，先在畫面上說
const lastAt = ref(null)
watch(
  isSignedIn,
  async (yes) => {
    lastAt.value = yes ? await myLastSecurityReport() : null
  },
  { immediate: true }
)
const waitMinutes = () => {
  if (!lastAt.value) return 0
  const ms = lastAt.value.getTime() + SECURITY.GAP_MINUTES * 60000 - Date.now()
  return ms > 0 ? Math.ceil(ms / 60000) : 0
}

// 「功能回報」連結：捲到最下面那張卡片（留出上方的空間）
function toFeedback() {
  const el = document.getElementById('feedback')
  if (!el) return
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: reducedMotion() ? 'auto' : 'smooth' })
  history.replaceState(history.state, '', '#feedback')
}

async function submit() {
  if (!text.value.trim() || sending.value) return
  error.value = ''
  const wait = waitMinutes()
  if (wait) {
    error.value = `每 ${SECURITY.GAP_MINUTES} 分鐘只能送一則，請 ${wait} 分鐘後再送。急的話可以直接寄信。`
    return
  }
  sending.value = true
  try {
    await sendSecurityReport({ where: where.value, text: text.value })
    lastAt.value = new Date()
    where.value = ''
    text.value = ''
    done.value = true
  } catch (e) {
    console.error(e)
    error.value =
      e?.code === 'permission-denied'
        ? `送不出去：可能是 ${SECURITY.GAP_MINUTES} 分鐘內已經送過一則。也可以直接寄信。`
        : '送不出去，請檢查網路後再試一次，或直接寄信。'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <main class="page">
    <PageHero title="資安回報">
      <p class="hero-lead">發現科網的資安漏洞，例如看得到不該看的資料、改得到不該改的東西，請從這裡私下告訴我們。</p>
    </PageHero>

    <div class="sheet">
      <section class="glass gcard" aria-labelledby="sec-rules">
        <div class="gcard-head"><h2 id="sec-rules" class="gcard-title">回報前請先看</h2></div>
        <ol class="rules">
          <li v-for="(r, i) in SECURITY_RULES" :key="i">{{ r }}</li>
        </ol>
        <p class="notice">一般的錯字、跑版或建議，不用走這裡，用最下面的<a href="#feedback" class="jump" @click.prevent="toFeedback">功能回報</a>或跟科學會說就好。</p>
      </section>

      <section class="glass gcard" aria-labelledby="sec-form">
        <div class="gcard-head"><h2 id="sec-form" class="gcard-title">回報</h2></div>

        <template v-if="!isSignedIn">
          <p class="lead">用學校帳號登入，就可以直接在這裡送出，只有網站管理員看得到。</p>
          <button class="btn" type="button" :disabled="!state.ready || state.busy" @click="signIn"><GoogleMark />用學校帳號登入</button>
          <p class="muted alt">沒有學校帳號，或是登不進來：寄信到 <a :href="`mailto:${SECURITY.CONTACT}`" class="num">{{ SECURITY.CONTACT }}</a>，主旨寫「科網資安回報」。</p>
        </template>

        <div v-else-if="done" class="done" role="status">
          <p class="done-title">收到了，謝謝你。</p>
          <p class="muted">只有網站管理員看得到這則回報。我們確認之後會用你的學校信箱聯絡你；修好之前請先不要公開。</p>
          <button class="btn btn--plain" type="button" @click="done = false">再回報一個</button>
        </div>

        <form v-else class="form" @submit.prevent="submit">
          <label class="field">
            <span class="field-label">在哪裡？（可以不填）</span>
            <input v-model="where" class="input" maxlength="300" placeholder="例如：/fees，或是後台的「權限」分頁" />
          </label>
          <label class="field">
            <span class="field-label">發生什麼事、怎麼重現？</span>
            <textarea v-model="text" class="textarea" :maxlength="SECURITY.MAX_TEXT" placeholder="例如：沒登入也能打開某個網址看到校內公告。步驟：1. 登出 2. 打開…"></textarea>
            <span class="field-hint">寫出步驟、你看到了什麼、可能影響誰。不要貼上別人的個人資料或密碼。還可以打 {{ left }} 字</span>
          </label>
          <p class="muted">會一起送出你的學校信箱和裝置類型（不含 IP）。同一個帳號每 {{ SECURITY.GAP_MINUTES }} 分鐘可以送一則。</p>
          <p v-if="error" class="form-error" role="alert">{{ error }}</p>
          <div class="actions">
            <button :aria-busy="sending" class="btn" :disabled="sending || !text.trim()">{{ sending ? '送出中…' : '送出資安回報' }}</button>
          </div>
          <p class="muted alt">也可以寄信到 <a :href="`mailto:${SECURITY.CONTACT}`" class="num">{{ SECURITY.CONTACT }}</a>。</p>
        </form>
      </section>

      <!-- 功能回報：放在資安回報下面（壞掉的地方、建議），送到後台「問題回報」 -->
      <section id="feedback" class="glass gcard" aria-labelledby="sec-feedback">
        <div class="gcard-head">
          <h2 id="sec-feedback" class="gcard-title">功能回報</h2>
          <span class="gcard-note">壞掉的地方、想要的功能</span>
        </div>
        <FeedbackForm />
      </section>
    </div>
  </main>
</template>

<style scoped>
.rules {
  display: grid;
  gap: 10px;
  max-width: 760px;
  margin: 0 0 20px;
  padding-left: 1.4em;
  line-height: 1.75;
}
.lead {
  margin-bottom: 16px;
}
.alt {
  margin-top: 16px;
  font-size: 0.875rem;
}
.jump,
.alt a {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.form {
  display: grid;
  gap: 16px;
  max-width: 760px;
}
.form .muted {
  font-size: 0.875rem;
}
.actions {
  display: flex;
  gap: 8px;
}
.done {
  display: grid;
  gap: 12px;
  max-width: 760px;
  justify-items: start;
}
.done-title {
  font-size: 1.25rem;
  font-weight: 800;
}
</style>
