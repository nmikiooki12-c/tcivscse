// 從資訊科官網（學校網站裡的資訊科頁面）的「消息公佈欄」抓最新消息，存成 src/data/dept-news.json。
// 網站的公告頁會把它列在「資訊科官網消息」，點了開官網原文。
//
//   npm run dept-news
//
// - 跟學校行事曆一樣：GitHub Actions 每次部署前跑一次，每天凌晨自動重新部署，所以最多晚一天
// - 抓失敗就保留上一次的檔案，不會讓部署失敗
// - 只存標題、日期、連結，內文留在官網（點連結過去看）
import { writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const BASE = 'https://w3.tcivs.tc.edu.tw/ischool'
const QUERY = `${BASE}/widget/site_news/news_query_json.php`
// 資訊科頁面上那個消息公佈欄的 id（官網改版的話要更新）
const WIDGET_UID = 'WID_20_2_afc1af1dcbfd4511204ea2694c796b494d477f47'
const OUT = fileURLToPath(new URL('../src/data/dept-news.json', import.meta.url))
const MAX = 40

async function main() {
  const body = new URLSearchParams({ field: 'time', order: 'DESC', pageNum: '0', maxRows: String(MAX), keyword: '', uid: WIDGET_UID, tf: '1', auth_type: 'user' })
  const res = await fetch(QUERY, {
    method: 'POST',
    body,
    headers: { 'User-Agent': 'tcivs-cse-site (build)' },
    signal: AbortSignal.timeout(20000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data) || data.length < 2) throw new Error('格式不對')
  const items = data
    .slice(1)
    .filter((n) => n.newsId && n.title)
    .map((n) => ({
      id: String(n.newsId),
      title: String(n.title).replace(/\s+/g, ' ').trim(),
      date: String(n.time).replace(/\//g, '-'),
      url: `${BASE}/public/news_view/show.php?nid=${encodeURIComponent(n.newsId)}`
    }))
  // 同一則發兩次（官網偶爾會重複）只留一筆
  const seen = new Set()
  const unique = items.filter((n) => (seen.has(n.title) ? false : seen.add(n.title)))
  const out = { source: `${BASE}/publish_page/20`, fetchedAt: new Date().toISOString(), items: unique }
  writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')
  console.log(`資訊科官網消息：${unique.length} 則`)
}

main().catch((err) => {
  console.warn(`抓不到資訊科官網消息（${err.message}），保留上一次的資料`)
  if (!existsSync(OUT)) {
    writeFileSync(OUT, JSON.stringify({ source: '', fetchedAt: null, items: [] }, null, 2) + '\n')
  }
})
