<script setup>
// 後台「數據」最上面：現在有誰在線上、剛剛誰來過（只有管理員）。
// 登入的人即時監聽 users.lastSeen（有人上線馬上出現），訪客只有人數（presence，每 30 秒讀一次）。
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, ref } from 'vue'
import { readPresence, watchOnline } from '@/stores/admin'
import { classOfUser, isStaffEmail } from '@/utils/studentClass'
import { isOnline, seenText } from '@/utils/lastSeen'
import UserAvatar from '@/components/UserAvatar.vue'

const props = defineProps({
  users: { type: Array, default: () => [] }, // 全部用戶（數據頁已經讀好的），用來列最近來過的人
  demo: { type: Boolean, default: false } // 預覽網址：假名單，不碰資料庫
})

const now = ref(Date.now())
const live = ref([])
const guests = ref(null)
const old = ref(0)
const failed = ref(false)
let stop = null
let timer = 0
let last = 0

async function readGuests() {
  last = Date.now()
  try {
    const p = await readPresence()
    guests.value = p.guests
    old.value = p.old
  } catch {
    guests.value = null
  }
}
function start() {
  clearInterval(timer)
  now.value = Date.now()
  timer = setInterval(() => {
    now.value = Date.now()
    if (!props.demo && document.visibilityState === 'visible' && now.value - last >= 30000) readGuests()
  }, 10000)
  if (props.demo) return demoData()
  stop?.()
  failed.value = false
  stop = watchOnline(
    (list) => {
      live.value = list
      now.value = Date.now()
    },
    () => (failed.value = true)
  )
  readGuests()
}
function end() {
  clearInterval(timer)
  stop?.()
  stop = null
}
let on = false
const enter = () => !on && ((on = true), start())
const leave = () => on && ((on = false), end())
onMounted(enter)
onActivated(enter)
onDeactivated(leave)
onUnmounted(leave)

// 即時監聽到的比較新，蓋過一開始讀的名單
const everyone = computed(() => {
  const map = new Map(props.users.map((u) => [u.uid, u]))
  live.value.forEach((u) => map.set(u.uid, u))
  return [...map.values()].filter((u) => u.lastSeen).sort((a, b) => b.lastSeen - a.lastSeen)
})
const online = computed(() => everyone.value.filter((u) => isOnline(u.lastSeen, now.value)).sort((a, b) => who(a).localeCompare(who(b), 'zh-Hant') || a.displayName.localeCompare(b.displayName, 'zh-Hant')))
const recent = computed(() => everyone.value.filter((u) => !isOnline(u.lastSeen, now.value)).slice(0, 8))
const total = computed(() => online.value.length + old.value + (guests.value ?? 0))
const sub = computed(() =>
  [online.value.length + old.value ? `登入 ${online.value.length + old.value} 人` : '', guests.value === null ? '訪客人數讀不到' : `訪客 ${guests.value} 人`].filter(Boolean).join('・')
)

const ROLE = { officer: '科幹', admin: '管理員' }
function who(u) {
  if (isStaffEmail(u.email)) return u.teacher && u.teacher !== 'none' ? `${u.teacher}老師` : '老師／職員'
  return classOfUser(u.email, u.classCode)?.name ?? '其他科'
}

function demoData() {
  const ago = (m) => new Date(Date.now() - m * 60000)
  const p = (uid, displayName, email, m, role = 'student') => ({ uid, displayName, email: `${email}@tcivs.tc.edu.tw`, role, classCode: '', teacher: '', photo: '', googlePhoto: '', lastSeen: ago(m) })
  live.value = [
    p('a', '林冠宇', 'u310612', 0.2, 'officer'),
    p('b', '陳品安', 'u410721', 1.4),
    p('c', '黃子翔', 'u310608', 0.8),
    p('d', '張語', 'u510703', 1.9),
    p('e', '吳承恩', 'u410603', 0.5),
    p('f', '許家庭', 'u510615', 6),
    p('g', '蔡宗睿', 'u410730', 48),
    p('h', '周柏廷', 'u310722', 190),
    p('i', '鄭文豪', 'u510718', 1500)
  ]
  guests.value = 3
}
</script>

<template>
  <div class="now">
    <div class="now-head">
      <p class="now-num"><b class="num">{{ total }}</b>人現在在線上</p>
      <p class="muted">{{ sub }}</p>
    </div>
    <p v-if="failed" class="muted">在線名單讀不到，重新整理再試一次。</p>
    <TransitionGroup v-if="online.length" tag="ul" name="who" class="who" aria-label="現在在線上的人">
      <li v-for="u in online" :key="u.uid">
        <UserAvatar :photo="u.photo" :google-photo="u.googlePhoto" :name="u.displayName" :size="36" />
        <span class="who-text"><b>{{ u.displayName }}</b><small>{{ who(u) }}<template v-if="ROLE[u.role]">・{{ ROLE[u.role] }}</template></small></span>
      </li>
    </TransitionGroup>
    <p v-else-if="!failed" class="muted">現在沒有登入的人在線上。</p>
    <p v-if="old" class="muted foot">另外 {{ old }} 個分頁還是舊版網頁，只算得到人數，看不到是誰；重新打開網站就會更新。</p>

    <template v-if="recent.length">
      <h3 class="section-title">最近來過</h3>
      <ul class="recent">
        <li v-for="u in recent" :key="u.uid">
          <span><b>{{ u.displayName }}</b><small>{{ who(u) }}</small></span>
          <time class="num" :datetime="u.lastSeen.toISOString()">{{ seenText(u.lastSeen, now) }}</time>
        </li>
      </ul>
    </template>
    <p class="muted foot">開著網站時每 2 分鐘回報一次，離開後最多 3 分鐘會從名單消失。這份名單只有管理員看得到。</p>
  </div>
</template>

<style scoped>
.now-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 16px;
  margin-bottom: 14px;
}
.now-num {
  margin: 0;
  font-weight: 700;
}
.now-num b {
  margin-right: 8px;
  font-size: clamp(2.5rem, 6vw, 3.5rem);
  font-weight: 800;
  line-height: 1;
}
.who {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 168px), 1fr));
  gap: 14px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.who li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.who-text {
  display: grid;
  min-width: 0;
  line-height: 1.35;
}
.who b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
small {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.section-title {
  margin: 28px 0 6px;
}
.recent {
  margin: 0;
  padding: 0;
  list-style: none;
}
.recent li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.recent small {
  margin-left: 10px;
}
.recent time {
  flex: none;
  color: var(--ink-2);
}
.foot {
  margin-top: 12px;
  font-size: 0.8125rem;
}
/* 有人上線：浮進來；有人離開：淡掉，其他人補位 */
.who-move,
.who-enter-active,
.who-leave-active {
  transition: transform 280ms var(--ease-glass), opacity 0.2s ease;
}
.who-enter-from,
.who-leave-to {
  opacity: 0;
  transform: scale(0.95);
}
.who-leave-active {
  position: absolute;
}
@media (prefers-reduced-motion: reduce) {
  .who-move,
  .who-enter-active,
  .who-leave-active {
    transition: none;
  }
}
</style>
