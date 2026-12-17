<script setup>
// 正式開放（v1.0.0）後，每台裝置第一次打開科網看到的歡迎畫面，像新手機第一次開機的「你好」。
// 流程：「你好」→「Hello」→ 標誌和一句話 →「開始使用」。點任何地方可以直接跳到最後一步。
// 看過記在這台裝置（localStorage cse-welcome）。開放時間（BETA.OPEN_AT）前不出現；預覽網址加 ?welcome=1 直接看。
// 關掉之後才輪到新手教學（TourGuide 會等 welcomeOpen 變 false）。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { BETA } from '@/constants/beta'
import { canForce } from '@/utils/mobileApp'
import { reducedMotion } from '@/utils/motion'
import { splashDone } from '@/utils/splash'
import { welcomeOpen } from '@/composables/useWelcome'
import LogoMark from '@/components/LogoMark.vue'

const KEY = 'cse-welcome'
const VERSION = '1'
const open = ref(false)
const step = ref(0) // 0 你好、1 Hello、2 歡迎
const leaving = ref(false)
const btn = ref(null)
let timers = []

function seen() {
  try {
    return localStorage.getItem(KEY) === VERSION
  } catch {
    return true
  }
}
function toEnd() {
  timers.forEach(clearTimeout)
  timers = []
  step.value = 2
  setTimeout(() => btn.value?.focus(), 400)
}
function finish() {
  try {
    localStorage.setItem(KEY, VERSION)
  } catch {}
  leaving.value = true
  setTimeout(() => {
    open.value = false
    welcomeOpen.value = false
  }, reducedMotion() ? 0 : 520)
}

onMounted(async () => {
  const force = canForce() && new URLSearchParams(location.search).get('welcome') === '1'
  if (!force && (seen() || Date.now() < BETA.OPEN_AT.getTime())) return
  welcomeOpen.value = true
  open.value = true
  await splashDone()
  if (reducedMotion()) return toEnd()
  timers = [setTimeout(() => (step.value = 1), 1700), setTimeout(toEnd, 3400)]
})
onBeforeUnmount(() => timers.forEach(clearTimeout))
</script>

<template>
  <div
    v-if="open"
    class="welcome"
    :class="{ 'is-leaving': leaving }"
    role="dialog"
    aria-modal="true"
    aria-label="歡迎來到科網"
    @click="step < 2 && toEnd()"
  >
    <Transition name="hello" mode="out-in">
      <p v-if="step === 0" key="zh" class="hello" lang="zh-Hant">你好</p>
      <p v-else-if="step === 1" key="en" class="hello hello--en" lang="en">Hello</p>
      <div v-else key="end" class="end">
        <span class="mark"><LogoMark :size="56" /></span>
        <h1 class="title">歡迎來到科網</h1>
        <p class="lead">台中高工資訊科的課表、行事曆、公告和競賽成績，現在都在這裡。</p>
        <button ref="btn" type="button" class="btn go" @click.stop="finish">開始使用</button>
      </div>
    </Transition>
    <p v-if="step < 2" class="skip" aria-hidden="true">點一下繼續</p>
  </div>
</template>

<style scoped>
.welcome {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: grid;
  place-items: center;
  padding: 32px var(--gutter, 24px);
  background: var(--bg);
  text-align: center;
  transition: opacity 0.5s var(--ease-out), transform 0.5s var(--ease-out);
}
.welcome.is-leaving {
  opacity: 0;
  transform: scale(1.02);
  pointer-events: none;
}
/* 你好／Hello：品牌紫的漸層字，像手寫一樣從模糊、鬆散收成清楚 */
.hello {
  margin: 0;
  font-size: clamp(4.5rem, 16vw, 9rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  background: linear-gradient(100deg, var(--brand) 10%, var(--brand-light, #b69cff) 55%, var(--brand) 90%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.hello--en {
  font-weight: 700;
  letter-spacing: -0.04em;
}
.end {
  display: grid;
  justify-items: center;
  max-width: 30rem;
}
.mark {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: 28px;
  background: var(--brand);
  color: #fff;
  animation: pop 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.title {
  margin: 28px 0 0;
  font-size: clamp(1.875rem, 5vw, 2.5rem);
  font-weight: 800;
  line-height: 1.25;
  animation: up 0.6s var(--ease-out) 0.12s both;
}
.lead {
  margin: 12px 0 0;
  text-wrap: balance;
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--ink-2);
  animation: up 0.6s var(--ease-out) 0.2s both;
}
.go {
  min-width: 200px;
  min-height: 52px;
  margin-top: 36px;
  border-radius: 26px;
  font-size: 1rem;
  animation: up 0.6s var(--ease-out) 0.3s both;
}
.skip {
  position: absolute;
  bottom: calc(28px + env(safe-area-inset-bottom));
  left: 0;
  right: 0;
  margin: 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}

.hello-enter-active {
  transition: opacity 0.7s var(--ease-out), filter 0.7s var(--ease-out), letter-spacing 0.9s var(--ease-out);
}
.hello-leave-active {
  transition: opacity 0.35s ease, filter 0.35s ease;
}
.hello-enter-from {
  opacity: 0;
  filter: blur(10px);
  letter-spacing: 0.18em;
}
.hello-leave-to {
  opacity: 0;
  filter: blur(6px);
}
@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
}
@keyframes up {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .welcome,
  .hello-enter-active,
  .hello-leave-active {
    transition: opacity 0.2s ease;
  }
  .mark,
  .title,
  .lead,
  .go {
    animation: none;
  }
}
</style>
