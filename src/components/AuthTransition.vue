<script setup>
// 登入、登出的過場（狀態在 src/stores/authFx.js）。
// 登出：先問「要登出嗎？」，確認後整個畫面淡成「已登出」，換好內容再淡回來。
// 登入：自己按登入成功後（已經有帳號的人），淡入頭像和「歡迎回來，名字」，一下子就退掉；點一下也能直接關。
import { onMounted, watch } from 'vue'
import { canForce } from '@/utils/mobileApp'
import AppSheet from '@/components/AppSheet.vue'
import LogoMark from '@/components/LogoMark.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { useAuth } from '@/stores/auth'
import { authFx, confirmLogout, playWelcome, hideFx } from '@/stores/authFx'

const { state } = useAuth()

// 按了登入、而且帳號真的進來了（沒被擋下）才播
watch(
  () => [state.justSignedIn, state.user?.uid],
  ([at, uid]) => {
    if (!at || !uid) return
    state.justSignedIn = 0
    // 新帳號（還要同意條款）不說「歡迎回來」：接著是建立帳號的兩步，之後有「你好」歡迎畫面
    if (Date.now() - at < 15000 && !state.needsTerms) playWelcome()
  }
)
// 被擋下登出了：歡迎畫面馬上收掉，讓說明頁出來
watch(
  () => state.user,
  (u) => !u && authFx.show === 'in' && hideFx()
)
// 預覽網址（只有預覽站）加 ?fx=ask／out／in 可以直接看三個畫面
onMounted(() => {
  const f = canForce() ? new URLSearchParams(location.search).get('fx') : null
  if (f === 'ask') authFx.confirm = true
  else if (f === 'out' || f === 'in') authFx.show = f
})
</script>

<template>
  <AppSheet :open="authFx.confirm" title="要登出嗎？" @close="authFx.confirm = false" @submit="confirmLogout">
    <p class="ask">登出後看不到自己班的課表和通知。之後用學校帳號再登入就好。</p>
    <template #actions>
      <span class="spacer"></span>
      <button type="button" class="btn btn--plain" @click="authFx.confirm = false">取消</button>
      <button type="submit" class="btn">登出</button>
    </template>
  </AppSheet>

  <Teleport to="body">
    <Transition name="afx">
      <div v-if="authFx.show" class="afx" role="status" aria-live="polite" @click="authFx.show === 'in' && hideFx()">
        <div v-if="authFx.show === 'in'" class="afx-inner">
          <UserAvatar :photo="state.photo" :google-photo="state.user?.googlePhoto" :size="72" class="afx-avatar" />
          <p class="afx-small">歡迎回來</p>
          <p class="afx-big">{{ state.user?.displayName }}</p>
        </div>
        <div v-else class="afx-inner">
          <LogoMark :size="52" class="afx-logo" />
          <p class="afx-big">已登出</p>
          <p class="afx-small">下次見</p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.ask {
  margin: 0;
  color: var(--ink-2);
  line-height: 1.6;
}
.spacer {
  flex: 1;
}
.afx {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: center;
  background: var(--bg);
  color: var(--ink);
}
.afx-inner {
  display: grid;
  justify-items: center;
  gap: 6px;
  text-align: center;
  padding: 24px;
}
.afx-avatar,
.afx-logo {
  margin-bottom: 10px;
}
.afx-small {
  margin: 0;
  font-size: 0.9rem;
  color: var(--ink-2);
}
.afx-big {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

/* 整層淡入淡出；裡面的東西晚一點點、從下面浮上來 */
.afx-enter-active {
  transition: opacity 240ms var(--ease-out);
}
.afx-leave-active {
  transition: opacity 280ms var(--ease-out);
}
.afx-enter-from,
.afx-leave-to {
  opacity: 0;
}
.afx-enter-active .afx-inner > * {
  animation: afx-rise 420ms var(--ease-out) both;
}
.afx-enter-active .afx-inner > :nth-child(2) {
  animation-delay: 60ms;
}
.afx-enter-active .afx-inner > :nth-child(3) {
  animation-delay: 110ms;
}
@keyframes afx-rise {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.96);
  }
}
@media (prefers-reduced-motion: reduce) {
  .afx-enter-active .afx-inner > * {
    animation: none;
  }
}
</style>
