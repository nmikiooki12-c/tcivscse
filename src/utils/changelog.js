// 版本日誌：直接讀 CHANGELOG.md（只有一份來源），整理成一版一版給 /changelog 頁用。
// 標題格式：「## 2026-12-15（五十三）標題」→ v0.53；以後也可以直接寫版本號「## 2026-12-21（v1.0.0）正式上線」。
// 「## 2026-12-13 之前」是最早的一段，當成 v0.0.0。版本號都整理成「主.次.修正」三段（v0.53 → v0.53.0）。
// 有前後對比圖的版本加一行「- [對比 v1.2.0] home 首頁、calendar 行事曆」：前面是要比的舊版本，後面是圖檔代號和名稱，
// 圖放在 public/images/changelog/<版本>/<代號>-{before,after}{,-phone}.webp（src/components/BeforeAfter.vue 顯示）。
// 每一條前面可以加類別：「- [新增] …」「- [改進] …」「- [修正] …」「- [移除] …」，頁面上會變成小標籤。
import raw from '../../CHANGELOG.md?raw'
import { BETA, launchSim, isOpen } from '@/constants/beta'

const DIGITS = { 零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }

/** 中文數字（一到九百九十九）轉成數字，看不懂就回 null */
export function zhNumber(s) {
  if (/^\d+$/.test(s)) return Number(s)
  let total = 0
  let cur = 0
  for (const ch of s) {
    if (ch in DIGITS) cur = DIGITS[ch]
    else if (ch === '十') {
      total += (cur || 1) * 10
      cur = 0
    } else if (ch === '百') {
      total += (cur || 1) * 100
      cur = 0
    } else return null
  }
  return total + cur
}

/** 一行裡的 **粗體** 和 `程式碼` 拆成片段（不用 v-html） */
export function inline(text) {
  const out = []
  const re = /\*\*(.+?)\*\*|`([^`]+)`/g
  let last = 0
  let m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: 'text', v: text.slice(last, m.index) })
    out.push(m[1] != null ? { t: 'b', v: m[1] } : { t: 'code', v: m[2] })
    last = re.lastIndex
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) })
  return out
}

/** 「0.59」「v1」→「v0.59.0」「v1.0.0」 */
export function semver(mark) {
  const parts = mark.replace(/^v/, '').split('.').map((x) => x.replace(/\D/g, '') || '0')
  while (parts.length < 3) parts.push('0')
  return `v${parts.slice(0, 3).join('.')}`
}

const HEAD = /^##\s+(\d{4}-\d{2}-\d{2})\s*(?:（([^）]+)）)?\s*(.*)$/

export function parseChangelog(text = raw) {
  const releases = []
  let cur = null
  for (const line of text.split('\n')) {
    const h = line.match(HEAD)
    if (h) {
      const [, date, mark, rest] = h
      let version = ''
      let n = -1
      let title = rest.trim()
      if (mark && /^v?\d/.test(mark)) {
        version = semver(mark)
        const m = version.match(/^v0\.(\d+)\./)
        n = m ? Number(m[1]) : 1
      } else if (mark) {
        n = zhNumber(mark) ?? -1
        if (n >= 0) version = `v0.${n}.0`
      } else if (title.startsWith('之前')) {
        version = 'v0.0.0'
        n = 0
        title = '最早的版本'
      }
      // 標題開頭寫「[後台]」的版本只給後台的改動：版本號照升，但版本日誌和更新小卡不列出來
      // 「[節慶]」同樣不列出來：聖誕這種只放幾天的裝飾，不算長久的更新
      const hidden = title.startsWith('[後台]') || title.startsWith('[節慶]')
      if (hidden) title = title.slice(4).trim()
      cur = { date, version, n, title, hidden, items: [] }
      releases.push(cur)
      continue
    }
    if (!cur) continue
    const t = line.trim()
    if (!t || t.includes('git log')) {
      // 「詳見 git log」那種寫給開發者的句子，頁面上換成一般說法
      if (t.includes('git log')) cur.items.push(inline(t.replace(/[，,]?\s*詳見\s*`?git log`?/, '')))
      continue
    }
    const body = t.replace(/^-\s+/, '')
    const c = body.match(/^\[對比\s+(v[\d.]+)\]\s*(.+)$/)
    if (c) {
      const pages = c[2].split('、').map((x) => x.trim().match(/^(\S+)\s+(.+)$/)).filter(Boolean)
      cur.compare = { from: semver(c[1]), pages: pages.map(([, id, name]) => ({ id, name })) }
      continue
    }
    const k = body.match(/^\[(新增|改進|修正|移除)\]\s*/)
    cur.items.push(Object.assign(inline(k ? body.slice(k[0].length) : body), { kind: k?.[1] ?? '' }))
  }
  return releases.filter((r) => r.version)
}

// 還沒到的版本先不顯示：日期在今天（台灣時間）之後的，和正式上線那天（OPEN_AT）早上 8:00 之前的 v1.0.0
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date())
const openDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(BETA.OPEN_AT)
// 預覽站模擬上線（?launch）開放之後，當成已經到了正式上線那天
const simOpen = !!launchSim() && isOpen()
const notYet = (r) => (simOpen ? r.date > '2026-12-21' : r.date > today) || (!isOpen() && r.date >= openDay)
export const releases = parseChangelog().filter((r) => !notYet(r))
/** 給大家看的版本（不含標題寫「[後台]」的） */
export const publicReleases = releases.filter((r) => !r.hidden)
/** 目前的版本號（最上面那一段，含後台的版本） */
export const currentVersion = releases[0]?.version ?? ''
