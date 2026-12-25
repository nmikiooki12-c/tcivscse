<script setup>
// 正式開放（v1.0.0）後，每台裝置第一次打開科網看到的歡迎畫面，像新手機第一次開機的「你好」。
// 只有一個畫面：中間「你好」「Hello」一直輪流換；第一輪（你好 → Hello）播完，下面浮出「開始使用」。
// 點畫面任何地方可以讓按鈕直接出來。看過記在這台裝置（localStorage cse-welcome）。
// 什麼時候播：開放後前兩天（到 12-23 08:00，beta.js welcomeForAll）每台裝置第一次打開都播；
// 之後只有新帳號同意條款、建立帳號那一刻播（auth state.justCreated），不管這台裝置看過沒。
// 開放時間（BETA.OPEN_AT）前不出現；預覽網址加 ?welcome=1 直接看。
// 關掉之後才輪到新手教學（TourGuide 會等 welcomeOpen 變 false，第一頁選語言和外觀）。
// 聖誕節當天（12/25，src/constants/xmas.js）：每台裝置第一次打開播聖誕版，「聖誕快樂」「Merry Christmas」，
// 松綠到燭光金的字，按鈕「進入科網」，看過記在 cse-welcome-xmas（跟平常的歡迎畫面分開記）。預覽網址 ?xmas=25&welcome=1 看。
// 元旦（1/1，src/constants/newyear.js）同一套：「新年快樂」「Happy New Year」，記在 cse-welcome-ny。預覽網址 ?ny=1&welcome=1 看。
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { isOpen, welcomeForAll } from '@/constants/beta'
import { useAuth } from '@/stores/auth'
import { canForce } from '@/utils/mobileApp'
import { reducedMotion } from '@/utils/motion'
import { splashDone } from '@/utils/splash'
import { welcomeOpen } from '@/composables/useWelcome'
import { xmasOn, xmasDaysLeft } from '@/constants/xmas'
import { nyOn, nyArrived, nyDay } from '@/constants/newyear'

const KEY = 'cse-welcome'
const VERSION = '1'
const HELLO = [
  { text: '你好', lang: 'zh-Hant' },
  { text: 'Hello', lang: 'en' }
]
const MERRY = [
  { text: '聖誕快樂', lang: 'zh-Hant' },
  { text: 'Merry Christmas', lang: 'en' }
]
const NEWYEAR = [
  { text: '新年快樂', lang: 'zh-Hant' },
  { text: 'Happy New Year', lang: 'en' }
]
// 節日當天播自己的版本：字、記在哪裡、看過的記號
const FEASTS = {
  xmas: { words: MERRY, key: 'cse-welcome-xmas', mark: '2026', label: '聖誕快樂' },
  ny: { words: NEWYEAR, key: 'cse-welcome-ny', mark: '2027', label: '新年快樂' }
}
const feastToday = () => (xmasOn.value && xmasDaysLeft.value === 0 ? 'xmas' : nyOn.value && nyArrived.value && nyDay.value === 1 ? 'ny' : '')
const feast = ref('')
let WORDS = HELLO
const open = ref(false)
const word = ref(0)
const ready = ref(false) // 「開始使用」出來了沒
const leaving = ref(false)
// 從等待頁到點開放進來的（index.html 加了 sp-skip）：「你好」從模糊慢慢浮出，接住等待頁淡出的那一下
const arriving = typeof document !== 'undefined' && document.documentElement.classList.contains('sp-skip')
const btn = ref(null)
let loop = 0
let reveal = 0

function seen() {
  try {
    return localStorage.getItem(KEY) === VERSION
  } catch {
    return true
  }
}
function showButton() {
  if (ready.value) return
  clearTimeout(reveal)
  ready.value = true
  setTimeout(() => btn.value?.focus({ preventScroll: true }), 400)
}
function finish() {
  try {
    const f = FEASTS[feast.value]
    if (f) localStorage.setItem(f.key, f.mark)
    else localStorage.setItem(KEY, VERSION)
  } catch {}
  clearInterval(loop)
  leaving.value = true
  setTimeout(() => {
    open.value = false
    welcomeOpen.value = false
  }, reducedMotion() ? 0 : 520)
}

async function play(kind = '') {
  if (open.value) return
  feast.value = kind
  WORDS = FEASTS[kind]?.words ?? HELLO
  word.value = 0
  ready.value = false
  leaving.value = false
  welcomeOpen.value = true
  open.value = true
  await splashDone()
  if (reducedMotion()) return showButton()
  loop = setInterval(() => (word.value = (word.value + 1) % WORDS.length), 2200)
  reveal = setTimeout(showButton, 3400)
}

onMounted(() => {
  const force = canForce() && new URLSearchParams(location.search).get('welcome') === '1'
  const kind = feastToday()
  let feastSeen = true
  try {
    feastSeen = !kind || localStorage.getItem(FEASTS[kind].key) === FEASTS[kind].mark
  } catch {}
  if (kind && (force || !feastSeen)) play(kind)
  else if (force || (welcomeForAll() && !seen())) play()
})
// 前兩天以後：建立新帳號（同意條款）的那一刻播
const { state } = useAuth()
watch(
  () => state.justCreated,
  (t) => {
    if (t && isOpen() && !welcomeForAll()) play()
  }
)
onBeforeUnmount(() => {
  clearInterval(loop)
  clearTimeout(reveal)
})
</script>

<template>
  <div
    v-if="open"
    class="welcome"
    :class="{ 'is-leaving': leaving, 'is-arriving': arriving, 'is-xmas': feast === 'xmas', 'is-ny': feast === 'ny' }"
    role="dialog"
    aria-modal="true"
    :aria-label="FEASTS[feast]?.label ?? '歡迎來到科網'"
    @click="showButton"
  >
    <div class="stage" data-no-i18n>
      <Transition name="hello" mode="out-in">
        <p :key="word" class="hello" :class="{ 'hello--en': WORDS[word].lang === 'en' }" :lang="WORDS[word].lang">{{ WORDS[word].text }}</p>
      </Transition>
    </div>
    <div class="foot">
      <Transition name="go">
        <button v-if="ready" ref="btn" type="button" class="btn go" @click.stop="finish">{{ feast ? '進入科網' : '開始使用' }}</button>
      </Transition>
    </div>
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
.welcome.is-arriving .stage {
  animation: arrive 0.9s var(--ease-out) both;
}
@keyframes arrive {
  from {
    opacity: 0;
    transform: scale(0.94);
    filter: blur(10px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .welcome.is-arriving .stage {
    animation: none;
  }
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
/* 聖誕節當天：松綠到燭光金；英文比較長，字小一點 */
.is-xmas .hello {
  background-image: linear-gradient(100deg, var(--xmas-pine) 10%, var(--xmas-gold) 55%, var(--xmas-pine) 90%);
}
:root[data-theme='dark'] .is-xmas .hello {
  background-image: linear-gradient(100deg, #9ccdb5 10%, var(--xmas-gold) 55%, #9ccdb5 90%);
}
/* 元旦：平常的紫到日出的橘 */
.is-ny .hello {
  background-image: linear-gradient(100deg, var(--brand) 10%, #ff8b3d 55%, var(--brand) 90%);
}
.is-ny .hello--en,
.is-xmas .hello--en {
  font-size: clamp(3rem, 11vw, 6.5rem);
}
.hello--en {
  font-weight: 700;
  letter-spacing: -0.04em;
}
.stage {
  display: grid;
  place-items: center;
  min-height: 1.3em;
  font-size: clamp(4.5rem, 16vw, 9rem);
}
.foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(clamp(48px, 14vh, 120px) + env(safe-area-inset-bottom));
  display: grid;
  place-items: center;
  min-height: 52px;
}
.go {
  min-width: 200px;
  min-height: 52px;
  border-radius: 26px;
  font-size: 1rem;
}
.go-enter-active {
  transition: opacity 0.6s var(--ease-out), transform 0.6s var(--ease-out), filter 0.6s var(--ease-out);
}
.go-enter-from {
  opacity: 0;
  transform: translateY(16px);
  filter: blur(4px);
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
@media (prefers-reduced-motion: reduce) {
  .welcome,
  .hello-enter-active,
  .hello-leave-active,
  .go-enter-active {
    transition: opacity 0.2s ease;
  }
}
</style>
