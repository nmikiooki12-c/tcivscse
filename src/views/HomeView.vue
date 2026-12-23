<script setup>
// 首頁：像布告欄。最上面是報頭（日期）→ 左邊統測倒數、右邊「今天」（現在第幾節、今天的事）
// → 這週七天 → 近期事項 → 公告 → 科學會 → 常用連結（最後接 App.vue 裡的頁尾）
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { safeUrl } from '@/utils/safeUrl'
import { EVENT_TYPES, categoryTone } from '@/constants/types'
import { BELL, bellStatus } from '@/constants/schedule'
import {
  daysUntil,
  formatDate,
  formatFullDate,
  formatRange,
  eventCountdown,
  eventCoversDay,
  isSameDay,
  startOfDay,
  WEEKDAYS
} from '@/utils/date'
import { sortAnnouncements } from '@/utils/announcements'
import RollingNumber from '@/components/RollingNumber.vue'
import TickerBand from '@/components/TickerBand.vue'
import ScrollStatement from '@/components/ScrollStatement.vue'
import TimelineCard from '@/components/TimelineCard.vue'
import TerminalBox from '@/components/TerminalBox.vue'
import { prettyNote } from '@/utils/note'
import CountdownPicker from '@/components/CountdownPicker.vue'
import LinkGroups from '@/components/LinkGroups.vue'
import { useSlidePick } from '@/composables/useSlidePick'
import { usePrefs } from '@/stores/prefs'
import { resolveCountdowns } from '@/utils/countdowns'
import { useEvents, useAnnouncements, useSettings, useOfficers, useSiteContent, sigModules } from '@/stores/content'
import { useAuth } from '@/stores/auth'
import { OJ_URL } from '@/constants/platforms'
import { classOfUser } from '@/utils/studentClass'
import { teacherWeek } from '@/utils/teacherTimetable'
import { isMobileApp, canForce } from '@/utils/mobileApp'
import { xmasOn } from '@/constants/xmas'
import XmasCard from '@/components/xmas/XmasCard.vue'
import { useRouter } from 'vue-router'

const { settings, status: settingsStatus } = useSettings()
const { events, status: eventsStatus } = useEvents()
const { content } = useSiteContent()
const { announcements, status: newsStatus } = useAnnouncements()
const { officers: team, term } = useOfficers()

// 時間每 20 秒更新一次（「現在第幾節」和時鐘用）
const now = ref(new Date())
let timer
onMounted(() => (timer = setInterval(() => (now.value = new Date()), 20000)))
onBeforeUnmount(() => clearInterval(timer))

const today = computed(() => startOfDay(now.value))
const clock = computed(() => now.value.toTimeString().slice(0, 5))
// 學年度：8 月開始是新學年，2 月到 7 月是下學期
const schoolTerm = computed(() => {
  const y = now.value.getFullYear() - 1911
  const m = now.value.getMonth() + 1
  return m >= 8 ? `${y} 學年度上學期` : m === 1 ? `${y - 1} 學年度上學期` : `${y - 1} 學年度下學期`
})

const examDate = computed(() => settings.value.examDate)
const examDays = computed(() => (examDate.value ? daysUntil(examDate.value, now.value) : null))
const examYear = computed(() => examDate.value?.getFullYear() ?? '')
const examWeeks = computed(() => (examDays.value > 0 ? Math.floor(examDays.value / 7) : 0))

const activeEvents = computed(() =>
  events.value.filter((e) => eventCountdown(e).state !== 'past').sort((a, b) => a.start - b.start)
)

// ---------- 自己選的倒數（第一個大字，其他排在下面） ----------
const { prefs, isHidden } = usePrefs()

// 倒數下面三列：這週以後的下一場考試、下一次放假、下一個活動。
// 這週的事正下面那排就有，這裡從下星期一開始找，同一件事不會在同一個畫面出現兩次（這週那排收起來的話就從今天找）
const afterWeek = computed(() => {
  if (isHidden('week')) return null
  const d = new Date(today.value)
  d.setDate(d.getDate() + 7 - ((d.getDay() + 6) % 7))
  return d
})
const chips = computed(() => {
  const from = afterWeek.value
  return ['exam', 'holiday', 'activity']
    .map((t) => {
      const e = activeEvents.value.find((x) => x.type === t && (!from || x.start >= from))
      return e && { type: t, tone: EVENT_TYPES[t].tone, title: e.title, text: eventCountdown(e).text, date: e.start }
    })
    .filter(Boolean)
    .sort((a, b) => a.date - b.date)
})
const pickerOpen = ref(false)
const countdowns = computed(() => {
  const keys = prefs.value.countdowns.length ? prefs.value.countdowns : ['exam']
  return resolveCountdowns(keys, { examDate: examDate.value, events: events.value, now: now.value })
})
const hero = computed(() => countdowns.value[0])
const others = computed(() => countdowns.value.slice(1))
const heroLoading = computed(
  () => hero.value.kind === 'exam' && hero.value.state === 'unknown' && settingsStatus.value === 'loading'
)
const heroLabel = computed(() => {
  const h = hero.value
  const name = h.kind === 'exam' ? `${examYear.value ? ` ${examYear.value} ` : ''}統測` : `「${h.title}」`
  if (heroLoading.value || ['future', 'soon'].includes(h.state)) return `距離${name}還有`
  return h.kind === 'exam' ? `${examYear.value ? examYear.value + ' ' : ''}統測` : h.title
})
const heroWord = computed(() => {
  const h = hero.value
  if (h.state === 'today') return h.kind === 'exam' ? '就是今天，加油！' : '就是今天'
  if (h.state === 'ongoing') return '進行中'
  if (h.state === 'past') return h.kind === 'exam' ? '統測已結束' : '已經過了'
  if (h.state === 'unknown') return h.kind === 'exam' ? '統測日期尚未設定' : '行事曆上找不到了'
  return ''
})
const heroWeeks = computed(() => (hero.value.days >= 14 ? Math.floor(hero.value.days / 7) : 0))

// 手機版（App 風格）：倒數下面一條細進度條＝這學期（或寒暑假）走了多少。
// 從學校行事曆找「開學日」和「休業式」：休業式隔天到下一個開學日前是寒暑假。
// 行事曆抓不到就用 8/31～1/20 上學期、1/21～2/10 寒假、2/11～6/30 下學期、7/1～8/30 暑假估。
const semester = computed(() => {
  const n = now.value
  const DAY = 86400000
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const starts = events.value.filter((e) => /開學日/.test(e.title)).map((e) => day(e.start)).sort((a, b) => a - b)
  const ends = events.value.filter((e) => /休業式/.test(e.title)).map((e) => day(e.start)).sort((a, b) => a - b)
  const breakLabel = (d) => (d.getMonth() <= 2 || d.getMonth() >= 10 ? '寒假已過' : '暑假已過')
  const lastStart = [...starts].reverse().find((d) => d <= n)
  const lastEnd = [...ends].reverse().find((d) => d.getTime() + DAY <= n)
  const nextStart = starts.find((d) => d > n)
  // 放假中：最近一次休業式在最近一次開學日之後，而且下一個開學日抓得到
  if (lastEnd && nextStart && (!lastStart || lastStart <= lastEnd)) {
    return { start: new Date(lastEnd.getTime() + DAY), end: nextStart, label: breakLabel(lastEnd) }
  }
  let start = lastStart
  let end = start && ends.find((d) => d >= start)
  if (start && end && n < end.getTime() + DAY) return { start, end, label: '這學期已走過' }
  const y = n.getFullYear()
  const m = n.getMonth()
  const dt = n.getDate()
  if ((m === 0 && dt > 20) || (m === 1 && dt < 11)) return { start: new Date(y, 0, 21), end: new Date(y, 1, 11), label: '寒假已過' }
  if (m === 6 || (m === 7 && dt < 31)) return { start: new Date(y, 6, 1), end: new Date(y, 7, 31), label: '暑假已過' }
  if (m >= 7) [start, end] = [new Date(y, 7, 31), new Date(y + 1, 0, 20)]
  else if (m === 0) [start, end] = [new Date(y - 1, 7, 31), new Date(y, 0, 20)]
  else [start, end] = [new Date(y, 1, 11), new Date(y, 5, 30)]
  return { start, end, label: '這學期已走過' }
})
const heroProgress = computed(() => {
  const { start, end } = semester.value
  const total = end - start
  if (total <= 0) return null
  return Math.min(1, Math.max(0, (now.value - start) / total))
})
const progressTip = computed(() => {
  const { start, end } = semester.value
  const DAY = 86400000
  const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`
  return { title: semester.value.label.replace('已走過', '').replace('已過', '') || '這學期', rows: [['期間', `${md(start)}–${md(end)}`], ['已經過了', `${Math.max(0, Math.floor((now.value - start) / DAY))} 天`], ['還剩', `${Math.max(0, Math.ceil((end - now.value) / DAY))} 天`]] }
})
// 手機版首頁上方的招呼（頭像和鈴鐺中間）
const greeting = computed(() => {
  const hr = now.value.getHours()
  const word = hr < 5 ? '晚安' : hr < 11 ? '早安' : hr < 18 ? '午安' : '晚安'
  const name = authState.user?.displayName
  return name ? `${word}，${name}` : `${word}，歡迎來到科網`
})

// ---------- 今天 ----------
const todayEvents = computed(() => events.value.filter((e) => eventCoversDay(e, today.value)))
// 預覽網址加 ?holiday=1 可以看放假那天長怎樣
const FAKE_HOLIDAY = canForce() && new URLSearchParams(location.search).get('holiday') === '1'
const isHolidayToday = computed(() => FAKE_HOLIDAY || todayEvents.value.some((e) => e.type === 'holiday'))
const bell = computed(() => bellStatus(now.value, { isHoliday: isHolidayToday.value, bell: content.value.bell.items }))
// 電腦版「今天」卡：上面一行小字（現在上課／現在下課），明天有什麼事
const bellKicker = computed(() => ({ slot: bell.value.slot?.kind === 'class' ? '現在上課' : '現在', gap: '現在下課' })[bell.value.state] || '')
// 「這週」那排有明天，收起來的人才在「今天」下面另外寫
const tomorrowEvents = computed(() => {
  if (!isHidden('week')) return []
  const d = new Date(today.value)
  d.setDate(d.getDate() + 1)
  return events.value.filter((e) => eventCoversDay(e, d))
})

// 共學社群的三塊：後台「共學社群」分頁改（content/sig）
const SIG_MODULES = computed(() => sigModules(content.value.sig.modules))
const ojUrl = computed(() => safeUrl(SIG_MODULES.value.find((m) => m.id === 'oj')?.url) || OJ_URL)

// ---------- 登入的同學：照自己班的課表 ----------
// 班級從學校帳號看（src/utils/studentClass.js），課表是部署時從學校課表網站抓的（scripts/fetch-timetable.mjs）
// 老師帳號（選了是哪位老師）：照這位老師在資訊科班級的課（src/utils/teacherTimetable.js），列上的「誰」換成班級
const { state: authState, teacherName } = useAuth()
const myClass = computed(() => (teacherName.value ? null : classOfUser(authState.user?.email, authState.classCode)))
const scheduleOwner = computed(() => (teacherName.value ? `${teacherName.value}老師` : myClass.value?.name ?? ''))
const timetable = shallowRef(null)
watch(
  () => myClass.value || teacherName.value,
  async (c) => {
    if (!c || timetable.value) return
    timetable.value = (await import('@/data/timetable.json')).default
  },
  { immediate: true }
)
// 手機上課表預設收起來（首頁最上面只留統測倒數當主角）
const isPhone = typeof window !== 'undefined' && window.matchMedia('(max-width: 899.98px)').matches
const periodNo = (slot) => Number((slot?.label || '').match(/第\s*(\d+)\s*節/)?.[1] || 0)
// 某一天自己班的課（週末、課表期間以外就沒有）；今天放假也沒有
const lessonsOn = (date) => {
  const c = myClass.value
  const t = timetable.value
  if (!t) return null
  const days = teacherName.value ? teacherWeek(t, teacherName.value) : t.classes?.[c?.code]?.days
  if (!days) return null
  const ymd = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
  if ((t.from && ymd < t.from) || (t.to && ymd > t.to)) return null
  const list = days[date.getDay()] || []
  if (!list.length) return null
  // 時間用網站的作息表（後台可以改）
  const times = new Map((content.value.bell.items.length ? content.value.bell.items : []).filter((s) => periodNo(s)).map((s) => [periodNo(s), s]))
  return list.map((l) => ({ ...l, slot: times.get(l.period) || null }))
}
const myLessons = computed(() => (isHolidayToday.value ? null : lessonsOn(now.value)))
const lessonOf = (slot) => myLessons.value?.find((l) => l.period === periodNo(slot)) || null
const currentPeriod = computed(() => (bell.value.state === 'slot' ? periodNo(bell.value.slot) : 0))
const nextPeriod = computed(() => (['gap', 'before'].includes(bell.value.state) ? periodNo(bell.value.next) : 0))
const lessonTip = (l) => ({
  title: l.subject,
  rows: [[`第 ${l.period} 節`, l.slot ? `${l.slot.start}–${l.slot.end}` : ''], ...(l.teachers.length ? [[teacherName.value ? '班級' : '老師', l.teachers.join('、')]] : [])],
  note: { past: '上完了', now: '現在這節', next: '下一節' }[lessonState(l)] || ''
})
const lessonState = (l) => {
  if (l.period === currentPeriod.value) return 'now'
  if (l.period === nextPeriod.value) return 'next'
  const end = l.slot?.end
  if (end && now.value.toTimeString().slice(0, 5) >= end) return 'past'
  if (bell.value.state === 'after') return 'past'
  return ''
}

// 還沒登入時（不知道是哪一班）：電腦版畫一條「今天的節次」，長短照真正的時間，看得出今天走到哪裡
const minutesOf = (t) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const dayTrack = computed(() => {
  if (isMobileApp.value || myLessons.value || ['weekend', 'holiday'].includes(bell.value.state)) return null
  const list = content.value.bell.items.length ? content.value.bell.items : BELL
  const t = now.value.getHours() * 60 + now.value.getMinutes()
  return list.map((s) => {
    const a = minutesOf(s.start)
    const b = minutesOf(s.end)
    return { key: s.start, no: periodNo(s), name: periodNo(s) || (b - a >= 30 ? s.label : ''), len: b - a, tip: { title: s.label, rows: [['時間', `${s.start}–${s.end}`], ['長度', `${b - a} 分鐘`]], note: t >= a && t < b ? `還有 ${b - t} 分鐘` : s.note || '' }, done: Math.min(1, Math.max(0, (t - a) / (b - a))), now: t >= a && t < b }
  })
})

// 電腦版「現在」下面：接著三段是什麼、幾點。今天排完就接下一個上課日，所以永遠有三列
const nextSchoolDay = (from) => {
  for (let i = 1; i <= 21; i++) {
    const d = new Date(from)
    d.setDate(d.getDate() + i)
    if (d.getDay() % 6 && !events.value.some((e) => e.type === 'holiday' && eventCoversDay(e, d))) return { date: d, away: i }
  }
  return null
}
const upNext = computed(() => {
  if (isMobileApp.value) return []
  const b = bell.value
  const list = content.value.bell.items.length ? content.value.bell.items : BELL
  const at = b.state === 'slot' ? list.indexOf(b.slot) : ['gap', 'before'].includes(b.state) ? list.indexOf(b.next) : list.length
  // 有自己課表的人寫科目，沒有的寫第幾節
  const row = (s, lesson, day = '') => ({ key: day + s.start, day, name: s.label, subject: lesson?.subject || '', time: `${s.start}–${s.end}` })
  const rows = list.slice(at + 1).map((s) => row(s, lessonOf(s)))
  if (rows.length < 3) {
    const n = nextSchoolDay(today.value)
    const day = n && (n.away === 1 ? '明天' : n.away < 7 ? `星期${WEEKDAYS[n.date.getDay()]}` : formatDate(n.date))
    if (n) rows.push(...list.slice(0, 3).map((s) => row(s, lessonsOn(n.date)?.find((l) => l.period === periodNo(s)), day)))
  }
  return rows.slice(0, 3)
})

const bellText = computed(() => {
  const b = bell.value
  const here = b.state === 'slot' ? lessonOf(b.slot) : null
  const next = ['gap', 'before'].includes(b.state) ? lessonOf(b.next) : null
  if (here) {
    return {
      big: `${b.slot.label}・${here.subject}`,
      small: `${b.slot.start}–${b.slot.end}${here.teachers.length ? '・' + here.teachers.join('、') : ''}・還有 ${b.left} 分鐘下課`
    }
  }
  if (next && b.state === 'gap') return { big: '下課', small: `${b.left} 分鐘後${b.next.label}：${next.subject}（${b.next.start}）` }
  if (next && b.state === 'before') return { big: '還沒上課', small: `${b.next.start} ${b.next.label}：${next.subject}` }
  switch (b.state) {
    case 'weekend':
      return { big: `星期${WEEKDAYS[now.value.getDay()]}`, small: '今天不用上課' }
    case 'holiday':
      return { big: '今天放假', small: `${todayEvents.value.find((e) => e.type === 'holiday')?.title || '國定假日'}・不用照課表上課` }
    case 'before':
      return { big: '還沒上課', small: `${b.next.start} ${b.next.label}${b.left <= 60 ? `・還有 ${b.left} 分鐘` : ''}` }
    case 'slot':
      return {
        big: b.slot.label,
        small: `${b.slot.start}–${b.slot.end}・還有 ${b.left} 分鐘${b.slot.kind === 'class' ? '下課' : '結束'}`
      }
    case 'gap':
      return { big: '下課', small: `${b.left} 分鐘後${b.next.label}（${b.next.start}）` }
    default:
      return { big: '放學了', small: '明天見' }
  }
})

// ---------- 這週（星期一到星期日） ----------
const week = computed(() => {
  const d = today.value
  const monday = new Date(d)
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday)
    day.setDate(monday.getDate() + i)
    const list = events.value
      .filter((e) => eventCoversDay(e, day))
      .map((e) => ({ ...e, cont: i > 0 && !isSameDay(day, d) && startOfDay(e.start) < day }))
    return {
      key: day.getTime(),
      date: day.getDate(),
      weekday: WEEKDAYS[day.getDay()],
      isToday: isSameDay(day, d),
      isPast: day < d,
      isWeekend: i >= 5,
      list
    }
  })
})
// 手機版：七格可以點。沒選的時候，下面列出這週還沒過、第一天的事（最多 4 件）；
// 點了某一天就只列那天的事（含前幾天開始、還沒結束的），再點一次回到原本的樣子
const pickedDay = ref(null)
const pickedDayObj = computed(() => week.value.find((d) => d.key === pickedDay.value) || null)
function pickDay(d) {
  pickedDay.value = pickedDay.value === d.key ? null : d.key
}
// 按著這排左右滑，經過哪天就看哪天
const slide = useSlidePick(7, (i) => (pickedDay.value = week.value[i]?.key ?? null))
// 倒數卡點得下去：打開行事曆的那一天（「調整」按鈕照常打開選單）
const router = useRouter()
function openDay(date) {
  if (date) router.push({ path: '/calendar', query: { d: ymd(date) } })
}
function onHeroClick(e) {
  if (e.target.closest('button, a, .cd-item, .hero-chip')) return
  openDay(hero.value.date)
}

// 電腦版：週末沒事就不放那兩格
const weekDesk = computed(() => week.value.filter((d) => !d.isWeekend || d.list.length || d.isToday))
function ymd(t) {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const weekList = computed(() => {
  const d = pickedDayObj.value
  if (d) return d.list.map((e) => ({ ...e, day: d }))
  return week.value
    .filter((d) => !d.isPast || d.isToday)
    .flatMap((d) => d.list.filter((e) => !e.cont).map((e) => ({ ...e, day: d })))
    .slice(0, 4)
})
const weekCount = computed(() => {
  const ids = new Set(week.value.flatMap((d) => d.list.map((e) => e.id)))
  return ids.size
})

// ---------- 往下的區塊 ----------
// 近期事項清單也從這週以後開始（這週的上面已經列了）
const laterEvents = computed(() => activeEvents.value.filter((e) => !afterWeek.value || e.start >= afterWeek.value))
const upcoming = computed(() =>
  laterEvents.value.slice(0, 5).map((e) => ({ ...e, count: eventCountdown(e), tone: EVENT_TYPES[e.type].tone }))
)
// 往後的事只列一種：電腦版有時間軸就不再列一次清單，手機版只有清單
const showRail = computed(() => !isMobileApp.value && !isHidden('rail'))
const showUpcoming = computed(() => !showRail.value && !isHidden('upcoming'))
const within30 = computed(() => laterEvents.value.filter((e) => daysUntil(e.start) <= 30).length)

// 跑馬燈：接下來 8 件事
const ticker = computed(() =>
  activeEvents.value.slice(0, 8).map((e) => ({ id: e.id, title: e.title, tone: EVENT_TYPES[e.type].tone, text: eventCountdown(e).text }))
)

// 釘住畫面的大字：捲動時一個字一個字亮起來
const statement = computed(() => {
  const segs = []
  if (examDays.value > 0) segs.push({ text: '距離統測還有 ' }, { text: `${examDays.value}` }, { text: ' 天。' }, { br: true })
  const next = upcoming.value[0]
  segs.push({ text: afterWeek.value ? '這週以後，30 天內有 ' : '接下來 30 天有 ' }, { text: `${within30.value}` }, { text: ' 件事' })
  if (next) {
    segs.push({ text: `，最近的是「${next.title}」，` }, { text: next.count.text, tone: next.tone }, { text: '。' })
  } else segs.push({ text: '。' })
  return segs
})

// 訪客查不到校內公告（規則擋掉），所以這裡拿到的就是「看得到的」公告
const latestNews = computed(() => sortAnnouncements(announcements.value).slice(0, 4))
</script>

<template>
  <main class="page home">
    <!-- 報頭 + 倒數 + 今天 -->
    <header class="masthead">
      <div class="container">
        <div v-if="isMobileApp" class="m-greet">
          <p class="m-greet-date num">{{ formatFullDate(now) }}</p>
          <p class="m-greet-hi">{{ greeting }}</p>
        </div>
        <div v-else class="dateline num">
          <span>{{ formatFullDate(now) }}</span>
          <span class="desktop-only">{{ schoolTerm }}</span>
          <span class="dateline-clock" aria-hidden="true">{{ clock }}</span>
        </div>
        <!-- 聖誕版（12/23–12/25）：最上面一張聖誕倒數卡片（玻璃、程式碼聖誕樹；點了玩 GIFTS.EXE），電腦手機同一個版型 -->
        <XmasCard v-if="xmasOn" />

        <div class="top-grid">
          <!-- 倒數：每個人自己選（預設統測），第一個大字 -->
          <section
            class="countdown lg scroll-drift"
            :class="{ 'is-link': hero.date }"
            aria-labelledby="exam-label"
            @click="onHeroClick"
          >
            <div class="cd-head">
              <h1 id="exam-label" class="exam-label">{{ heroLabel }}</h1>
              <button type="button" class="cd-edit" aria-label="調整倒數" title="調整倒數" @click.stop="pickerOpen = true">
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>
                <span class="cd-edit-text" aria-hidden="true">換一個倒數</span>
              </button>
            </div>
            <p
              v-if="heroLoading || hero.days > 0 && ['future', 'soon'].includes(hero.state)"
              class="exam-count num"
              :aria-label="heroLoading ? '載入中' : `${hero.days} 天`"
            >
              <span class="exam-num"><span v-if="heroLoading" aria-hidden="true">—</span><RollingNumber v-else :value="hero.days" /></span><span class="exam-unit">天</span>
            </p>
            <p v-else class="exam-word" :class="{ 'exam-word--muted': hero.state === 'unknown' || hero.state === 'past' }">{{ heroWord }}</p>
            <p v-if="hero.date" class="exam-date num">
              <span class="exam-y">{{ new Date(hero.date).getFullYear() }} 年 </span>{{ formatFullDate(hero.date).replace(/^\d+ 年 /, '') }}<template v-if="hero.state === 'ongoing' && hero.end">・到 {{ formatDate(hero.end) }}</template><span v-if="heroWeeks" class="exam-weeks">・大約還有 {{ heroWeeks }} 週</span>
            </p>
            <div v-if="heroProgress != null" v-tip="progressTip" class="m-progress">
              <span class="m-progress-text"><span>{{ semester.label }}</span><b class="num">{{ Math.round(heroProgress * 100) }}%</b></span>
              <span class="m-progress-bar" aria-hidden="true"><span :style="{ width: `${heroProgress * 100}%` }"></span></span>
            </div>
            <!-- 其他選的倒數 -->
            <ul v-if="others.length" class="cd-more" aria-label="其他倒數">
              <li
                v-for="c in others"
                :key="c.key"
                class="cd-item"
                :class="[c.missing && 'is-missing', c.date && 'is-link']"
                :role="c.date ? 'link' : undefined"
                :tabindex="c.date ? 0 : undefined"
                :aria-label="c.date ? `${c.title}，${c.text}，在行事曆看這天` : undefined"
                @click="openDay(c.date)"
                @keydown.enter="openDay(c.date)"
              >
                <span class="cd-title"><span v-if="c.tone" class="dot" :class="`dot--${c.tone}`"></span>{{ c.short }}</span>
                <span class="cd-days num" :class="c.tone && `tone-${c.tone}`">
                  <template v-if="c.state === 'future' && c.days > 1"><b>{{ c.days }}</b>天</template>
                  <template v-else>{{ c.text }}</template>
                </span>
              </li>
            </ul>
            <!-- 只選一個的時候：這週以後的下一場考試、下一次放假、下一個活動 -->
            <ul v-else-if="chips.length" class="hero-chips" aria-label="下一個事項">
              <li
                v-for="c in chips"
                :key="c.type"
                class="hero-chip is-link"
                role="link"
                tabindex="0"
                :aria-label="`${c.title}，${c.text}，在行事曆看這天`"
                @click="openDay(c.date)"
                @keydown.enter="openDay(c.date)"
              >
                <span class="dot" :class="`dot--${c.tone}`"></span><span class="chip-title">{{ c.title }}</span>
                <span class="chip-date num">{{ formatDate(c.date) }}</span>
                <b class="chip-days num" :class="`tone-${c.tone}`">{{ c.text }}</b>
              </li>
            </ul>
          </section>

          <!-- 今天 -->
          <section class="today lg scroll-drift scroll-drift--fast" aria-labelledby="today-title">
            <div class="section-head">
              <h2 id="today-title" class="section-title">今天<span v-if="scheduleOwner && !isMobileApp" class="today-who">・{{ scheduleOwner }}</span></h2>
              <span class="clock num" aria-label="現在時間">{{ clock }}</span>
            </div>
            <div class="bell" aria-live="polite">
              <p v-if="bellKicker && !isMobileApp" class="bell-kicker">{{ bellKicker }}</p>
              <p class="bell-big">{{ bellText.big }}</p>
              <p class="bell-small num">{{ bellText.small }}</p>
              <span v-if="bell.progress != null && !dayTrack" class="bell-bar" aria-hidden="true">
                <span :style="{ transform: `scaleX(${bell.progress})` }"></span>
              </span>
              <!-- 接下來三段：現在那句已經寫了下一節，這裡從再下一段開始 -->
              <ul v-if="upNext.length" class="bell-next" aria-live="off">
                <li v-for="s in upNext" :key="s.key">
                  <span class="bell-next-name"><span v-if="s.day" class="bell-next-day">{{ s.day }}</span><span>{{ s.name }}</span><b v-if="s.subject">{{ s.subject }}</b></span>
                  <span class="num">{{ s.time }}</span>
                </li>
              </ul>
              <!-- 還沒登入：今天的節次跟「現在」放在同一塊，看得出今天走到哪裡 -->
              <ol v-if="dayTrack" class="day-track num" aria-hidden="true">
                <li v-for="s in dayTrack" :key="s.key" v-tip="s.tip" :class="{ 'is-now': s.now, 'is-break': !s.no }" :style="{ flexGrow: s.len }">
                  <span class="day-track-bar"><span :style="{ transform: `scaleX(${s.done})` }"></span></span>
                  <span class="day-track-no">{{ s.name }}</span>
                </li>
              </ol>
            </div>
            <!-- 登入的同學：今天自己班的課（手機收起來，點開才看） -->
            <details v-if="myLessons" class="lessons" :open="!isPhone">
              <summary class="lessons-head">
                <span>{{ scheduleOwner }}今天的課</span>
                <span class="muted num">{{ myLessons.length }} 節</span>
              </summary>
              <ol class="lesson-list">
                <li v-for="l in myLessons" :key="l.period" :class="lessonState(l) && `is-${lessonState(l)}`">
                  <span class="lesson-no num">{{ l.period }}</span>
                  <span class="lesson-subject">{{ l.subject }}</span>
                  <span class="lesson-who">{{ l.teachers.join('、') }}<template v-if="l.note"> {{ l.note }}</template></span>
                </li>
              </ol>
            </details>
            <!-- 電腦版：今天每一節一格，上完的實心、現在這節亮紫色 -->
            <div v-if="myLessons" class="periods">
              <p class="periods-text num"><span>今天 {{ myLessons.length }} 節</span><span>上完 {{ myLessons.filter((l) => lessonState(l) === 'past').length }} 節</span></p>
              <ol class="periods-bar" aria-hidden="true">
                <li v-for="l in myLessons" :key="l.period" v-tip="lessonTip(l)" :class="lessonState(l) && `is-${lessonState(l)}`"></li>
              </ol>
            </div>
            <RouterLink v-if="myLessons" :to="{ path: '/login', hash: '#tt-title' }" class="section-link tt-link">看整週課表</RouterLink>
            <!-- 手機版下面「這週」的清單第一個就是今天，不重複列 -->
            <ul v-if="todayEvents.length && (!isMobileApp || isHidden('week'))" class="today-list">
              <li v-for="e in todayEvents" :key="e.id">
                <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`"></span>
                <span>{{ e.title }}</span>
              </li>
            </ul>
            <p v-else-if="!todayEvents.length" class="today-none">今天行事曆上沒有事情</p>
            <div v-if="tomorrowEvents.length" class="tomorrow">
              <p class="tomorrow-title">明天</p>
              <ul class="today-list">
                <li v-for="e in tomorrowEvents.slice(0, 3)" :key="e.id">
                  <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`"></span>
                  <span>{{ e.title }}</span>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <!-- 這週 -->
        <section v-if="!isHidden('week')" class="week" aria-labelledby="week-title">
          <div class="week-head">
            <h2 id="week-title" class="week-title">
              這週<span class="muted">{{ weekCount ? `有 ${weekCount} 件事` : '沒有排定的事' }}</span>
            </h2>
            <RouterLink v-if="!isMobileApp" to="/calendar" class="section-link week-link">看行事曆</RouterLink>
          </div>
          <!-- 手機版：每一天是一個按鈕，點了下面只列那天的事 -->
          <div
            v-if="isMobileApp"
            class="week-grid is-slide"
            role="group"
            aria-label="這週，點一天看那天的事"
            @pointerdown="slide.pointerdown"
            @pointermove="slide.pointermove"
            @pointerup="slide.pointerup"
            @pointercancel="slide.pointercancel"
            @click.capture="slide.clickCapture"
          >
            <button
              v-for="d in week"
              :key="d.key"
              type="button"
              class="wday"
              :class="{ 'is-today': d.isToday, 'is-past': d.isPast, 'is-weekend': d.isWeekend, 'is-picked': pickedDay === d.key }"
              :aria-pressed="pickedDay === d.key"
              @click="pickDay(d)"
            >
              <span class="wday-head num"><b>{{ d.date }}</b>{{ d.weekday }}</span>
              <span v-for="e in d.list.slice(0, 2)" :key="e.id" class="wday-ev" :class="{ 'is-cont': e.cont }">
                <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`"></span>{{ e.title }}
              </span>
            </button>
          </div>
          <!-- 電腦版：每一天各自連到行事曆的那一天 -->
          <div v-else class="week-grid" :style="{ '--days': weekDesk.length }" role="group" aria-label="這週，點一天到行事曆看那天">
            <RouterLink
              v-for="d in weekDesk"
              :key="d.key"
              :to="{ path: '/calendar', query: { d: ymd(d.key) } }"
              class="wday"
              :class="{ 'is-today': d.isToday, 'is-past': d.isPast, 'is-weekend': d.isWeekend }"
            >
              <span class="wday-head num"><b>{{ d.date }}</b>{{ d.weekday }}</span>
              <span v-for="e in d.list.slice(0, 2)" :key="e.id" class="wday-ev" :class="{ 'is-cont': e.cont }">
                <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`"></span>{{ e.title }}
              </span>
              <span v-if="d.list.length > 2" class="wday-more">還有 {{ d.list.length - 2 }} 件</span>
            </RouterLink>
          </div>
          <ul v-if="isMobileApp && weekList.length" class="m-week-list">
            <li v-for="e in weekList" :key="`${e.id}-${e.day.key}`" :class="`tone-${EVENT_TYPES[e.type].tone}`">
              <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`"></span>
              <span class="m-week-ev">{{ e.title }}</span>
              <span class="m-week-day num">{{ e.day.isToday ? '今天' : `週${e.day.weekday} ${e.day.date}` }}</span>
            </li>
          </ul>
          <p v-else-if="isMobileApp && pickedDayObj" class="m-week-empty">{{ pickedDayObj.isToday ? '今天' : `週${pickedDayObj.weekday} ${pickedDayObj.date} 號` }}沒有排定的事</p>
          <RouterLink v-if="isMobileApp && pickedDayObj" :to="{ path: '/calendar', query: { d: ymd(pickedDayObj.key) } }" class="m-week-more">在行事曆看這天</RouterLink>
        </section>
      </div>
    </header>

    <TickerBand v-if="!isHidden('ticker')" :items="ticker" />

    <!-- 共學社群：放在首頁上面，解題系統用科網帳號就能登入 -->
    <section v-if="!isHidden('sig')" class="band sig-band" aria-labelledby="sig-title">
      <div class="container sig-grid">
        <div v-reveal>
          <h2 id="sig-title" class="display">解題系統上線了，<br />用科網帳號就能登入</h2>
          <p class="sig-lead">資訊科自己的程式解題網站：C、C++、Python、JavaScript 線上作答，送出馬上知道對不對。學校 Google 帳號登入，不用註冊。</p>
          <div class="sig-actions">
            <a :href="ojUrl" target="_blank" rel="noopener" class="btn">開始解題</a>
            <RouterLink :to="{ path: '/sig', hash: '#oj-guide' }" class="btn btn--plain">第一次用？看教學</RouterLink>
          </div>
        </div>
        <RouterLink v-reveal="120" to="/sig" class="sig-modules">
          <span v-for="m in SIG_MODULES" :key="m.id" class="sig-module">
            <span class="sig-name">{{ m.label }}</span>
            <span class="sig-state" :class="{ 'is-live': safeUrl(m.url) }">{{ safeUrl(m.url) ? '可以用了' : '即將推出' }}</span>
          </span>
        </RouterLink>
      </div>
    </section>

    <!-- 釘住畫面、捲動推動畫的兩段 -->
    <ScrollStatement v-if="!isHidden('statement')" :segments="statement" />
    <TimelineCard v-if="showRail" :events="events" />

    <div v-if="showUpcoming || !isHidden('news')" class="duo">

    <!-- 近期事項 -->
    <section v-if="showUpcoming" id="upcoming" class="band lg" aria-labelledby="upcoming-title">
      <div class="container">
        <div v-reveal class="band-head">
          <div>
            <h2 id="upcoming-title" class="display">
              {{ afterWeek ? `這週以後，30 天內有 ${within30} 件事` : `接下來 30 天有 ${within30} 件事` }}
            </h2>
          </div>
          <RouterLink to="/calendar" class="section-link">看完整行事曆</RouterLink>
        </div>

        <ol v-if="upcoming.length" class="entries entries--ruled">
          <li v-for="(e, i) in upcoming" :key="e.id" v-reveal="i * 70">
            <RouterLink to="/calendar" class="entry" :class="`tone-${e.tone}`">
              <span class="entry-meta num">
                <span class="entry-type"><span class="dot" :class="`dot--${e.tone}`"></span>{{ EVENT_TYPES[e.type].label }}</span>
                <span>{{ formatRange(e.start, e.end) }}</span>
              </span>
              <span class="entry-title">{{ e.title }}</span>
              <span v-if="e.note" class="entry-sub">{{ prettyNote(e.note) }}</span>
              <span class="entry-aside num">
                <template v-if="e.count.state === 'future'"><b>{{ e.count.days }}</b>天後</template>
                <template v-else>{{ e.count.text }}</template>
              </span>
            </RouterLink>
          </li>
        </ol>
        <p v-else-if="eventsStatus === 'loading'" class="empty">載入中…</p>
        <p v-else-if="eventsStatus === 'error'" class="empty">行事曆讀取失敗，請重新整理再試一次。</p>
        <p v-else class="empty">最近沒有排定的事項</p>
      </div>
    </section>

    <!-- 公告 -->
    <section v-if="!isHidden('news')" class="band band--tint lg" aria-labelledby="news-title">
      <div class="container news-layout">
        <div v-reveal class="news-intro">
          <h2 id="news-title" class="display">最新公告</h2>
          <RouterLink to="/news" class="section-link news-all">全部公告</RouterLink>
        </div>

        <p v-if="newsStatus === 'loading' && !latestNews.length" class="empty">載入中…</p>
        <p v-else-if="newsStatus === 'error'" class="empty">公告讀取失敗，請重新整理再試一次。</p>
        <p v-else-if="!latestNews.length" class="empty">目前沒有公告</p>
        <ul v-else class="entries entries--ruled news-list">
          <li v-for="(a, i) in latestNews" :key="a.id" v-reveal="i * 70">
            <RouterLink :to="`/news/${a.id}`" class="entry">
              <span class="entry-meta num">
                <span v-if="a.pinned" class="pin"><AppIcon name="pin" :size="13" />置頂</span>
                <span class="tag" :class="categoryTone(a.category) && `tag--${categoryTone(a.category)}`">{{ a.category }}</span>
                <span>{{ formatDate(a.createdAt) }}</span>
              </span>
              <span class="entry-title">{{ a.title }}</span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </section>

    </div>

    <!-- 科學會 -->
    <section v-if="team.length && !isHidden('council')" class="band" aria-labelledby="council-title">
      <div class="container">
        <div v-reveal class="band-head">
          <div>
            <h2 id="council-title" class="display">
              第 {{ term }} 屆科學會，<br />有事找這 {{ team.length }} 個人
            </h2>
          </div>
          <RouterLink to="/council" class="section-link">看全部科幹</RouterLink>
        </div>
        <ul class="team">
          <li v-for="(o, i) in team" :key="o.id" v-reveal="(i % 6) * 50">
            <RouterLink :to="`/council/${o.id}`" class="member">
              <img v-if="o.photo" :src="o.photo" :alt="o.name" class="face" loading="lazy" data-morph />
              <span v-else class="face face--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
              <span class="member-text">
                <span class="member-name">{{ o.name }}</span>
                <span class="member-pos">{{ o.position }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- 終端機 -->
    <section v-if="!isHidden('terminal')" id="terminal" class="band" aria-labelledby="term-title">
      <div class="container term-layout">
        <div v-reveal class="term-intro">
          <h2 id="term-title" class="display">用指令逛科網</h2>
          <p class="display-lead">資訊科的網站，當然要能打指令。試試 <code>exam</code>、<code>events</code>、<code>bell</code>，或是 <code>cd calendar</code> 直接換頁。</p>
          <ul class="term-keys" aria-label="鍵盤小技巧">
            <li><kbd>Tab</kbd>自動補完指令</li>
            <li><kbd>↑ ↓</kbd>翻之前打過的指令</li>
            <li><kbd>Ctrl L</kbd>清畫面</li>
          </ul>
        </div>
        <div v-reveal="120" class="term-box">
          <TerminalBox />
          <p class="term-tip">手機鍵盤打字比較慢，下面的指令按鈕可以直接點。</p>
        </div>
      </div>
    </section>

    <!-- 常用連結 -->
    <section v-if="!isHidden('links')" class="band band--tint" aria-labelledby="links-title">
      <div class="container">
        <div v-reveal class="band-head">
          <div>
            <h2 id="links-title" class="display">常用連結</h2>
          </div>
          <RouterLink to="/more" class="section-link">新生專區、科系簡介</RouterLink>
        </div>
        <LinkGroups />
      </div>
    </section>

    <CountdownPicker :open="pickerOpen" @close="pickerOpen = false" />
  </main>
</template>

<style scoped>
/* ---------- 報頭 ---------- */
.masthead {
  padding-top: calc(env(safe-area-inset-top) + var(--topnav-h) + 12px);
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-strong);
}
.masthead .container > * {
  animation: rise var(--dur-3) var(--ease-out) backwards;
}
.masthead .container > :nth-child(2) { animation-delay: 0.08s; }
.masthead .container > :nth-child(3) { animation-delay: 0.16s; }
.is-loading .masthead .container > * {
  animation-play-state: paused;
}

/* 日期列：一行小字，不加線 */
.dateline {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0 0;
  font-variant-numeric: tabular-nums;
  font-size: 0.75rem;
  color: var(--ink-2);
}

.top-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 32px;
  padding: 28px 0 36px;
}
@media (min-width: 900px) {
  .top-grid {
    grid-template-columns: minmax(0, 7fr) minmax(0, 4fr);
    gap: 64px;
    padding: 48px 0 56px;
  }
  .today {
    padding-left: 40px;
    border-left: 1px solid var(--line);
  }
  /* 左右兩欄一樣高：倒數那欄把學期進度和其他倒數推到底，右邊今天的課排兩欄變短 */
  .countdown {
    display: flex;
    flex-direction: column;
  }
  .countdown > .m-progress {
    margin-top: auto;
    padding-top: 28px;
  }
  .countdown > .m-progress + .cd-more {
    margin-top: 22px;
  }
  .countdown > .cd-more:not(.m-progress + .cd-more) {
    margin-top: auto;
  }
  .lesson-list {
    columns: 2;
    column-gap: 24px;
  }
  .lesson-list li {
    break-inside: avoid;
  }
  /* 右欄窄（筆電）時，老師名字放到科目下面一行，科目名稱才不會被擠成一字一行 */
  .lessons {
    container-type: inline-size;
  }
  @container (max-width: 640px) {
    .lesson-list li {
      grid-template-columns: 1.6em minmax(0, 1fr);
      row-gap: 0;
    }
    .lesson-who {
      grid-column: 2;
      text-align: left;
    }
  }
}

/* 倒數 */
.exam-label {
  font-size: clamp(1.0625rem, 1.6vw, 1.375rem);
  font-weight: 700;
  color: var(--ink-2);
}
.exam-count {
  display: flex;
  align-items: baseline;
  gap: 0.12em;
  margin-top: 2px;
  margin-left: -0.04em;
  font-weight: 800;
  line-height: 0.88;
}
.exam-num {
  font-size: clamp(6rem, 19vw, 13.5rem);
  letter-spacing: -0.055em;
}
.exam-unit {
  font-size: clamp(1.5rem, 3vw, 2.5rem);
}
.exam-word {
  margin-top: 8px;
  font-size: clamp(2.5rem, 6vw, 4.5rem);
  font-weight: 800;
}
.exam-word--muted {
  font-size: clamp(1.75rem, 4vw, 2.75rem);
  color: var(--ink-3);
}
.exam-date {
  margin-top: 14px;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.countdown .hero-chips {
  list-style: none;
  margin: 20px 0 0;
  padding: 14px 0 0;
  border-top: 1px solid var(--line);
  gap: 8px 24px;
}
/* 每個事項前面已經有色點，不用直線隔開；換行時也不會在第二行開頭多一條線 */
.countdown .hero-chip {
  padding: 0;
  border-left: 0;
}
@media (max-width: 599.98px) {
  .countdown .hero-chips {
    flex-direction: column;
  }
  .countdown .hero-chip {
    padding: 0;
    border-left: 0;
  }
}
/* 倒數標題列：右邊一個小小的「調整」 */
.cd-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.countdown.is-link,
.cd-item.is-link,
.hero-chip.is-link {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.cd-item.is-link:active,
.hero-chip.is-link:active {
  opacity: 0.6;
}
.cd-edit {
  /* 只有三個點、沒有底（2026-12-15）；按的範圍 40×40，點點本身小小的 */
  flex: none;
  display: inline-grid;
  place-items: center;
  width: 40px;
  height: 40px;
  margin: -8px -10px -8px 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: color var(--dur-1), transform var(--dur-1) var(--ease-out);
}
.cd-edit svg {
  fill: currentColor;
}
.cd-edit:hover {
  color: var(--brand);
}
.cd-edit:active {
  transform: scale(0.86);
}
/* 其他倒數：兩到三格並排，數字比主角小、比小字大 */
.cd-more {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
  list-style: none;
  margin: 22px 0 0;
  padding: 0;
  border-top: 1px solid var(--line);
}
.cd-item {
  display: grid;
  gap: 4px;
  padding: 14px 16px 2px 0;
  min-width: 0;
}
.cd-item + .cd-item {
  padding-left: 16px;
  border-left: 1px solid var(--line);
}
@media (max-width: 519.98px) {
  .cd-more {
    grid-template-columns: minmax(0, 1fr);
  }
  .cd-item,
  .cd-item + .cd-item {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    padding: 12px 0;
    border-left: 0;
    border-bottom: 1px solid var(--line);
  }
}
.cd-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cd-days {
  font-size: 1rem;
  font-weight: 700;
  color: var(--tone, var(--ink));
}
.cd-days b {
  margin-right: 2px;
  font-size: clamp(1.75rem, 3.2vw, 2.5rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
}
.cd-item.is-missing .cd-days {
  font-size: 0.875rem;
  color: var(--ink-3);
}
.chip-days {
  margin-left: 2px;
  color: var(--tone);
  font-weight: 700;
}

/* 今天：日期、時間上下都不加線 */
.today .section-head {
  padding-top: 0;
}
.today .section-head::before {
  content: none;
}
.today .bell {
  border-bottom: 0;
}
.clock {
  font-variant-numeric: tabular-nums;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.bell {
  padding: 18px 0 16px;
  border-bottom: 1px solid var(--line);
}
.bell-big {
  font-size: clamp(2rem, 3.4vw, 2.75rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.01em;
}
.bell-small {
  margin-top: 6px;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
/* 這一節過了多少：一條細線，紫色＝「現在」 */
.bell-bar {
  display: block;
  height: 2px;
  margin-top: 14px;
  background: var(--line);
  overflow: hidden;
}
.bell-bar > span {
  display: block;
  height: 100%;
  background: var(--brand);
  transform-origin: left;
  transition: transform 1s linear;
}
.today-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.today-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
  font-weight: 700;
}
/* 共學社群：左邊一句結論＋兩個按鈕，右邊三塊的狀態 */
.sig-grid {
  display: grid;
  gap: 32px;
}
@media (min-width: 900px) {
  .sig-grid {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    align-items: end;
    gap: 64px;
  }
}
.sig-lead {
  margin-top: 16px;
  max-width: 34em;
  color: var(--ink-2);
}
.sig-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}
.sig-modules {
  display: block;
  border-top: 2px solid var(--ink);
}
.sig-module {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 10px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  transition: padding var(--dur-2) var(--ease-out);
}
@media (hover: hover) {
  .sig-modules:hover .sig-module {
    padding-left: 6px;
  }
}
.sig-name {
  font-weight: 800;
}
.sig-state {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.sig-state.is-live {
  color: var(--ink);
  font-weight: 700;
}

/* 今天自己班的課：細線分隔的條列，現在這一節用紫色標「目前所在」 */
.lessons {
  border-bottom: 1px solid var(--line);
}
.lessons-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 12px 0;
  border-top: 1px solid var(--line);
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
  list-style: none;
}
.lessons-head::-webkit-details-marker {
  display: none;
}
.lessons-head .muted {
  font-weight: 500;
  color: var(--ink-3);
}
.lesson-list {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
}
.lesson-list li {
  display: grid;
  /* 科目照自己的長度，老師名字吃剩下的空間、太長就換行（不要反過來把科目擠成直排） */
  grid-template-columns: 1.6em auto minmax(0, 1fr);
  align-items: baseline;
  gap: 10px;
  padding: 5px 0;
  font-size: 0.9375rem;
}
.lesson-no {
  font-variant-numeric: tabular-nums;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.lesson-subject {
  font-weight: 700;
}
.lesson-who {
  font-size: 0.8125rem;
  color: var(--ink-3);
  text-align: right;
}
.lesson-list li.is-past {
  color: var(--ink-3);
}
.lesson-list li.is-past .lesson-subject {
  font-weight: 500;
}
.lesson-list li.is-now .lesson-no,
.lesson-list li.is-now .lesson-subject {
  color: var(--brand);
}
.lesson-list li.is-next .lesson-subject::after {
  content: '下一節';
  margin-left: 8px;
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-3);
}
.today-none {
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
  color: var(--ink-3);
  font-size: 0.9375rem;
}

/* ---------- 手機的報頭：只留一個主角（統測倒數），其他都收成安靜的一行一行 ----------
   日期和時間併成最上面一行；「下一個事項」改成左標題、右「剩幾天」的細線條列；
   「今天」不再有粗線大標，變成一列：左邊小標「今天」，右邊現在的狀態。 */
.dateline-clock {
  display: none;
}
@media (max-width: 899.98px) {
  .masthead {
    padding-top: calc(env(safe-area-inset-top) + var(--topnav-h) + 4px);
  }
  .dateline {
    color: var(--ink-3);
  }
  .dateline-clock {
    display: inline;
  }
  .top-grid {
    gap: 0;
    padding: 22px 0 20px;
  }
  .exam-label {
    font-size: 0.9375rem;
    font-weight: 600;
  }
  .exam-count {
    margin-top: 6px;
  }
  .exam-num {
    font-size: clamp(5.25rem, 27vw, 7.5rem);
  }
  .exam-date {
    margin-top: 10px;
    font-size: 0.8125rem;
    color: var(--ink-3);
  }
  .countdown .hero-chips {
    gap: 0;
    margin-top: 22px;
    padding: 0;
    border-top: 1px solid var(--line-strong);
  }
  .countdown .hero-chip {
    display: flex;
    gap: 10px;
    padding: 11px 0;
    border-bottom: 1px solid var(--line);
    font-size: 0.9375rem;
    color: var(--ink);
    white-space: normal;
  }
  .countdown .hero-chip .dot {
    flex: none;
  }
  .chip-date {
    display: none;
  }
  .chip-days {
    flex: none;
    margin-left: auto;
    padding-left: 12px;
    font-size: 0.875rem;
  }

  .today .section-head {
    display: none;
  }
  .bell {
    display: grid;
    grid-template-columns: 4.2em minmax(0, 1fr);
    align-items: baseline;
    column-gap: 10px;
    padding: 12px 0;
  }
  /* 今天的節次條：窄視窗也佔滿整行 */
  .bell .day-track {
    grid-column: 1 / -1;
    width: 100%;
    margin-top: 12px;
  }
  .bell::before {
    content: '今天';
    grid-row: 1 / span 2;
    font-variant-numeric: tabular-nums;
    font-size: 0.75rem;
    color: var(--ink-3);
  }
  .bell-big {
    font-size: 1.0625rem;
    line-height: 1.4;
  }
  .bell-small {
    grid-column: 2;
    margin-top: 0;
    font-size: 0.8125rem;
    color: var(--ink-3);
  }
  .bell-bar {
    grid-column: 1 / -1;
    margin-top: 10px;
  }
  .today-list li,
  .today-none {
    padding: 11px 0;
    font-size: 0.9375rem;
  }
  .today-none {
    display: none;
  }
}

/* 這週：七格，今天上面一條紫線 */
.week {
  /* 有自己的底色、疊在上面：往下捲時倒數會滑到這一段「底下」（視差） */
  position: relative;
  z-index: 1;
  padding-top: 4px;
  padding-bottom: 28px;
  background: var(--bg);
}
.week-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 10px;
  font-size: 1rem;
  font-weight: 800;
}
.week-title .muted {
  font-size: 0.875rem;
  font-weight: 500;
}
.week-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  border-top: 1px solid var(--ink);
}
.wday {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 108px;
  padding: 10px 10px 12px;
  border-right: 1px solid var(--line);
  transition: background var(--dur-1);
}
.wday:first-child {
  padding-left: 0;
}
.wday:last-child {
  border-right: 0;
}
.wday-head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.wday-head b {
  font-size: 1.375rem;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: -0.02em;
}
.wday.is-weekend .wday-head b {
  color: var(--ink-3);
}
.wday.is-past {
  opacity: 0.45;
}
.wday.is-today::before {
  content: '';
  position: absolute;
  left: 0;
  right: 10px;
  top: -1px;
  height: 4px;
  border-radius: 999px;
  background: var(--brand);
}
.wday.is-today .wday-head b {
  color: var(--brand);
}
.wday-ev {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 0.8125rem;
  line-height: 1.4;
  font-weight: 600;
}
.wday-ev .dot {
  width: 6px;
  height: 6px;
  transform: translateY(-1px);
}
.wday-more {
  font-size: 0.75rem;
  color: var(--ink-3);
}
/* 電腦版滑過某一天：格子裡浮出一塊圓角底色（不是整格方塊變灰） */
@media (hover: hover) and (pointer: fine) and (min-width: 720px) {
  .wday {
    isolation: isolate;
  }
  a.wday::after {
    content: '';
    position: absolute;
    inset: 6px 4px 4px -6px;
    z-index: -1;
    border-radius: 12px;
    background: var(--surface-2);
    opacity: 0;
    transform: scale(0.96);
    transition: opacity 180ms var(--ease-out), transform 220ms var(--ease-out);
  }
  a.wday:not(:first-child)::after {
    left: 4px;
  }
  a.wday:hover::after {
    opacity: 1;
    transform: none;
  }
}
/* 手機：七格太擠，改成直的一天一列，只列有事的日子和今天 */
@media (max-width: 719.98px) {
  .week-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .wday {
    display: grid;
    grid-template-columns: 4.2em minmax(0, 1fr);
    align-items: baseline;
    gap: 4px 10px;
    min-height: 0;
    padding: 10px 0;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }
  .wday-head {
    grid-row: 1 / span 3;
  }
  .wday > :not(.wday-head),
  .wday.is-today::after {
    grid-column: 2;
  }
  .wday-head b {
    font-size: 1.125rem;
  }
  .wday:not(.is-today):not(:has(.wday-ev:not(.is-cont))) {
    display: none;
  }
  .wday-ev.is-cont {
    display: none;
  }
  .wday.is-today::before {
    top: 0;
    bottom: 0;
    left: -12px;
    right: auto;
    width: 3px;
    height: auto;
  }
  .wday.is-today:not(:has(.wday-ev:not(.is-cont)))::after {
    content: '今天沒事';
    font-size: 0.8125rem;
    color: var(--ink-3);
  }
}

/* ---------- 終端機 ---------- */
.term-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 32px;
}
@media (min-width: 900px) {
  .term-layout {
    grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
    gap: 72px;
    align-items: center;
  }
}
.term-intro code {
  white-space: nowrap;
  padding: 1px 7px;
  border-radius: 6px;
  background: var(--brand-soft);
  font-family: var(--font-mono);
  font-size: 0.875em;
  color: var(--brand);
}
/* 鍵盤小技巧：只有電腦版有鍵盤才顯示；手機改顯示終端機下面那行 */
.term-keys {
  display: none;
  margin: 22px 0 0;
  padding: 0;
  list-style: none;
  gap: 10px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.term-keys li {
  display: flex;
  align-items: center;
  gap: 12px;
}
.term-keys kbd {
  min-width: 4.5em;
  padding: 3px 12px;
  border: 0;
  box-shadow: var(--clear-edge);
  border-radius: 999px;
  background: var(--clear);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  text-align: center;
  color: var(--ink);
}
.term-tip {
  margin: 12px 4px 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
@media (min-width: 900px) {
  .term-keys {
    display: grid;
  }
  .term-tip {
    display: none;
  }
}

/* ---------- 公告 ---------- */
.news-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 40px;
}
@media (min-width: 900px) {
  .news-layout {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 80px;
    align-items: start;
  }
  .news-intro {
    position: sticky;
    top: calc(var(--topnav-h) + 40px);
  }
}
.news-btn {
  margin-top: 28px;
}
.news-list {
  align-self: start;
}
.pin {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-weight: 700;
  color: var(--ink-2);
}
/* 公告標題比較長：電腦版日期和分類放在標題上面，不用左邊那一欄 */
.news-list .entry {
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'meta aside' 'title aside';
}
.entries.news-list .entry-meta {
  flex-direction: row;
  align-items: center;
  padding-top: 0;
  margin-bottom: 4px;
}

/* ---------- 科學會：一排名牌，像辦公室門口的值日表 ---------- */
.team {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr));
  border-top: 1px solid var(--line-strong);
}
.member {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
}
.face {
  flex: none;
  transition: transform var(--dur-2) var(--ease-spring);
  width: 52px;
  height: 52px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--surface-2);
}
.face--initial {
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--bg);
  font-size: 0.875rem;
  font-weight: 700;
}
@media (hover: hover) and (pointer: fine) {
  .member {
    transition: padding var(--dur-2) var(--ease-out);
  }
  .member:hover {
    padding-left: 10px;
  }
  .member:hover .face {
    transform: rotate(-8deg) scale(1.08);
  }
}
.member:active {
  opacity: 0.6;
}
.member-text {
  display: flex;
  flex-direction: column;
}
.member-name {
  font-size: 1.0625rem;
  font-weight: 800;
}
.member-pos {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
/* ================= 手機版（App 風格，html.m-app）================= */
.m-app .masthead {
  padding-top: calc(env(safe-area-inset-top) + 9px);
  padding-bottom: 0;
  border-bottom: 0;
}
.m-app .masthead .container {
  padding: 0 16px;
}
.m-greet {
  display: flex;
  flex-direction: column;
  justify-content: center;
  /* 首頁上方也是跟其他頁一樣的一排按鈕，問候語放在那排下面 */
  margin: 58px 2px 4px;
}
.m-greet-date {
  font-size: 0.8125rem;
  color: var(--ink-2);
  line-height: 1.3;
}
.m-greet-hi {
  font-size: 1.625rem;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.m-app .top-grid {
  gap: 16px;
  padding: 16px 0 0;
}

/* 倒數：白色卡片，大數字＋右邊日期＋細進度條 */
.m-app .countdown {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  column-gap: 12px;
  padding: 18px 20px 20px;
  border-radius: 30px;
  background: var(--surface);
}
.m-app .countdown > * {
  grid-column: 1 / -1;
}
.m-app .cd-head {
  align-items: center;
  margin-bottom: 10px;
}
.m-app .exam-label {
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--ink);
}
.m-app .countdown .exam-count {
  grid-column: 1;
  margin: 0;
  line-height: 1;
}
.m-app .exam-num {
  font-size: 4rem;
  letter-spacing: -0.03em;
}
.m-app .exam-unit {
  font-size: 1.125rem;
  margin-left: 2px;
}
.m-app .countdown .exam-count + .exam-date {
  grid-column: 2;
  margin: 0 0 4px;
  text-align: right;
  line-height: 1.5;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.m-app .exam-word {
  font-size: 2rem;
}
.m-progress {
  margin-top: 16px;
}
.m-progress-text {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.m-progress-text b {
  color: var(--ink);
}
.m-progress-bar {
  display: block;
  height: 12px;
  border-radius: 999px;
  background: rgb(var(--brand-rgb) / 0.09);
}
.m-progress-bar > span {
  position: relative;
  display: block;
  height: 100%;
  min-width: 12px;
  border-radius: 999px;
  /* 一片平的有色玻璃：越靠近今天顏色越濃，亮邊只在左上和右下 */
  background: linear-gradient(90deg, rgb(var(--brand-rgb) / 0.32), var(--brand));
  box-shadow: inset 1.25px 1.25px 0.75px -0.5px rgb(255 255 255 / 0.75), inset -1.5px -1.25px 0.75px -0.5px rgb(255 255 255 / 0.7), 6px 5px 14px -5px rgb(var(--brand-rgb) / 0.5);
  transform-origin: left;
  animation: m-grow 1.2s var(--ease-out) 0.3s backwards;
}
@keyframes m-grow {
  from {
    transform: scaleX(0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .m-progress-bar > span,
  .m-progress-bar > span::after {
    animation: none;
  }
}
/* 下一場考試／放假／活動（和其他自己選的倒數）：三格小方塊，顏色只在小標和數字 */
.m-app .countdown .hero-chips,
.m-app .cd-more {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 0;
  margin: 16px 0 0;
  padding: 12px 0 0;
  border: 0;
  border-top: 1px solid var(--line);
}
.m-app .countdown .hero-chip,
.m-app .cd-item,
.m-app .cd-item + .cd-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: 2px 12px;
  border: 0;
  border-radius: 0;
  background: transparent;
  font-size: 0.8125rem;
  line-height: 1.35;
  color: var(--ink);
  white-space: normal;
}
.m-app .countdown .hero-chip:first-child,
.m-app .cd-item:first-child {
  padding-left: 0;
}
.m-app .countdown .hero-chip + .hero-chip,
.m-app .cd-item + .cd-item {
  border-left: 1px solid var(--line);
}
.m-app .countdown .hero-chip .dot {
  margin-bottom: 4px;
}
.m-app .chip-days,
.m-app .cd-days {
  margin: 2px 0 0;
  padding: 0;
  font-size: 0.875rem;
  font-weight: 800;
}
.m-app .cd-days b {
  font-size: 1.25rem;
}
/* 小格的名字：撐滿格子、最多兩行，太長就「…」，不會跑出格子外 */
.m-app .cd-item .cd-title {
  display: -webkit-box;
  align-self: stretch;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  white-space: normal;
  overflow-wrap: anywhere;
  font-size: 0.8125rem;
  line-height: 1.35;
}
.m-app .cd-item .cd-title .dot {
  display: inline-block;
  margin: 0 6px 1px 0;
  vertical-align: middle;
}

/* 倒數日期：右邊兩行（年／月日），「大約還有幾週」手機上省略 */
.m-app .exam-weeks {
  display: none;
}
.m-app .exam-y {
  display: block;
}
/* 今天：黑色卡片 */
.m-app .today {
  order: -1; /* 打開手機最想知道的是現在第幾節，放在倒數前面（2026-12-16 改版） */
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 18px 20px;
  border-radius: 30px;
  /* 深色的厚玻璃：左上受光、邊緣一圈反光 */
  background: linear-gradient(155deg, #3b3846, #18161f 44%, #2a2733);
  box-shadow: inset 0 1px 0.5px rgb(255 255 255 / 0.4), inset 0 -1px 0.5px rgb(255 255 255 / 0.18), inset 0 0 0 0.75px rgb(255 255 255 / 0.12), 0 12px 28px -8px rgb(20 14 40 / 0.38);
  color: #ffffff;
  --ink: #ffffff;
  --ink-2: #c9c3d6;
  --ink-3: #8f8a9c;
  --line: #2e2a38;
  --line-strong: #3a3546;
}
.m-app .today .section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  padding: 0;
}
.m-app .today .section-title {
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-2);
}
.m-app .today .bell {
  display: block;
  padding: 4px 0;
}
/* 卡片上面已經寫了「今天」，這裡不再重複 */
.m-app .today .bell::before {
  content: none;
}
.m-app .today .tt-link {
  align-self: flex-start;
  margin: 2px 0 4px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
/* 黑底時黑色卡片會跟其他卡片混在一起：改成帶一點紫（紫色＝今天） */
:root.m-app[data-theme='dark'] .today {
  background: linear-gradient(155deg, color-mix(in srgb, var(--brand) 36%, var(--surface)), color-mix(in srgb, var(--brand) 18%, var(--surface)) 46%, color-mix(in srgb, var(--brand) 28%, var(--surface)));
  --line: color-mix(in srgb, var(--brand) 22%, #2e2a38);
}
:root.m-app[data-theme='dark'] .bell-bar {
  background: rgb(255 255 255 / 0.12);
}
.m-app .bell-big {
  font-size: 1.375rem;
}
.m-app .bell-bar {
  height: 8px;
  margin-top: 12px;
  border-radius: 999px;
  background: #34303f;
}
.m-app .bell-bar > span {
  border-radius: 999px;
  background: var(--brand-light);
}
.m-app .today .lessons-head .muted {
  color: var(--ink-3);
}
.m-app .today-list li:last-child {
  border-bottom: 0;
}

/* 這週：白色卡片，七格並排（今天黑底），下面列出這週的事 */
.m-app .week {
  margin-top: 16px;
  padding: 16px 14px 14px;
  border: 0;
  border-radius: 30px;
  background: var(--surface);
}
.m-app .week-title {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin: 0 0 12px;
  padding: 0 6px;
  font-size: 1.0625rem;
  font-weight: 700;
}
.m-app .week-title .muted {
  font-size: 0.8125rem;
  font-weight: 400;
}
.m-app .week-grid {
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
  border: 0;
}
.m-app .wday,
.m-app .wday:not(.is-today):not(:has(.wday-ev:not(.is-cont))) {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-height: 0;
  padding: 10px 0;
  border: 0;
  border-radius: 999px;
  text-align: center;
}
.m-app .is-slide {
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}
.m-app .wday-head {
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  font-size: 0.75rem;
  color: var(--ink-2);
  line-height: 1.3;
}
.m-app .wday-head b {
  font-size: 1.0625rem;
  color: var(--ink);
}
.m-app .wday.is-past {
  opacity: 0.5;
}
/* 今天那格用紫色（紫色＝今天），深色留給最上面「現在」那張卡 */
.m-app .wday.is-today {
  background: linear-gradient(180deg, color-mix(in srgb, var(--brand) 86%, #fff), var(--brand) 50%, color-mix(in srgb, var(--brand) 92%, #fff));
  box-shadow: inset 0 1px 0.5px rgb(255 255 255 / 0.55), inset 0 -10px 14px -10px rgb(255 255 255 / 0.45), 0 5px 14px -4px color-mix(in srgb, var(--brand) 45%, transparent);
  opacity: 1;
}
.m-app .wday.is-today :is(.wday-head, .wday-head b) {
  color: var(--on-brand);
}
.m-app .wday.is-today::before,
.m-app .wday.is-today::after,
.m-app .wday-more {
  display: none;
}
/* 格子裡只留小圓點，事情的名字列在下面 */
.m-app .wday-ev,
.m-app .wday-ev.is-cont {
  display: inline-flex;
  justify-content: center;
  width: auto;
  font-size: 0;
}
.m-app .wday-ev .dot {
  margin: 0;
}
.m-app .wday .wday-ev + .wday-ev {
  margin-top: -2px;
}
/* 手機版的七格是按鈕：點了的那天圍一圈（今天本來就是實心，不用再圍） */
.m-app button.wday {
  width: 100%;
  font: inherit;
  color: inherit;
  background: transparent;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background var(--dur-1) var(--ease-out), box-shadow var(--dur-1) var(--ease-out), transform var(--dur-1) var(--ease-out);
}
/* 電腦版的「滑過整排變灰」不要套到手機版的按鈕上 */
.m-app .week-grid:hover .wday:not(.is-today) {
  background: transparent;
}
.m-app button.wday:active {
  transform: scale(0.94);
}
.m-app .wday.is-picked:not(.is-today) {
  opacity: 1;
  background: var(--bead);
  box-shadow: var(--bead-edge), 0 0 0 1px var(--line-strong);
}
.m-app .wday.is-today.is-picked {
  box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--ink);
}
:root.m-app[data-theme='dark'] .wday.is-today.is-picked {
  box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--brand);
}
.m-week-empty {
  margin: 12px 0 0;
  padding: 12px 0 0;
  border-top: 1px solid var(--line);
  font-size: 0.875rem;
  color: var(--ink-2);
}
.m-week-more {
  display: block;
  margin-top: 10px;
  padding: 4px 6px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--ink);
  text-align: right;
}
.m-week-more::after {
  content: ' →';
}
.m-week-list {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: grid;
  gap: 0;
  border-top: 1px solid var(--line);
}
.m-week-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  font-size: 0.9375rem;
}
.m-week-list li + li {
  border-top: 1px solid var(--line);
}
.m-week-ev {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.m-week-day {
  flex: none;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--tone, var(--ink-2));
}

/* 共學社群：白色卡片（以前右上角的 </> 浮水印會壓到標題，2026-12-15 拿掉） */
.m-app .sig-grid {
  position: relative;
  gap: 18px;
}
.m-app .sig-lead {
  font-size: 0.875rem;
}
.m-app .sig-actions {
  margin-top: 16px;
}
.m-app .sig-modules {
  display: grid;
  gap: 0;
  border: 0;
  border-top: 1px solid var(--line);
}
.m-app .sig-module {
  padding: 12px 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}
.m-app .sig-module + .sig-module {
  border-top: 1px solid var(--line);
}

/* 公告：條列的每一則一個白色小卡 */
.m-app .news-intro .display-lead {
  display: none;
}
.m-app .news-btn {
  margin-top: 12px;
}

/* 科學會：一排圓形大頭照 */
.m-app .team {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px 8px;
  border: 0;
}
.m-app .member {
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  text-align: center;
}
.m-app .face {
  width: 56px;
  height: 56px;
  border-radius: 50%;
}
.m-app .member-name {
  font-size: 0.8125rem;
}
.m-app .member-pos {
  font-size: 0.75rem;
}
/* ===== 電腦版首頁（2026-12-23 整理）=====
 * 倒數、今天各一張圓角卡；倒數下面其他事項一件一列；今天的「現在」是唯一一塊深色；
 * 這週是一整片分成幾欄；往後的事只有時間軸（TimelineCard）一種，收起來才換成近期事項清單。 */
.cd-edit-text,
.news-all,
.week-link {
  display: none;
}
@media (min-width: 900px) {
  :root:not(.m-app) .top-grid {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    /* 兩張卡各自照內容高度（2026-12-18）：登入後右邊「今天」有課表會變很高，
       以前左邊倒數被拉成一樣高、中間空一大塊，學期進度和其他倒數被推到最底下看不到 */
    align-items: start;
    gap: 24px;
    padding: 20px 0 36px;
  }
  :root:not(.m-app) .countdown > .m-progress {
    margin-top: 28px;
    padding-top: 0;
  }
  :root:not(.m-app) .countdown > .cd-more:not(.m-progress + .cd-more) {
    margin-top: 24px;
  }
  :root:not(.m-app) .countdown,
  :root:not(.m-app) .today,
  :root:not(.m-app) .duo > .band {
    border: 1px solid var(--glass-border);
    border-radius: 32px;
    background: var(--glass-bg-strong);
    box-shadow: var(--glass-shadow);
    transition: box-shadow 0.3s var(--ease-out);
  }
  :root:not(.m-app) .countdown {
    padding: 28px 32px 28px;
  }
  :root:not(.m-app) .today {
    padding: 24px 28px 26px;
    border-left: 1px solid var(--glass-border);
  }
  /* 換一個倒數：三個點換成一顆有字的小膠囊 */
  :root:not(.m-app) .cd-edit {
    width: auto;
    height: 34px;
    margin: -4px 0;
    padding: 0 14px;
    border-radius: 999px;
    background: var(--clear);
    box-shadow: var(--clear-edge);
    color: var(--brand);
    font-size: 0.8125rem;
    font-weight: 700;
  }
  :root:not(.m-app) .cd-edit svg {
    display: none;
  }
  :root:not(.m-app) .cd-edit-text {
    display: inline;
  }
  :root:not(.m-app) .cd-edit-text::after {
    content: ' ▾';
    font-size: 0.7em;
  }
  :root:not(.m-app) .exam-num {
    font-size: clamp(5.5rem, 9vw, 9rem);
  }
  /* 其他倒數／下一個事項：卡片裡不再放小卡，一件事一列，左邊名稱、右邊天數對齊 */
  :root:not(.m-app) .countdown .cd-more,
  :root:not(.m-app) .countdown .hero-chips {
    display: block;
    margin-top: 22px;
    padding: 0;
    border-top: 1px solid var(--line);
  }
  :root:not(.m-app) .countdown .cd-item,
  :root:not(.m-app) .countdown .hero-chip {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto 6.5em;
    align-items: baseline;
    gap: 12px;
    min-height: 48px;
    padding: 11px 0;
    border: 0;
    font-size: 1rem;
    font-weight: 600;
    color: var(--ink);
    transition: color 0.16s ease;
  }
  :root:not(.m-app) .countdown .cd-item {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  :root:not(.m-app) .countdown :is(.cd-item, .hero-chip) + li {
    border-top: 1px solid var(--line);
  }
  :root:not(.m-app) .countdown :is(.cd-item, .hero-chip):last-child {
    padding-bottom: 0;
    min-height: 0;
  }
  :root:not(.m-app) .countdown .chip-title,
  :root:not(.m-app) .countdown .cd-title {
    font-size: 1rem;
    color: inherit;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :root:not(.m-app) .chip-date {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--ink-3);
  }
  :root:not(.m-app) .countdown .chip-days,
  :root:not(.m-app) .countdown .cd-days {
    margin: 0;
    font-size: 1.125rem;
    font-weight: 800;
    text-align: right;
  }
  :root:not(.m-app) .countdown .cd-days b {
    font-size: 1.375rem;
  }
  @media (hover: hover) and (pointer: fine) {
    :root:not(.m-app) .countdown :is(.cd-item, .hero-chip).is-link:hover {
      color: var(--brand);
    }
  }

  /* 今天：上面小字是班級；「現在」那塊深色，下課進度條在裡面 */
  :root:not(.m-app) .today-who {
    font-weight: 600;
    color: var(--ink-3);
  }
  /* 「現在」是整個首頁唯一一塊深色。右邊比左邊矮的時候，由它長高補滿，兩張卡下緣對齊 */
  :root:not(.m-app) .today {
    display: flex;
    flex-direction: column;
    align-self: stretch;
  }
  :root:not(.m-app) .today .bell {
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
    margin-top: 14px;
    padding: 22px 24px 22px;
    border-radius: 22px;
    background: var(--solid-bg);
    color: var(--solid-ink);
    box-shadow: var(--solid-shadow);
  }
  :root:not(.m-app) .bell .day-track {
    margin: auto 0 0;
    padding-top: 22px;
  }
  /* 接下來三段：細線分開，一列一件，時間靠右對齊 */
  :root:not(.m-app) .bell-next {
    display: block;
    margin: 16px 0 0;
    padding: 0;
    list-style: none;
  }
  .bell-next li {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 9px 0;
    border-top: 1px solid color-mix(in srgb, var(--solid-ink) 14%, transparent);
    font-size: 0.9375rem;
    line-height: 1.375rem;
    color: var(--solid-ink);
  }
  .bell-next li > .num {
    color: var(--solid-sub);
    white-space: nowrap;
  }
  .bell-next-name {
    display: flex;
    gap: 8px;
    min-width: 0;
  }
  .bell-next-name b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bell-next-day {
    color: var(--solid-sub);
  }
  .bell .day-track-bar {
    background: color-mix(in srgb, var(--solid-ink) 18%, transparent);
  }
  .bell .day-track-bar span {
    background: color-mix(in srgb, var(--solid-ink) 60%, transparent);
  }
  .bell .day-track .is-now .day-track-bar span {
    background: color-mix(in srgb, var(--brand) 60%, var(--solid-ink));
  }
  .bell .day-track-no {
    color: var(--solid-sub);
  }
  .bell .day-track .is-now .day-track-no {
    color: var(--solid-ink);
  }
  :root:not(.m-app) .bell-kicker {
    margin-bottom: 4px;
    font-size: 0.8125rem;
    font-weight: 700;
    color: color-mix(in srgb, var(--brand) 55%, var(--solid-ink));
  }
  :root:not(.m-app) .today .bell-big {
    font-size: clamp(1.75rem, 2.8vw, 2.5rem);
  }
  :root:not(.m-app) .today .bell-small {
    color: var(--solid-sub);
  }
  :root:not(.m-app) .today .bell-bar {
    background: color-mix(in srgb, var(--solid-ink) 22%, transparent);
    border-radius: 2px;
  }
  :root:not(.m-app) .today .bell-bar > span {
    background: color-mix(in srgb, var(--brand) 60%, var(--solid-ink));
  }
  :root:not(.m-app) .today .tt-link {
    align-self: flex-start;
    margin-top: 12px;
    color: var(--brand);
  }
  /* 這週：標題大一點、右邊連到行事曆；每天一張小卡，今天那張深色 */
  :root:not(.m-app) .week {
    background: transparent;
  }
  :root:not(.m-app) .week-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    margin-bottom: 14px;
  }
  :root:not(.m-app) .week-link {
    display: inline;
  }
  :root:not(.m-app) .week-title {
    align-items: baseline;
    gap: 0;
    margin: 0;
    font-size: 1.75rem;
    font-weight: 800;
    color: var(--ink);
  }
  :root:not(.m-app) .week-title .muted {
    margin: 0;
    font-size: inherit;
    font-weight: inherit;
    color: inherit;
  }
  /* 一整片玻璃分成幾欄，不是每天一張卡；今天那欄淡淡一層紫、日期反白，深色留給上面「現在」 */
  :root:not(.m-app) .week-grid {
    grid-template-columns: repeat(var(--days, 7), minmax(0, 1fr));
    overflow: hidden;
    border: 1px solid var(--glass-border);
    border-radius: 28px;
    background: var(--glass-bg-strong);
    box-shadow: var(--glass-shadow);
  }
  :root:not(.m-app) .wday,
  :root:not(.m-app) .wday:first-child {
    min-height: 124px;
    padding: 16px 18px 18px;
    border: 0;
    transition: background-color 0.2s ease;
  }
  :root:not(.m-app) .wday + .wday {
    border-left: 1px solid var(--line);
  }
  :root:not(.m-app) .wday.is-past {
    opacity: 1;
  }
  :root:not(.m-app) .wday.is-past > * {
    opacity: 0.5;
  }
  :root:not(.m-app) .wday-head {
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
    min-height: 34px;
  }
  :root:not(.m-app) .wday-ev {
    font-size: 0.9375rem;
  }
  :root:not(.m-app) .wday.is-today {
    background: rgb(var(--brand-rgb) / 0.08);
  }
  :root:not(.m-app) .wday.is-today::before {
    content: none;
  }
  :root:not(.m-app) .wday.is-today .wday-head {
    color: var(--brand);
    font-weight: 700;
  }
  :root:not(.m-app) .wday.is-today .wday-head b {
    display: grid;
    place-items: center;
    min-width: 34px;
    height: 34px;
    border-radius: 99px;
    background: var(--brand);
    color: var(--on-brand);
    font-size: 1.125rem;
  }
  :root:not(.m-app) a.wday::after {
    content: none;
  }
  @media (hover: hover) and (pointer: fine) {
    :root:not(.m-app) a.wday:not(.is-today):hover {
      background: var(--hover-glass);
    }
    :root:not(.m-app) a.wday.is-today:hover {
      background: rgb(var(--brand-rgb) / 0.14);
    }
  }

  /* 近期事項、公告：並排兩張卡 */
  :root:not(.m-app) .duo {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
    max-width: calc(var(--content-max) + var(--gutter) * 2);
    margin: 0 auto;
    padding: 32px var(--gutter);
  }
  :root:not(.m-app) .duo > .band {
    min-width: 0;
    margin: 0;
    padding: 26px 28px 18px;
  }
  :root:not(.m-app) .duo > .band--tint {
    animation: none;
    clip-path: none;
  }
  :root:not(.m-app) .duo > .band:only-child {
    grid-column: 1 / -1;
  }
  :root:not(.m-app) .duo .container {
    max-width: none;
    padding: 0;
  }
  :root:not(.m-app) .duo .band-head,
  :root:not(.m-app) .duo .news-intro {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 2px 16px;
    margin-bottom: 8px;
  }
  :root:not(.m-app) .duo .news-intro > .kicker {
    grid-column: 1 / -1;
  }
  :root:not(.m-app) .duo .display {
    font-size: 1.625rem;
    line-height: 1.3;
  }
  :root:not(.m-app) .duo .display br {
    display: none;
  }
  :root:not(.m-app) .duo .display-lead,
  :root:not(.m-app) .duo .news-btn {
    display: none;
  }
  :root:not(.m-app) .news-all {
    display: inline;
  }
  :root:not(.m-app) .duo .news-layout {
    display: block;
  }
  :root:not(.m-app) .duo .news-intro {
    position: static; /* 在卡片裡不跟著捲，不然會蓋到下面的公告 */
  }
  :root:not(.m-app) .duo .entries--ruled {
    border-top: 0;
  }
  :root:not(.m-app) .duo .entries > li:last-child .entry {
    border-bottom: 0;
  }
}


/* 今天幾節、明天：電腦和手機都有 */
.periods {
  margin-top: 16px;
}
.periods-text {
  display: flex;
  justify-content: space-between;
  font-size: 0.75rem;
  color: var(--ink-3);
}
.periods-bar {
  display: flex;
  gap: 4px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.periods-bar li {
  position: relative;
  flex: 1;
  height: 6px;
  border-radius: 99px;
  background: var(--line);
}
/* 條很細，上下多留一點好按 */
.periods-bar li::after {
  content: '';
  position: absolute;
  inset: -18px -2px;
}
.periods-bar li.is-past {
  background: color-mix(in srgb, var(--brand) 45%, var(--surface));
}
.periods-bar li.is-now {
  background: var(--brand);
}
.periods-bar li.is-next {
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--brand) 35%, transparent) 0 3px, transparent 3px 6px);
}
/* 今天的節次：每一節長短照真正的時間，走過的填滿，現在這節的數字放大變色 */
.bell-next {
  display: none;
}
.day-track {
  display: flex;
  gap: 5px;
  margin: 20px 0 4px;
  padding: 0;
  list-style: none;
}
.day-track li {
  flex: 1 1 0;
  min-width: 0;
  text-align: center;
}
.day-track:has(.is-tipped) li:not(.is-tipped),
.periods-bar:has(.is-tipped) li:not(.is-tipped) {
  opacity: 0.45;
}
.day-track li,
.periods-bar li {
  transition: opacity 0.16s ease;
}
.day-track-bar {
  display: block;
  height: 8px;
  overflow: hidden;
  border-radius: 99px;
  background: var(--line);
}
.day-track-bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: color-mix(in srgb, var(--brand) 45%, var(--surface));
  transform-origin: left;
  transition: transform 600ms cubic-bezier(0.23, 1, 0.32, 1);
}
.day-track .is-now .day-track-bar span {
  background: var(--brand);
}
.day-track-no {
  display: block;
  margin-top: 8px;
  font-size: 0.8125rem;
  line-height: 1.3125rem;
  color: var(--ink-3);
  white-space: nowrap;
}
.day-track .is-now .day-track-no {
  font-weight: 800;
  color: var(--ink);
}
/* 午餐、午休：矮一點，跟上課的分得開 */
.day-track .is-break .day-track-bar {
  height: 4px;
  margin: 2px 0;
}
.day-track .is-break .day-track-no {
  font-size: 0.6875rem;
  line-height: 1.3125rem;
}
.tomorrow {
  margin-top: 18px;
}
/* 清單最後一列不畫底線，不然會跟下一塊的線疊成兩條 */
.today .today-list li:last-child,
.today .today-none {
  border-bottom: 0;
}
.tomorrow-title {
  margin-bottom: 4px;
  font-weight: 800;
}

</style>
