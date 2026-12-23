<script setup>
// 活動報名：/signup 列出還沒辦的活動，/signup/:id 只看一場（科幹分享連結用）。資料和規則見 src/stores/signups.js。
import { computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import SignupCard from '@/components/SignupCard.vue'
import GoogleMark from '@/components/GoogleMark.vue'
import { signIn, useAuth } from '@/stores/auth'
import { isDemo, useSignups } from '@/stores/signups'
import { usePageTitle } from '@/utils/pageTitle'

const props = defineProps({ id: { type: String, default: '' } })
const { state, isSignedIn } = useAuth()
const { upcoming, status } = useSignups()
const one = computed(() => (props.id ? upcoming.value.find((s) => s.id === props.id) ?? null : null))
const items = computed(() => (props.id ? (one.value ? [one.value] : []) : upcoming.value))
const needLogin = computed(() => state.ready && !isSignedIn.value && !isDemo.value)
usePageTitle(() => props.id, () => one.value?.title)
</script>

<template>
  <main class="page">
    <PageHero title="活動報名">
      <p class="hero-lead">按一下就報好，截止前都可以自己取消。</p>
    </PageHero>
    <div class="sheet signup-page">
      <section v-if="needLogin" class="glass gcard">
        <div class="gcard-head"><h2 class="gcard-title">登入後才看得到活動</h2></div>
        <p class="muted">用學校帳號登入，報名時會自動帶你的名字和班級，不用填表。</p>
        <p v-if="state.error" class="form-error" role="alert">{{ state.error }}</p>
        <p><button type="button" class="btn" :disabled="state.busy" @click="signIn"><GoogleMark />用學校帳號登入</button></p>
      </section>
      <p v-else-if="status === 'loading'" class="empty">載入中…</p>
      <p v-else-if="status === 'error'" class="empty">讀不到活動，請重新整理再試一次。</p>
      <template v-else>
        <SignupCard v-for="s in items" :key="s.id" :item="s" />
        <p v-if="!items.length" class="empty">{{ id ? '找不到這場活動，可能已經辦完，或只開放資訊科報名。' : '現在沒有開放報名的活動。' }}</p>
        <p v-if="id && upcoming.length > items.length"><RouterLink to="/signup" class="btn btn--plain">看全部活動</RouterLink></p>
      </template>
    </div>
  </main>
</template>

<style scoped>
.signup-page {
  display: grid;
  gap: 16px;
}
</style>
