// 學期回顧每一頁說什麼。資料在 data.js 算好，這裡只決定有哪幾頁、怎麼寫。
// 彩蛋的名字和怎麼找到不能寫在會被分享的地方：分享圖只寫顆數和分數，不寫是哪個遊戲。
import { examLine, md } from './data'

const num = (n) => n.toLocaleString('en-US')
// 分數換成大概打得多好，挑玩得最好的那一個放大（四個遊戲的分數差很多，不能直接比）
const GOOD = { snake: 52, merge: 1204, tower: 41, roll: 318 }

/**
 * info：{ term, days, exams, big, subject, eggs, eggTotal, scores: [{ id, name, score, unit }] }
 * 回傳 { ids, pages: { id: { title, text } }, game, rows（分享圖的幾行）, labels（路上的字） }
 */
export function pagesOf({ term, days, exams, big, subject, eggs, eggTotal, scores }) {
  const n = days.length
  const played = scores.filter((s) => s.score > 0).sort((a, b) => b.score / GOOD[b.id] - a.score / GOOD[a.id])
  const best = played[0]
  const pages = {
    cover: { title: '學期回顧', text: term.label },
    days: { title: `學校上課 ${n} 天`, text: `${md(term.start)} 開學，${md(term.end)} 休業式。一顆珠子就是一天。` }
  }
  if (exams.at.length) pages.path = { title: `${exams.at.length} 天在考試`, text: examLine(exams, n) }
  if (subject)
    pages.subject = {
      title: subject.name,
      text: subject.byClass
        ? `課表上最多節的班，一週 ${subject.weekly} 節。亮著的 ${subject.at.length} 天都有這班的課。`
        : `課表上最多的一科，一週 ${subject.weekly} 節。亮著的 ${subject.at.length} 天都有這一科。`
    }
  if (eggs.length) {
    const left = eggTotal - eggs.length
    pages.eggs = { title: left > 0 ? `找到 ${eggs.length} 顆彩蛋` : '彩蛋全部找到了', text: `第一顆是 ${md(eggs[0].at)} 找到的${left > 0 ? `，還有 ${left} 顆沒找到` : ''}。` }
  }
  if (best) {
    const say = (s) => `${s.name} ${num(s.score)} ${s.unit ?? '分'}`
    const rest = played.slice(1).map(say)
    pages.games = { title: say(best), text: `記在這台裝置和排行榜上的最高分。${rest.length ? `另外還有${rest.join('、')}。` : ''}` }
  }
  pages.card = { title: '存一張限動', text: '圖上不會寫彩蛋和遊戲的名字。' }
  const rows = []
  if (exams.at.length) rows.push(['考試', `${exams.at.length} 天`])
  if (subject) rows.push([subject.byClass ? '課表上最多節的班' : '課表上最多的一科', subject.name])
  if (eggs.length) rows.push(['找到的彩蛋', `${eggs.length} 顆`])
  if (best) rows.push(['小遊戲最高分', num(best.score)])
  // 路上的字：段考和大日子，優先順序在前面的先放，擠不下的不放（放哪裡由頁面量）
  const labels = [
    ...exams.list.filter((x) => x.kind === 'term').map((x) => ({ at: x.first, to: x.last, text: x.text, tone: 'red' })),
    ...big.map((x) => ({ at: x.first, to: x.last, text: x.text, tone: 'green' })),
    ...exams.list.filter((x) => x.kind !== 'term').map((x) => ({ at: x.first, to: x.last, text: x.text, tone: 'red' }))
  ].map((l) => ({ ...l, date: md(days[l.at]) }))
  return { ids: Object.keys(pages), pages, game: best?.id ?? 'merge', rows, labels }
}

/**
 * 路上的字放哪裡：寫在自己那顆珠子下面，左右不超出 box，也不跟已經放好的疊在一起。
 * beads 是 path() 排好的位置；回傳放得下的 [{ ...label, x, y }]（x 是中心）
 */
export function placeLabels(labels, beads, box, size = 13) {
  const put = []
  for (const l of labels) {
    const w = Math.max(l.text.length * size, l.date.length * size * 0.62) + 10
    const h = size * 2.5
    // 跨好幾天的：寫在直線那一段的中間；整段都在彎道上，就寫在彎道裡面
    const run = beads.slice(l.at, l.to + 1)
    const flat = run.filter((p) => !p.mid)
    const row = flat.filter((p) => Math.abs(p.y - flat[0].y) < 1)
    const on = row.length ? row : run
    const cx = on.reduce((s, p) => s + p.x, 0) / on.length
    const r = on[0].r
    const y = row.length ? on[0].y + r + 5 : on[0].mid - h * 0.48
    const edge = r * 2.8 // 左右兩邊有彎道，字往裡面放
    const x = Math.max(box.x + w / 2 + edge, Math.min(box.x + box.w - w / 2 - edge, cx))
    const hit = (p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < h
    if (!put.some(hit)) put.push({ ...l, x, y, w })
  }
  return put
}
