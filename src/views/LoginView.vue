<script setup>
// 登入／我的帳號（/login）。右上角的「登入」連到這裡，只收 @tcivs.tc.edu.tw 學校帳號，
// 第一次登入的人身分是「學生」（users/{uid}.role，規則禁止自己改）。
// 登入後：看得出班級的同學，首頁「今天」會照自己班的課表；科幹可以進後台。
// 後台沒登入時也會帶到這裡（網址有 ?next=），登入成功而且是科幹就回到原本要去的頁面。
import GoogleMark from '@/components/GoogleMark.vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import TeacherAsk from '@/components/TeacherAsk.vue'
import WeekTimetable from '@/components/WeekTimetable.vue'
import WallpaperSheet from '@/components/WallpaperSheet.vue'
import { teacherWeek } from '@/utils/teacherTimetable'
import PushRow from '@/components/PushRow.vue'
import { pushDemo } from '@/utils/push'
import UserAvatar from '@/components/UserAvatar.vue'
import { useAuth, signIn, setMyPhoto, updateMyProfile } from '@/stores/auth'
import { askLogout } from '@/stores/authFx'
import { SCHOOL_DOMAIN } from '@/constants/school'
import { CLASS_CHOICES, classOfUser, studentClassOf } from '@/utils/studentClass'
import { compressImage } from '@/utils/compressImage'
import CountdownPicker from '@/components/CountdownPicker.vue'
import EggProgress from '@/components/eggs/EggProgress.vue'
import { usePrefs, HOME_SECTIONS } from '@/stores/prefs'
import { resolveCountdowns } from '@/utils/countdowns'
import { useEvents, useSettings } from '@/stores/content'
import { eventCoversDay, startOfDay } from '@/utils/date'
import { canForce } from '@/utils/mobileApp'
import { theme, themeMode, setThemeMode } from '@/stores/theme'
import { lang, setLang } from '@/i18n'
import { motionReducedBySite, setReducedMotion } from '@/utils/motion'
import { EGGS, found } from '@/eggs'

const route = useRoute()
const router = useRouter()
const { state, isAvailable, isSignedIn, isOfficer, isStaff, teacherName } = useAuth()

const ROLE_NAME = { student: '學生', officer: '科幹', admin: '管理員' }
const myClass = computed(() => classOfUser(state.user?.email, state.classCode))
const emailClass = computed(() => studentClassOf(state.user?.email))

// 老師帳號：我是哪位老師、我的課表（資訊科班級的課，從班級課表反過來整理）
const teacherAskOpen = ref(false)
const timetable = shallowRef(null)
watch(
  () => teacherName.value || myClass.value?.code,
  async (n) => {
    if (n && !timetable.value) timetable.value = (await import('@/data/timetable.json')).default
  },
  { immediate: true }
)
// 老師：從班級課表反過來整理；學生：自己班的課表（跟首頁「今天」同一個班）
const myWeek = computed(() => {
  if (!timetable.value) return null
  if (teacherName.value) return teacherWeek(timetable.value, teacherName.value)
  const days = myClass.value && timetable.value.classes?.[myClass.value.code]?.days
  return days && Object.keys(days).length ? days : null
})

// 課表桌布。預覽網址加 ?wall=C305201（班級代碼）不用登入就能看
const wallOpen = ref(false)
// 預覽網址 ?eggs=1：看彩蛋和排行榜的樣子（假資料）
const boardDemo = canForce() && new URLSearchParams(location.search).get('eggs') === '1'
if (boardDemo) setTimeout(() => (found.value = { snake: new Date().toISOString(), merge: new Date().toISOString() }), 1500)
const wallDemo = canForce() ? new URLSearchParams(location.search).get('wall') : ''
if (wallDemo) import('@/data/timetable.json').then((m) => ((timetable.value = m.default), (wallOpen.value = true)))
const wallClass = computed(() => (wallDemo ? timetable.value?.classes?.[wallDemo] : null))
const wallDays = computed(() => wallClass.value?.days ?? myWeek.value ?? {})
const wallTitle = computed(() => wallClass.value?.name ?? (teacherName.value ? `${teacherName.value}老師` : myClass.value?.name ?? ''))
const wallTerm = computed(() => timetable.value?.term?.replace('課表', '').replace('第1', '上').replace('第2', '下') ?? '')

// 我的資料：名字（網站上顯示的，預設是 Google 帳號的名字）和班級（預設從帳號看）
const NAME_MAX = 20
const profile = reactive({ name: '', classCode: '' })
const profileBusy = ref(false)
const profileMsg = ref('')
function loadProfile() {
  profile.name = state.user?.displayName ?? ''
  profile.classCode = state.classCode
}
watch(() => [state.user?.displayName, state.classCode], loadProfile, { immediate: true })
const profileChanged = computed(
  () => !!state.user && (profile.name.trim() !== state.user.displayName || profile.classCode !== state.classCode)
)
// 改了名字或班級才出現「儲存」（以前一直顯示、沒改時變成淡淡一顆，看起來像壞掉）
watch(profileChanged, (c) => {
  if (c) profileMsg.value = ''
})
async function saveProfile() {
  const name = profile.name.trim()
  if (!name) return (profileMsg.value = '名字不能是空的')
  if (name.length > NAME_MAX) return (profileMsg.value = `名字最多 ${NAME_MAX} 個字`)
  profileBusy.value = true
  profileMsg.value = ''
  try {
    await updateMyProfile({ displayName: name, classCode: profile.classCode })
    profileMsg.value = '已儲存'
    setTimeout(() => {
      if (profileMsg.value === '已儲存') profileMsg.value = ''
    }, 3000)
  } catch (err) {
    console.error(err)
    profileMsg.value = err.code === 'permission-denied' ? '現在還存不了，請晚一點再試。' : '沒有存成功，請再試一次。'
  } finally {
    profileBusy.value = false
  }
}

// 換頭像：在瀏覽器裁成正方形、縮到 256×256 再存（規則限制 60,000 字元）。
// 只有自己（右上角）和管理員（後台學生名單）看得到。
const photoInput = ref(null)
const photoBusy = ref(false)
const photoMsg = ref('')
async function pickPhoto(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  photoBusy.value = true
  photoMsg.value = ''
  try {
    const dataUrl = await compressImage(file, { width: 256, height: 256, maxChars: 50000 })
    await setMyPhoto(dataUrl)
    photoMsg.value = '頭像換好了'
  } catch (err) {
    console.error(err)
    photoMsg.value = err.code === 'permission-denied' ? '現在還存不了頭像，請晚一點再試。' : err.message || '換頭像失敗，請再試一次。'
  } finally {
    photoBusy.value = false
  }
}
async function setPhoto(value, done) {
  photoBusy.value = true
  photoMsg.value = ''
  try {
    await setMyPhoto(value)
    photoMsg.value = done
  } catch {
    photoMsg.value = '沒有改成功，請再試一次。'
  } finally {
    photoBusy.value = false
  }
}

// ---------- 設定：首頁倒數、首頁區塊、外觀、動態效果 ----------
// 倒數和區塊登入後存在帳號（換裝置也一樣），沒登入就存在這台裝置；外觀和動態效果只存在這台裝置
const { prefs, synced, savePrefs, isHidden } = usePrefs()
const { events } = useEvents()
// 今天是國定假日：課表那欄改寫「今天放假」
const holidayToday = computed(() => {
  if (canForce() && new URLSearchParams(location.search).get('holiday') === '1') return '行憲紀念日（預覽）'
  const d = startOfDay(new Date())
  return events.value.find((e) => e.type === 'holiday' && eventCoversDay(e, d))?.title || ''
})
const { settings } = useSettings()
const pickerOpen = ref(false)
const countdownNames = computed(() =>
  resolveCountdowns(prefs.value.countdowns.length ? prefs.value.countdowns : ['exam'], {
    examDate: settings.value.examDate,
    events: events.value
  })
    .map((c) => c.short)
    .join('、')
)
const prefsMsg = ref('')
async function toggleSection(id, show) {
  const hide = show ? prefs.value.hide.filter((x) => x !== id) : [...prefs.value.hide, id]
  prefsMsg.value = ''
  try {
    await savePrefs({ hide })
  } catch (err) {
    console.error(err)
    prefsMsg.value = '這台裝置已經換好，但沒有存進帳號，請晚一點再試。'
  }
}
async function showAllSections() {
  prefsMsg.value = ''
  try {
    await savePrefs({ hide: [] })
  } catch {
    prefsMsg.value = '這台裝置已經換好，但沒有存進帳號，請晚一點再試。'
  }
}
const lessMotion = ref(motionReducedBySite())
watch(lessMotion, (v) => setReducedMotion(v))

// 從後台被帶過來的（有 ?next=）：登入成功、而且是科幹以上，就回到原本要去的頁面
watch(
  isOfficer,
  (ok) => {
    const next = route.query.next
    // 只接受站內路徑（/ 開頭、不是 // 開頭），避免被帶去別的網站
    if (ok && typeof next === 'string' && /^\/(?![/\\])/.test(next)) router.replace(next)
  },
  { immediate: true }
)

// 分頁：電腦版左邊固定是帳號卡，右邊用玻璃切換列換課表／設定／彩蛋；手機版連帳號一起放在切換列
const isDesk = ref(typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches)
if (typeof window !== 'undefined') window.matchMedia('(min-width: 900px)').addEventListener?.('change', (e) => (isDesk.value = e.matches))
const eggCount = computed(() => EGGS.filter((e) => found.value[e.id]).length)
const tabs = computed(() => {
  const t = []
  if (!isDesk.value) t.push({ id: 'account', label: '帳號' })
  if (myWeek.value) t.push({ id: 'timetable', label: '課表' })
  t.push({ id: 'prefs', label: '設定' })
  if ((isSignedIn.value || boardDemo) && eggCount.value) t.push({ id: 'eggs', label: '彩蛋' })
  return t
})
const tabPick = ref(String(route.query.tab || '')) // 例如 /login?tab=timetable 直接看課表
const tab = computed(() => (tabs.value.some((t) => t.id === tabPick.value) ? tabPick.value : tabs.value[0].id))
// 電腦版：右邊課表、設定、彩蛋全部排下來，左邊帳號卡片跟著捲（sticky）；上面的按鈕變成跳到那一段，捲到哪一段就亮哪一個
const pickTab = (id) => {
  tabPick.value = id
  if (isDesk.value) document.getElementById(`acct-${id}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
}
let raf = 0
const onScroll = () => {
  if (!isDesk.value || raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    const line = innerHeight * 0.35
    let cur = tabs.value[0]?.id
    for (const t of tabs.value) {
      const el = document.getElementById(`acct-${t.id}`)
      if (el && el.getBoundingClientRect().top <= line) cur = t.id
    }
    if (cur && cur !== tabPick.value) tabPick.value = cur
  })
}
onMounted(() => addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => { removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) })
</script>

<template>
  <main class="page">
    <PageHero :title="isSignedIn ? '我的帳號' : '登入'">
      <p class="hero-lead">
        <template v-if="isSignedIn">首頁會照<strong>{{ teacherName ? '您的課表' : '你們班的課表' }}</strong>顯示現在上什麼，解題系統也是同一個帳號。</template>
        <template v-else>不登入也可以看整個網站。登入是為了讓首頁變成你們班的。</template>
      </p>
    </PageHero>
    <div class="sheet acct" :class="{ 'is-guest': !isSignedIn }">
      <div v-if="!isDesk && isSignedIn" class="glass gcard me">
        <UserAvatar :photo="state.photo" :google-photo="state.user.googlePhoto" :name="state.user.displayName" :size="56" />
        <div class="me-text">
          <p class="me-name">{{ state.user.displayName || state.user.email }}</p>
          <p class="me-sub">{{ teacherName ? `${teacherName}老師` : myClass?.name || '' }}<span v-if="state.role" class="me-role">{{ state.role === 'student' && teacherName ? '老師' : ROLE_NAME[state.role] }}</span></p>
        </div>
        <button type="button" class="btn btn--sm" :disabled="photoBusy" @click="photoInput.click()">{{ photoBusy ? '處理中…' : '換頭像' }}</button>
      </div>
      <section v-show="isDesk || tab === 'account'" class="glass gcard login">
        <div v-if="isSignedIn" class="gcard-head"><h2 class="gcard-title">已登入</h2></div>
        <template v-if="isSignedIn">
          <div class="photo-row">
            <UserAvatar :photo="state.photo" :google-photo="state.user.googlePhoto" :name="state.user.displayName" :size="88" />
            <div class="photo-text">
              <p class="photo-title">頭像</p>
              <p class="muted photo-note">{{ state.photo === 'none' ? '不用頭像，顯示空的頭像圖示' : state.photo ? '你自己換的' : state.user.googlePhoto ? '目前是 Google 帳號的頭像' : '目前是空的頭像圖示' }}・只有你和管理員看得到</p>
              <div class="photo-actions">
                <button :aria-busy="photoBusy" type="button" class="btn btn--sm" :disabled="photoBusy" @click="photoInput.click()">
                  {{ photoBusy ? '處理中…' : '換頭像' }}
                </button>
                <button v-if="state.photo && state.photo !== 'none' && state.user.googlePhoto" type="button" class="btn btn--sm btn--plain" :disabled="photoBusy" @click="setPhoto('', '改回 Google 帳號的頭像了')">
                  改回 Google 頭像
                </button>
                <button v-if="state.photo === 'none' && state.user.googlePhoto" type="button" class="btn btn--sm btn--plain" :disabled="photoBusy" @click="setPhoto('', '改用 Google 帳號的頭像了')">
                  用 Google 頭像
                </button>
                <button v-if="state.photo !== 'none' && (state.photo || state.user.googlePhoto)" type="button" class="btn btn--sm btn--plain" :disabled="photoBusy" @click="setPhoto('none', '不用頭像了，改成空的頭像圖示')">
                  不要頭像
                </button>
                <input ref="photoInput" type="file" accept="image/*" hidden @change="pickPhoto" />
              </div>
              <p v-if="photoMsg" class="photo-msg" role="status">{{ photoMsg }}</p>
            </div>
          </div>
          <form class="profile" @submit.prevent="saveProfile">
            <label class="field">
              <span class="field-label">名字</span>
              <input v-model="profile.name" class="input" :maxlength="NAME_MAX" autocomplete="nickname" />
            </label>
            <div v-if="isStaff" class="field">
              <span class="field-label">老師身分</span>
              <div class="teacher-row">
                <span>{{ teacherName ? `${teacherName}老師` : state.teacher === 'none' ? '不是老師' : '還沒選' }}</span>
                <button type="button" class="btn btn--sm btn--plain" @click="teacherAskOpen = true">{{ state.teacher ? '更改' : '選擇' }}</button>
              </div>
              <span class="field-hint muted">
                {{ teacherName ? '首頁「今天」和下面的課表照您在資訊科班級的課' : '選了之後首頁會照您的課表顯示' }}
              </span>
            </div>
            <label v-else class="field">
              <span class="field-label">班級</span>
              <select v-model="profile.classCode" class="input">
                <option value="">{{ emailClass ? `照帳號：${emailClass.name}` : '照帳號（看不出是哪一班）' }}</option>
                <option v-for="c in CLASS_CHOICES" :key="c.code" :value="c.code">{{ c.name }}</option>
              </select>
              <span class="field-hint muted">
                {{ myClass ? `首頁「今天」會照${myClass.name}的課表${emailClass?.seat ? `・帳號是 ${emailClass.seat} 號` : ''}` : '首頁照一般作息顯示' }}
              </span>
            </label>
            <Transition name="swap">
              <div v-if="profileChanged || profileBusy || profileMsg" class="profile-actions">
                <span v-if="profileMsg" class="photo-msg" role="status">{{ profileMsg }}</span>
                <template v-if="profileChanged || profileBusy">
                  <button type="button" class="btn btn--plain" :disabled="profileBusy" @click="loadProfile">取消</button>
                  <button :aria-busy="profileBusy" type="submit" class="btn" :disabled="profileBusy">{{ profileBusy ? '儲存中…' : '儲存' }}</button>
                </template>
              </div>
            </Transition>
          </form>
          <ul class="entries entries--ruled facts">
            <li class="entry">
              <span class="fact-label">帳號</span>
              <span>{{ state.user.email }}</span>
            </li>
            <li class="entry">
              <span class="fact-label">身分</span>
              <span>{{ state.role === 'student' && teacherName ? '老師' : ROLE_NAME[state.role] || '讀取中…' }}</span>
            </li>
          </ul>
          <div class="actions">
            <RouterLink v-if="isOfficer" to="/admin" class="btn">進後台</RouterLink>
            <RouterLink to="/sig" class="btn btn--plain">去共學社群</RouterLink>
            <button class="btn btn--plain logout" @click="askLogout">登出</button>
          </div>
          <p v-if="route.query.next && state.role && !isOfficer" class="notice">這個帳號沒有後台權限。需要的話請管理員在後台「權限」分頁幫你設定。</p>
        </template>
        <template v-else>
          <!-- 還沒登入：左邊登入，右邊是登入之後會多什麼。整頁只有這一顆主要按鈕 -->
          <div class="guest">
            <div class="guest-in">
              <h2 class="guest-title">用學校帳號登入</h2>
              <p v-if="!isAvailable" class="notice">登入功能尚未設定（缺少 Firebase 設定）。</p>
              <p v-if="state.error" class="notice" role="alert">{{ state.error }}</p>
              <button :aria-busy="state.busy" class="btn btn-google guest-btn" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
                <GoogleMark v-if="!state.busy" />{{ state.busy ? '登入中…' : '用學校 Google 帳號登入' }}
              </button>
              <p class="guest-note">只收 @{{ SCHOOL_DOMAIN }} 的帳號</p>
              <p class="guest-note">沒跳出 Google 視窗的話，請允許這個網站開啟彈出視窗。</p>
            </div>
            <dl class="guest-gets" aria-label="登入之後">
              <div><dt>今天的課</dt><dd>首頁直接寫你們班現在上什麼、下一節是什麼</dd></div>
              <div><dt>整週課表</dt><dd>可以存成手機桌布，不用打開網站也看得到</dd></div>
              <div><dt>解題系統</dt><dd>同一個帳號就能寫題目，不用另外註冊</dd></div>
              <div><dt>你的設定</dt><dd>倒數和首頁區塊跟著帳號走，換手機也一樣</dd></div>
            </dl>
          </div>
        </template>
      </section>

      <div class="side">
      <div v-if="tabs.length > 1" class="segmented acct-tabs" role="tablist" aria-label="我的帳號">
        <button v-for="t in tabs" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id" @click="pickTab(t.id)">{{ t.label }}</button>
      </div>
      <!-- 我的課表：老師是自己在資訊科班級的課，學生是自己班的課 -->
      <section v-if="myWeek" v-show="isDesk || tab === 'timetable'" id="acct-timetable" class="glass gcard" aria-labelledby="tt-title">
        <div class="gcard-head">
          <h2 id="tt-title" class="gcard-title">我的課表</h2>
          <span class="muted head-note">{{ teacherName ? '只有資訊科班級的課' : myClass?.name }}，{{ timetable?.term?.replace('課表', '') }}</span>
        </div>
        <WeekTimetable :days="myWeek" :holiday="holidayToday" />
        <div class="tt-foot">
          <p>把課表放在鎖定畫面，不用打開網站也看得到。</p>
          <button type="button" class="btn btn--sm btn--plain" @click="wallOpen = true">存成手機桌布</button>
        </div>
      </section>

      <!-- 彩蛋收集進度：找到第一個之後才出現 -->
      <EggProgress v-if="isSignedIn || boardDemo" v-show="isDesk || tab === 'eggs'" id="acct-eggs" />

      <!-- 設定：登入前後都可以調 -->
      <section v-show="isDesk || tab === 'prefs'" id="acct-prefs" class="glass gcard prefs" aria-labelledby="prefs-title">
        <div class="gcard-head">
          <h2 id="prefs-title" class="gcard-title">設定</h2>
          <span class="muted head-note">{{ synced ? '倒數和首頁區塊存在帳號裡' : '登入前只存在這台裝置' }}</span>
        </div>

        <div class="pref-row">
          <div class="pref-text">
            <p class="pref-title">首頁倒數</p>
            <p class="pref-note">{{ countdownNames }}</p>
          </div>
          <button type="button" class="btn btn--sm btn--plain" @click="pickerOpen = true">調整</button>
        </div>

        <!-- 十個開關平常收著，要調的人點開 -->
        <details class="pref-fold">
          <summary class="pref-row">
            <span class="pref-text">
              <span class="pref-title">首頁要顯示的區塊</span>
              <span class="pref-note">{{ `顯示 ${HOME_SECTIONS.length - prefs.hide.length} 個，收起來 ${prefs.hide.length} 個` }}</span>
            </span>
            <span class="btn btn--sm btn--plain fold-btn"><span class="fold-open">調整</span><span class="fold-close">收起</span></span>
          </summary>
          <p class="pref-note">最上面的倒數和「今天」一定會顯示，下面這些可以收起來。</p>
          <ul class="toggles">
            <li v-for="sec in HOME_SECTIONS" :key="sec.id">
              <label class="toggle">
                <input type="checkbox" class="switch" :checked="!isHidden(sec.id)" @change="toggleSection(sec.id, $event.target.checked)" />
                <span class="toggle-text">
                  <span class="toggle-label">{{ sec.label }}</span>
                  <span class="toggle-desc">{{ sec.desc }}</span>
                </span>
              </label>
            </li>
          </ul>
          <div v-if="prefs.hide.length" class="pref-foot">
            <button type="button" class="btn btn--sm btn--plain" @click="showAllSections">全部打開</button>
          </div>
          <p v-if="prefsMsg" class="photo-msg" role="status">{{ prefsMsg }}</p>
        </details>

        <div v-if="isSignedIn || pushDemo()" class="pref-row"><PushRow /></div>

        <div class="pref-row">
          <div class="pref-text">
            <p class="pref-title">外觀</p>
            <p class="pref-note">{{ themeMode === 'system' ? `跟著手機或電腦的設定，現在是${theme === 'dark' ? '黑底' : '白底'}` : `固定${theme === 'dark' ? '黑底' : '白底'}` }}</p>
          </div>
          <div class="segmented" role="tablist" aria-label="外觀">
            <button type="button" role="tab" :aria-selected="themeMode === 'system'" @click="setThemeMode('system')">跟著系統</button>
            <button type="button" role="tab" :aria-selected="themeMode !== 'system' && theme === 'light'" @click="setThemeMode('light')">白底</button>
            <button type="button" role="tab" :aria-selected="themeMode !== 'system' && theme === 'dark'" @click="setThemeMode('dark')">黑底</button>
          </div>
        </div>

        <div class="pref-row">
          <div class="pref-text">
            <p class="pref-title">語言</p>
            <p class="pref-note">網站上的按鈕和說明換成英文，公告、活動這些內容維持中文。</p>
          </div>
          <div class="pill-seg" role="group" aria-label="Language" data-no-i18n>
            <button type="button" :aria-pressed="lang === 'zh'" @click="setLang('zh')">中文</button>
            <button type="button" :aria-pressed="lang === 'en'" @click="setLang('en')">English</button>
          </div>
        </div>

        <div class="pref-row">
          <label class="toggle toggle--plain">
            <span class="pref-text">
              <span class="pref-title">減少動態效果</span>
              <span class="pref-note">關掉捲動、換頁的動畫。手機或電腦本來就有開「減少動態效果」的話，不用另外開。</span>
            </span>
            <input v-model="lessMotion" type="checkbox" class="switch" />
          </label>
        </div>
      </section>
      </div>
    </div>
    <CountdownPicker :open="pickerOpen" @close="pickerOpen = false" />
    <TeacherAsk v-if="isStaff" :open="teacherAskOpen" @close="teacherAskOpen = false" />
    <WallpaperSheet :open="wallOpen" :days="wallDays" :title="wallTitle" :term="wallTerm" @close="wallOpen = false" />
  </main>
</template>

<style scoped>
.acct {
  display: grid;
  gap: 16px;
  align-items: start;
}
.side {
  display: grid;
  gap: 14px;
  min-width: 0;
}
.acct-tabs {
  justify-self: start;
}
@media (max-width: 899.98px) {
  .acct-tabs {
    justify-self: stretch;
  }
  .acct-tabs > button {
    flex: 1;
  }
  .acct {
    grid-template-columns: minmax(0, 1fr);
  }
  .acct-tabs {
    order: -1;
  }
  .me {
    order: -2;
  }
  .login .photo-row > :first-child,
  .login .photo-title,
  .login .photo-actions > .btn:first-of-type {
    display: none;
  }
  .login .photo-row {
    display: block;
  }
  .side {
    display: contents;
  }
}
@media (min-width: 900px) {
  .acct {
    grid-template-columns: minmax(300px, 4fr) minmax(0, 7fr);
  }
  .acct-tabs {
    justify-self: end;
    position: sticky;
    top: 16px;
    z-index: 2;
  }
  /* 左邊帳號卡片固定在畫面上，右邊捲 */
  .acct > .login {
    position: sticky;
    top: 24px;
  }
  .side > section,
  .side > :deep(section) {
    scroll-margin-top: 72px;
  }
  .toggles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.me {
  display: flex;
  align-items: center;
  gap: 14px;
}
.me-text {
  flex: 1;
  min-width: 0;
}
.me-name {
  margin: 0;
  font-weight: 700;
  font-size: 1.0625rem;
}
.me-sub {
  margin: 2px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
  display: flex;
  gap: 8px;
  align-items: center;
}
.me-role {
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--brand-soft);
  color: var(--brand);
  font-weight: 600;
  font-size: 0.75rem;
}
.logout {
  color: var(--exam);
}
.facts {
  margin-top: 8px;
}
/* 頭像：大圖在左，說明和按鈕在右 */
.photo-row {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 0 20px;
  border-bottom: 1px solid var(--line);
}
.photo-title {
  margin: 0;
  font-weight: 800;
}
.photo-note {
  margin: 2px 0 0;
  font-size: 0.8125rem;
}
.photo-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.photo-msg {
  margin: 8px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.profile {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px 20px;
  padding: 20px 0;
  border-bottom: 1px solid var(--line);
}
@media (max-width: 559.98px) {
  .profile {
    grid-template-columns: minmax(0, 1fr);
  }
}
.profile .field {
  margin: 0;
}
.field-hint {
  display: block;
  margin-top: 6px;
  font-size: 0.8125rem;
}
.profile-actions {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}
.profile-actions .photo-msg {
  margin: 0 auto 0 0;
}
.facts .entry {
  display: grid;
  grid-template-columns: 4em minmax(0, 1fr);
  gap: 12px;
  align-items: baseline;
}
.fact-label {
  font-variant-numeric: tabular-nums;
  font-size: 0.75rem;
  color: var(--ink-3);
}
.muted {
  color: var(--ink-3);
  font-weight: 400;
}
.notice {
  margin-top: 14px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}
/* 手機版：按鈕拉滿整行，手指好按 */
.m-app .actions {
  display: grid;
}
.m-app .actions > .btn {
  width: 100%;
  min-height: 50px;
  font-size: 1rem;
}
/* 還沒登入：一張跟頁面同寬的卡，左邊登入、右邊登入後多什麼 */
.guest {
  display: grid;
  gap: 28px;
}
.guest-title {
  margin: 0;
  font-size: clamp(1.625rem, 3vw, 2.25rem);
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.01em;
}
.guest-btn {
  width: 100%;
  min-height: 56px;
  margin: 20px 0 16px;
  font-size: 1.0625rem;
}
.guest-note {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.7;
  color: var(--ink-2);
}
.guest-gets {
  margin: 0;
}
.guest-gets > div {
  display: grid;
  grid-template-columns: 5.5em minmax(0, 1fr);
  gap: 16px;
  align-items: baseline;
  padding: 15px 0;
  border-top: 1px solid var(--line);
}
.guest-gets dt {
  font-weight: 800;
}
.guest-gets dd {
  margin: 0;
  color: var(--ink-2);
}
@media (min-width: 900px) {
  .acct.is-guest {
    grid-template-columns: minmax(0, 1fr);
  }
  .acct.is-guest > .login {
    position: relative;
    top: 0;
    padding: 40px 44px;
  }
  .guest,
  .is-guest .prefs {
    display: grid;
    grid-template-columns: minmax(300px, 5fr) minmax(0, 6fr);
    column-gap: 72px;
  }
  .guest {
    align-items: center;
  }
  .guest-gets > div:first-child {
    border-top: 0;
  }
  /* 設定跟上面同一條分欄線：標題在左、每一項在右 */
  .is-guest .prefs {
    padding: 28px 44px;
    align-content: start;
  }
  .is-guest .prefs > * {
    grid-column: 2;
  }
  .is-guest .prefs > .gcard-head {
    grid-column: 1;
    grid-row: 1 / span 6;
    flex-direction: column;
    justify-content: flex-start;
    margin: 0;
    padding-top: 16px;
  }
  .is-guest .prefs .gcard-title {
    font-size: 1.375rem;
    font-weight: 800;
    color: var(--ink);
  }
}
/* 設定 */
.prefs > :last-child {
  border-bottom: 0;
}
.pref-fold {
  border-bottom: 1px solid var(--line);
}
.pref-fold > .pref-row {
  border-bottom: 0;
  cursor: pointer;
  list-style: none;
}
.pref-fold > .pref-row::-webkit-details-marker {
  display: none;
}
.pref-fold[open] {
  padding-bottom: 14px;
}
.fold-close,
.pref-fold[open] .fold-open {
  display: none;
}
.pref-fold[open] .fold-close {
  display: inline;
}
.head-note {
  font-size: 0.8125rem;
}
.pref-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
}
.pref-text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.pref-title {
  margin: 0;
  font-weight: 800;
}
.pref-note {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.toggles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  gap: 0 24px;
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
}
.toggle {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  cursor: pointer;
}
.toggle-text {
  display: grid;
  min-width: 0;
}
.toggle-label {
  font-weight: 700;
}
.toggle-desc {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.toggle--inline {
  display: inline-flex;
  gap: 8px;
  margin-top: 8px;
  padding: 0;
  font-size: 0.875rem;
}
.toggle--plain {
  width: 100%;
  justify-content: space-between;
  padding: 0;
}
.pref-foot {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
  font-size: 0.875rem;
}
/* 老師身分：名字和「更改」 */
.teacher-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
}
@media (max-width: 519.98px) {
  .pref-row {
    flex-wrap: wrap;
  }
}
.tt-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-top: 16px;
}
.tt-foot p {
  flex: 1 1 14em;
  font-size: 0.875rem;
  color: var(--ink-2);
}
</style>
