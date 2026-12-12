<script setup>
// 互動式終端機：資訊科嘛，總要有一個可以打指令的地方。
// 指令都是讀網站本身的資料（行事曆、公告、科幹、作息），也可以用 cd 換頁。
// 支援：上下鍵翻歷史指令、Tab 自動補完、Ctrl+L 清畫面。
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useEvents, useAnnouncements, useSettings, useOfficers, useSiteContent, useTeachers } from '@/stores/content'
import { EVENT_TYPES } from '@/constants/types'
import { bellStatus } from '@/constants/schedule'
import { daysUntil, eventCountdown, formatDate, formatRange, formatFullDate } from '@/utils/date'
import { sortAnnouncements } from '@/utils/announcements'

const router = useRouter()
const { events } = useEvents()
const { content } = useSiteContent()
const { teachers } = useTeachers()
const { announcements } = useAnnouncements()
const { settings } = useSettings()
const { officers, term } = useOfficers()

const PAGES = { home: '/', calendar: '/calendar', news: '/news', council: '/council', more: '/more' }
const PAGE_LABEL = { home: '首頁', calendar: '行事曆', news: '公告', council: '科學會', more: '更多' }

// 每一行輸出：{ kind: 'in' | 'out' | 'err' | 'dim' | 'ok', text, tone?, to? }
const lines = ref([])
const input = ref('')
const history = []
let hIndex = -1
const screen = ref(null)
const field = ref(null)

const upcoming = computed(() =>
  events.value.filter((e) => eventCountdown(e).state !== 'past').sort((a, b) => a.start - b.start)
)

function print(text, kind = 'out', extra = {}) {
  lines.value.push({ id: lines.value.length + Math.random(), text, kind, ...extra })
}

const COMMANDS = {
  help: {
    desc: '列出所有指令',
    run() {
      print('可以用的指令：', 'dim')
      for (const [name, c] of Object.entries(COMMANDS)) {
        if (!c.hidden) print(`  ${name.padEnd(10)}${c.desc}`)
      }
      print('小技巧：↑ ↓ 翻之前的指令，Tab 自動補完，Ctrl+L 清畫面', 'dim')
    }
  },
  ls: {
    desc: '列出網站的頁面',
    run() {
      print(Object.keys(PAGES).map((k) => `${k}/`).join('   '))
    }
  },
  cd: {
    desc: '換頁，例如 cd calendar',
    run([page]) {
      if (!page || page === '~' || page === '/') page = 'home'
      page = page.replace(/\/$/, '')
      if (page === '..') return print('已經在最上層了', 'dim')
      if (!PAGES[page]) return print(`cd: 找不到 ${page}（打 ls 看有哪些）`, 'err')
      print(`→ 前往${PAGE_LABEL[page]}`, 'ok')
      setTimeout(() => router.push(PAGES[page]), 280)
    }
  },
  exam: {
    desc: '統測倒數',
    run() {
      const d = settings.value.examDate
      if (!d) return print('統測日期還沒設定', 'err')
      const n = daysUntil(d)
      if (n < 0) return print('統測已經結束了，辛苦了')
      print(`距離 ${d.getFullYear()} 統測還有 ${n} 天（${formatFullDate(d)}）`, 'ok')
      const bar = Math.max(0, Math.min(30, Math.round(30 - n / 12)))
      print(`[${'█'.repeat(bar)}${'░'.repeat(30 - bar)}]`, 'dim')
    }
  },
  events: {
    desc: '接下來的事項，例如 events 10',
    run([n]) {
      const list = upcoming.value.slice(0, Math.min(20, Number(n) || 5))
      if (!list.length) return print('最近沒有排定的事項', 'dim')
      for (const e of list) {
        const c = eventCountdown(e)
        print(`${c.text.padStart(7)}  ${EVENT_TYPES[e.type].label}  ${e.title}  ${formatRange(e.start, e.end)}`, 'out', {
          tone: EVENT_TYPES[e.type].tone
        })
      }
    }
  },
  news: {
    desc: '最新公告',
    run() {
      const list = sortAnnouncements(announcements.value).slice(0, 5)
      if (!list.length) return print('目前沒有公告', 'dim')
      for (const a of list) print(`${a.pinned ? '📌' : '  '} ${formatDate(a.createdAt)}  ${a.title}`, 'out', { to: `/news/${a.id}` })
      print('（點標題可以打開）', 'dim')
    }
  },
  council: {
    desc: '這一屆的科幹',
    run() {
      if (!officers.value.length) return print('科幹資料還沒建立', 'dim')
      print(`第 ${term.value} 屆科學會`, 'dim')
      for (const o of officers.value) print(`  ${o.position.padEnd(5, '　')}${o.name}`, 'out', { to: `/council/${o.id}` })
    }
  },
  teachers: {
    desc: '資訊科的老師',
    run() {
      if (!teachers.value.length) return print('老師資料還沒建立', 'dim')
      print(`資訊科教師團隊（${teachers.value.length} 位）`, 'dim')
      for (const t of teachers.value) print(`  ${t.name}　${t.title}`, 'out', { to: '/more#teachers' })
    }
  },
  bell: {
    desc: '現在第幾節',
    run() {
      const b = bellStatus(new Date(), { bell: content.value.bell.items })
      const map = {
        weekend: '今天週末，不用上課',
        holiday: '今天放假',
        before: () => `還沒上課，${b.left} 分鐘後${b.next.label}`,
        slot: () => `現在是${b.slot.label}（${b.slot.start}–${b.slot.end}），還有 ${b.left} 分鐘`,
        gap: () => `下課中，${b.left} 分鐘後${b.next.label}`,
        after: '放學了'
      }
      const v = map[b.state]
      print(typeof v === 'function' ? v() : v, 'ok')
    }
  },
  schedule: {
    desc: '作息時間表',
    run() {
      for (const s of content.value.bell.items) print(`  ${s.label.padEnd(5, '　')}${s.start}–${s.end}`, s.kind === 'class' ? 'out' : 'dim')
    }
  },
  date: {
    desc: '今天日期',
    run() {
      print(new Date().toLocaleString('zh-TW', { dateStyle: 'full', timeStyle: 'short' }))
    }
  },
  whoami: {
    desc: '你是誰',
    run() {
      print('guest @ tcivs-cse　一位打開科網的同學（大概）')
    }
  },
  neofetch: {
    desc: '關於這個網站',
    run() {
      const art = ['   ▄▄▄    ', '  ███▀    ', ' ▀████▄   ', '   ▀███   ', '    ██▀   ', '    ▀     ', '    ●     ']
      const info = [
        'guest@tcivs-cse',
        '───────────────',
        'OS: 台中高工資訊科',
        `Term: 第 ${term.value || '—'} 屆科學會`,
        'Stack: Vite + Vue 3 + Firebase',
        `Uptime: 統測倒數 ${settings.value.examDate ? daysUntil(settings.value.examDate) : '—'} 天`,
        'Shell: tcivs-sh 1.0'
      ]
      art.forEach((a, i) => print(`${a}  ${info[i] ?? ''}`, i === 0 ? 'ok' : 'out'))
    }
  },
  echo: {
    desc: '把字印出來',
    run(args) {
      print(args.join(' '))
    }
  },
  clear: {
    desc: '清除畫面',
    run() {
      lines.value = []
    }
  },
  sudo: {
    hidden: true,
    run() {
      print('sudo: 權限不足。這件事要問科學會 🙂', 'err')
    }
  },
  rm: {
    hidden: true,
    run() {
      print('rm: 這裡什麼都刪不掉，放心', 'err')
    }
  },
  exit: {
    hidden: true,
    run() {
      print('離不開的，統測還沒考完', 'dim')
    }
  }
}
// 中文別名
const ALIAS = { 統測: 'exam', 倒數: 'exam', 行事曆: 'events', 公告: 'news', 科幹: 'council', 科學會: 'council', 老師: 'teachers', 第幾節: 'bell', 作息: 'schedule', 幫助: 'help', cls: 'clear' }

async function run() {
  const raw = input.value.trim()
  input.value = ''
  print(raw, 'in')
  if (raw) {
    history.unshift(raw)
    hIndex = -1
    const [name, ...args] = raw.split(/\s+/)
    const key = ALIAS[name] ?? name.toLowerCase()
    const cmd = COMMANDS[key]
    if (cmd) cmd.run(args)
    else print(`${name}: 找不到這個指令（打 help 看看）`, 'err')
  }
  await nextTick()
  screen.value?.scrollTo({ top: screen.value.scrollHeight })
}

function onKey(e) {
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (hIndex < history.length - 1) input.value = history[++hIndex]
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    hIndex = Math.max(-1, hIndex - 1)
    input.value = hIndex >= 0 ? history[hIndex] : ''
  } else if (e.key === 'Tab') {
    e.preventDefault()
    const [name, arg] = input.value.split(/\s+/)
    if (arg !== undefined && name === 'cd') {
      const hit = Object.keys(PAGES).filter((p) => p.startsWith(arg))
      if (hit.length === 1) input.value = `cd ${hit[0]}`
      return
    }
    const hits = Object.keys(COMMANDS).filter((c) => !COMMANDS[c].hidden && c.startsWith(name))
    if (hits.length === 1) input.value = hits[0] + ' '
    else if (hits.length > 1) print(hits.join('   '), 'dim')
  } else if (e.key === 'l' && e.ctrlKey) {
    e.preventDefault()
    lines.value = []
  }
}

// 點一下指令提示就直接執行
function quick(cmd) {
  input.value = cmd
  run()
  field.value?.focus({ preventScroll: true })
}

onMounted(() => {
  print('tcivs-sh 1.0 — 台中高工資訊科', 'ok')
  print('打 help 看看可以做什麼，或直接點下面的指令。', 'dim')
})
</script>

<template>
  <div class="term" @click="field?.focus({ preventScroll: true })">
    <div class="bar" aria-hidden="true">
      <span class="lights"><i></i><i></i><i></i></span>
      <span class="bar-title">guest@tcivs-cse: ~</span>
    </div>
    <div ref="screen" class="screen" role="log" aria-live="polite" aria-label="終端機輸出">
      <p v-for="l in lines" :key="l.id" class="line" :class="[`is-${l.kind}`, l.tone && `tone-${l.tone}`]">
        <template v-if="l.kind === 'in'"><span class="ps">guest@tcivs-cse:~$</span> {{ l.text }}</template>
        <RouterLink v-else-if="l.to" :to="l.to" class="line-link">{{ l.text }}</RouterLink>
        <template v-else>{{ l.text }}</template>
      </p>
      <form class="prompt" @submit.prevent="run">
        <label for="term-input" class="ps">guest@tcivs-cse:~$</label>
        <input
          id="term-input"
          ref="field"
          v-model="input"
          class="field"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          enterkeyhint="send"
          aria-label="輸入指令"
          @keydown="onKey"
        />
      </form>
    </div>
    <div class="quick">
      <button v-for="c in ['help', 'exam', 'events', 'bell', 'council', 'neofetch']" :key="c" type="button" @click.stop="quick(c)">
        {{ c }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 永遠是黑底白字（不跟深淺色模式），提示字元用輔色紫；顏色都在 base.css 的 --term-* */
.term {
  --t-bg: var(--term-bg);
  --t-fg: var(--term-fg);
  --t-dim: var(--term-dim);
  background: var(--t-bg);
  color: var(--t-fg);
  font-family: var(--font-mono);
  font-size: 0.875rem;
  line-height: 1.65;
  border: 1px solid var(--term-line);
  cursor: text;
}
.bar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--term-line);
}
.lights {
  display: flex;
  gap: 6px;
}
.lights i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid var(--term-line-2);
}
.bar-title {
  font-size: 0.75rem;
  color: var(--t-dim);
}
.screen {
  height: 360px;
  overflow-y: auto;
  padding: 14px 16px 16px;
  scrollbar-width: thin;
  scrollbar-color: var(--term-line-2) transparent;
}
.line {
  white-space: pre-wrap;
  word-break: break-word;
  animation: line-in var(--dur-2) var(--ease-out) backwards;
}
@keyframes line-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
.is-dim {
  color: var(--t-dim);
}
.is-err {
  color: var(--term-err);
}
.is-ok {
  color: var(--term-fg);
  font-weight: 700;
}
.line.tone-exam,
.line.tone-activity,
.line.tone-holiday {
  color: color-mix(in srgb, var(--tone) 55%, var(--term-fg));
}
.ps {
  color: var(--brand-light);
  font-weight: 700;
}
.line-link {
  text-decoration: underline;
  text-decoration-color: var(--term-line-2);
  text-underline-offset: 3px;
}
.line-link:hover {
  text-decoration-color: currentColor;
}
.prompt {
  display: flex;
  gap: 8px;
}
.field {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--t-fg);
  font: inherit;
  caret-color: var(--brand-light);
  outline: none;
}
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 10px 14px;
  border-top: 1px solid var(--term-line);
}
.quick button {
  padding: 3px 10px;
  border: 1px solid var(--term-line-2);
  border-radius: 4px;
  background: transparent;
  color: var(--t-dim);
  font: inherit;
  font-size: 0.75rem;
  transition: color var(--dur-1), border-color var(--dur-1);
}
.quick button:hover {
  color: var(--t-fg);
  border-color: var(--t-fg);
}
@media (max-width: 599.98px) {
  .screen {
    height: 300px;
    font-size: 0.8125rem;
  }
}
</style>
