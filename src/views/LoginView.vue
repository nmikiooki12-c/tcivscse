<script setup>
// 登入／我的帳號（/login）。右上角的「登入」連到這裡，只收 @tcivs.tc.edu.tw 學校帳號，
// 第一次登入的人身分是「學生」（users/{uid}.role，規則禁止自己改）。
// 登入後：看得出班級的同學，首頁「今天」會照自己班的課表；科幹可以進後台。
// 後台沒登入時也會帶到這裡（網址有 ?next=），登入成功而且是科幹就回到原本要去的頁面。
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { useAuth, signIn, signOut, setMyPhoto, updateMyProfile } from '@/stores/auth'
import { SCHOOL_DOMAIN } from '@/constants/school'
import { CLASS_CHOICES, classOfUser, studentClassOf } from '@/utils/studentClass'
import { compressImage } from '@/utils/compressImage'

const route = useRoute()
const router = useRouter()
const { state, isAvailable, isSignedIn, isOfficer } = useAuth()

const ROLE_NAME = { student: '學生', officer: '科幹', admin: '管理員' }
const myClass = computed(() => classOfUser(state.user?.email, state.classCode))
const emailClass = computed(() => studentClassOf(state.user?.email))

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
async function saveProfile() {
  const name = profile.name.trim()
  if (!name) return (profileMsg.value = '名字不能是空的')
  if (name.length > NAME_MAX) return (profileMsg.value = `名字最多 ${NAME_MAX} 個字`)
  profileBusy.value = true
  profileMsg.value = ''
  try {
    await updateMyProfile({ displayName: name, classCode: profile.classCode })
    profileMsg.value = '已儲存'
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
async function useGooglePhoto() {
  photoBusy.value = true
  photoMsg.value = ''
  try {
    await setMyPhoto('')
    photoMsg.value = state.user.googlePhoto ? '改回 Google 帳號的頭像了' : '已移除，改成顯示名字的第一個字'
  } catch (err) {
    console.error(err)
    photoMsg.value = '沒有改成功，請再試一次。'
  } finally {
    photoBusy.value = false
  }
}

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
</script>

<template>
  <main class="page">
    <PageHero :title="isSignedIn ? '我的帳號' : '登入'">
      <p class="hero-lead">
        用 @{{ SCHOOL_DOMAIN }} 學校帳號登入。登入後首頁會照<strong>你們班的課表</strong>顯示現在上什麼，解題系統也是同一個帳號。
      </p>
    </PageHero>
    <div class="sheet">
      <section class="section login">
        <div class="section-head"><h2 class="section-title">{{ isSignedIn ? '已登入' : '用學校帳號登入' }}</h2></div>
        <template v-if="isSignedIn">
          <div class="photo-row">
            <UserAvatar :photo="state.photo" :google-photo="state.user.googlePhoto" :name="state.user.displayName" :size="88" />
            <div class="photo-text">
              <p class="photo-title">頭像</p>
              <p class="muted photo-note">{{ state.photo ? '你自己換的' : state.user.googlePhoto ? '目前是 Google 帳號的頭像' : '目前是名字的第一個字' }}・只有你和管理員看得到</p>
              <div class="photo-actions">
                <button type="button" class="btn btn--sm" :disabled="photoBusy" @click="photoInput.click()">
                  {{ photoBusy ? '處理中…' : '換頭像' }}
                </button>
                <button v-if="state.photo" type="button" class="btn btn--sm btn--plain" :disabled="photoBusy" @click="useGooglePhoto">
                  {{ state.user.googlePhoto ? '改回 Google 頭像' : '移除' }}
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
            <label class="field">
              <span class="field-label">班級</span>
              <select v-model="profile.classCode" class="input">
                <option value="">{{ emailClass ? `照帳號：${emailClass.name}` : '照帳號（看不出是哪一班）' }}</option>
                <option v-for="c in CLASS_CHOICES" :key="c.code" :value="c.code">{{ c.name }}</option>
              </select>
              <span class="field-hint muted">
                {{ myClass ? `首頁「今天」會照${myClass.name}的課表` : '首頁照一般作息顯示' }}
              </span>
            </label>
            <div class="profile-actions">
              <button type="submit" class="btn btn--sm" :disabled="!profileChanged || profileBusy">{{ profileBusy ? '儲存中…' : '儲存' }}</button>
              <span v-if="profileMsg" class="photo-msg" role="status">{{ profileMsg }}</span>
            </div>
          </form>
          <ul class="entries entries--ruled facts">
            <li class="entry">
              <span class="fact-label">帳號</span>
              <span>{{ state.user.email }}</span>
            </li>
            <li class="entry">
              <span class="fact-label">身分</span>
              <span>{{ ROLE_NAME[state.role] || '讀取中…' }}</span>
            </li>
          </ul>
          <div class="actions">
            <RouterLink v-if="isOfficer" to="/admin" class="btn">進後台</RouterLink>
            <RouterLink to="/sig" class="btn btn--plain">去共學社群</RouterLink>
            <button class="btn btn--plain" @click="signOut">登出</button>
          </div>
          <p v-if="route.query.next && state.role && !isOfficer" class="notice">這個帳號沒有後台權限。需要的話請管理員在後台「權限」分頁幫你設定。</p>
        </template>
        <template v-else>
          <p v-if="!isAvailable" class="notice">登入功能尚未設定（缺少 Firebase 設定）。</p>
          <p v-if="state.error" class="notice" role="alert">{{ state.error }}</p>
          <div class="actions">
            <button class="btn" :disabled="!isAvailable || !state.ready || state.busy" @click="signIn">
              {{ state.busy ? '登入中…' : '用學校 Google 帳號登入' }}
            </button>
          </div>
          <ul class="points">
            <li>只收 @{{ SCHOOL_DOMAIN }} 的帳號，其他帳號會被自動登出</li>
            <li>不登入也可以看網站；登入只是讓首頁照你們班的課表，以後共學社群也會用到</li>
            <li>會跳出 Google 的小視窗，被擋住的話請允許這個網站開啟彈出視窗</li>
          </ul>
        </template>
      </section>
    </div>
  </main>
</template>

<style scoped>
.login {
  max-width: 640px;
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
  gap: 12px;
}
.profile-actions .photo-msg {
  margin: 0;
}
.facts .entry {
  display: grid;
  grid-template-columns: 4em minmax(0, 1fr);
  gap: 12px;
  align-items: baseline;
}
.fact-label {
  font-family: var(--font-mono);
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
.points {
  margin-top: 24px;
  padding-left: 1.2em;
  color: var(--ink-2);
  font-size: 0.9375rem;
  display: grid;
  gap: 4px;
}
</style>
