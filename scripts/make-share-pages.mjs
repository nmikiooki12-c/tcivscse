// 分享預覽：把公告連結貼到 LINE、IG、FB 時，對方看到的是那篇公告的標題、摘要和圖片，而不是整個網站的通用預覽。
//
//   npm run build && npm run share-pages
//
// 網站是單頁應用程式（內容靠 JavaScript 畫出來），但 LINE 這類「抓預覽」的程式不會跑 JavaScript，
// 只看 HTML 裡的 <meta property="og:...">。所以建置完之後，替每一篇「公開」公告複製一份 dist/index.html，
// 換掉標題和預覽資訊，存成 dist/news/{id}.html（firebase.json 開了 cleanUrls，/news/{id} 會直接拿到這一頁）。
// 一般人打開還是同一個網站，跟原本完全一樣。
//
// - 公告從 Firestore 讀（不登入，跟訪客一樣只讀得到 audience 是 public 的），加上 src/constants/site-news.js 的公告
// - 公告有圖片的話，第一張存成 dist/share/{id}.jpg 當預覽圖；沒有就用 public/og.png
// - GitHub Actions 每次部署（包括每天凌晨）都會重做，所以新公告最晚隔天就有預覽；在那之前顯示網站的通用預覽
// - 校內公告不做（標題不能讓校外看到）
// - 科學會活動紀錄也一樣：每場活動做 dist/council/activities/{id}.html，封面照存成 dist/share/act-{id}.jpg
//   （後台的活動紀錄，加上行事曆裡科學會自己的活動；都是公開資料）
// - 行事曆、公告、科學會這些公開頁面也各做一份 dist/{path}.html，換成那頁的標題和描述（src/constants/seo.js），
//   搜尋結果才不會每頁都一樣
// - 每一頁再放一份 <noscript> 文字版（標題、內文、各頁連結）：Bing、AI 搜尋這類不一定跑 JavaScript 的爬蟲才看得到內容、
//   才找得到其他頁。一般人看不到；只放公開、頁面上本來就有的文字
// - 最後做 dist/sitemap.xml（公開頁面＋公開公告＋活動紀錄），給 Google Search Console 用；讀不到 Firestore 也會做出公開頁面的部分
// - 出錯只會少了預覽，不會讓部署失敗
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { firebaseConfig } from '../src/firebase-config.js'
import { SITE_NEWS } from '../src/constants/site-news.js'
import { DEFAULT_DESC, HOME_TITLE, PAGES, SITE, SITE_NAME, fullTitle } from '../src/constants/seo.js'
import { curriculum, departmentHistory } from '../src/constants/about.js'

const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
// 設了 FIRESTORE_EMULATOR_HOST 就改讀本機的 Firestore Emulator（測試用）
const EMU = process.env.FIRESTORE_EMULATOR_HOST
const API = EMU
  ? `http://${EMU}/v1/projects/demo-tcivs-cse/databases/(default)/documents`
  : `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`
const KEY = `key=${firebaseConfig.apiKey}`
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

function summary(body = '', length = 90) {
  const flat = body.replace(/\[圖\d+\]/g, ' ').replace(/\s+/g, ' ').trim()
  return flat.length > length ? flat.slice(0, length) + '…' : flat
}

async function fetchJson(url, init) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url.split('?')[0]}`)
  return res.json()
}

// Firestore REST 回傳的欄位格式 → 一般的值（只需要字串和字串清單）
const str = (f) => f?.stringValue ?? ''
const strList = (f) => (f?.arrayValue?.values ?? []).map((v) => v.stringValue).filter(Boolean)

async function publicAnnouncements() {
  const rows = await fetchJson(`${API}:runQuery?${KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'announcements' }],
        where: { fieldFilter: { field: { fieldPath: 'audience' }, op: 'EQUAL', value: { stringValue: 'public' } } },
        limit: 500
      }
    })
  })
  return rows
    .filter((r) => r.document)
    .map((r) => {
      const f = r.document.fields ?? {}
      return {
        id: r.document.name.split('/').pop(),
        title: str(f.title),
        body: str(f.body),
        images: strList(f.images)
      }
    })
}

const tsDate = (f) => (f?.timestampValue ? new Date(f.timestampValue) : null)
const dateText = (d) =>
  d ? new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', year: 'numeric', month: 'long', day: 'numeric' }).format(d) : ''

async function runQuery(structuredQuery) {
  const rows = await fetchJson(`${API}:runQuery?${KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery })
  })
  return rows.filter((r) => r.document).map((r) => ({ id: r.document.name.split('/').pop(), f: r.document.fields ?? {} }))
}

// 科學會活動紀錄：後台的 activities（2026-12-16 起行事曆上的活動不再列進活動紀錄）
async function activityRecords() {
  return (await runQuery({ from: [{ collectionId: 'activities' }], limit: 500 })).map(({ id, f }) => {
    const photos = strList(f.photos)
    const cover = photos.includes(str(f.coverId)) ? str(f.coverId) : photos[0] ?? ''
    return { id, title: str(f.title), note: str(f.note), date: tsDate(f.date), cover }
  })
}

async function firstImage(id, imageId, parent = 'announcements', sub = 'images') {
  if (!SAFE_ID.test(imageId)) return null
  const d = await fetchJson(`${API}/${parent}/${id}/${sub}/${imageId}?${KEY}`)
  const data = str(d.fields?.data)
  const m = data.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)
  return m ? Buffer.from(m[1], 'base64') : null
}

// <noscript> 文字版。paragraphs 是一段一段的字，links 是 [路徑, 文字]；最後一定附上各公開頁面的連結
const SITE_LINKS = PAGES.filter((p) => p.index).map((p) => [p.path, p.search ?? p.title ?? SITE_NAME])
const TEXT_MARK = '<!-- text -->'
function withText(html, { title, paragraphs = [], links = [] }) {
  const list = (items) => `<ul>${items.map(([path, text]) => `<li><a href="${escape(path)}">${escape(text)}</a></li>`).join('')}</ul>`
  const text = [
    '<style>#splash{display:none}</style>', // 沒有 JavaScript 就沒有人收掉載入畫面，會一直蓋著
    `<h1>${escape(title)}</h1>`,
    ...paragraphs.map((p) => p.trim()).filter(Boolean).map((p) => `<p>${escape(p)}</p>`),
    links.length ? list(links) : '',
    `<nav>${list(SITE_LINKS)}</nav>`
  ].join('')
  return html.replace(TEXT_MARK, () => `<noscript>${text}</noscript>`)
}
const bodyLines = (body = '') => body.replace(/\[圖\d+\]/g, '\n').split('\n')

function sharePage(template, { id, title, body, image, path = `/news/${id}`, fallback = '台中高工資訊科的公告' }) {
  const url = `${SITE}${path}`
  const desc = summary(body) || fallback
  const tags = [
    `<meta property="og:type" content="article" />`,
    `<meta property="og:site_name" content="台中高工資訊科" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(desc)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<link rel="canonical" href="${url}" />`
  ].join('\n    ')
  return withText(template, { title, paragraphs: bodyLines(body) })
    .replace(/<!-- share:start -->[\s\S]*?<!-- share:end -->/, () => `<!-- share:start -->\n    ${tags}\n    <!-- share:end -->`)
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(fullTitle(title))}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, () => `<meta name="description" content="${escape(desc)}" />`)
}

async function main() {
  const template = readFileSync(`${DIST}index.html`, 'utf8')
  if (!template.includes('<!-- share:start -->')) throw new Error('dist/index.html 裡找不到 share:start 記號（index.html 被改過？）')
  if (!template.includes(TEXT_MARK)) console.warn('dist/index.html 裡找不到 text 記號，這次不放文字版')

  let list = SITE_NEWS.filter((a) => a.audience === 'public').map((a) => ({ id: a.id, title: a.title, body: a.body, images: [] }))
  try {
    list = list.concat(await publicAnnouncements())
  } catch (err) {
    console.warn(`讀不到 Firestore 的公告，只做程式裡的公告：${err.message}`)
  }

  mkdirSync(`${DIST}news`, { recursive: true })
  let made = 0
  let withImage = 0
  for (const a of list) {
    if (!SAFE_ID.test(a.id) || !a.title) continue
    let image = `${SITE}/og.png`
    if (a.images.length) {
      try {
        const buf = await firstImage(a.id, a.images[0])
        if (buf) {
          mkdirSync(`${DIST}share`, { recursive: true })
          writeFileSync(`${DIST}share/${a.id}.jpg`, buf)
          image = `${SITE}/share/${a.id}.jpg`
          withImage++
        }
      } catch (err) {
        console.warn(`「${a.title}」的圖片讀不到，用通用預覽圖：${err.message}`)
      }
    }
    writeFileSync(`${DIST}news/${a.id}.html`, sharePage(template, { ...a, image }))
    made++
  }
  console.log(`分享預覽：做了 ${made} 篇公告（${withImage} 篇有自己的預覽圖）`)

  const sitemap = PAGES.filter((p) => p.index).map((p) => p.path)
  sitemap.push(...list.filter((a) => SAFE_ID.test(a.id) && a.title).map((a) => `/news/${a.id}`))

  let activities = []
  try {
    activities = await activityPages(template)
    sitemap.push(...activities.map(([path]) => path))
  } catch (err) {
    console.warn(`活動紀錄的分享預覽沒做成：${err.message}`)
  }

  staticPages(template, {
    '/news': { links: list.filter((a) => SAFE_ID.test(a.id) && a.title).map((a) => [`/news/${a.id}`, a.title]) },
    '/council': { links: activities },
    '/more': { paragraphs: aboutText() }
  })
  writeSitemap(sitemap)
}

// 「關於資訊科」的文字版：課程、科史（簡介、證照、老師在後台改得到，程式裡的可能是舊的，不放在這裡）
function aboutText() {
  return [...curriculum.map((y) => `${y.year}課程：${y.courses.join('、')}`), departmentHistory.summary]
}

// 公開頁面：標題、描述、canonical、文字版先寫進 HTML。extra 是某些頁面文字版另外要放的內容
function staticPages(template, extra = {}) {
  writeFileSync(`${DIST}index.html`, withText(template, { title: HOME_TITLE, paragraphs: [DEFAULT_DESC] }))
  let made = 0
  for (const p of PAGES) {
    if (!p.index || p.path === '/' || !p.title) continue
    const url = `${SITE}${p.path}`
    const title = fullTitle(p.search ?? p.title)
    const tags = [
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="${SITE_NAME}" />`,
      `<meta property="og:title" content="${escape(title)}" />`,
      `<meta property="og:description" content="${escape(p.desc)}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${SITE}/og.png" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta property="og:locale" content="zh_TW" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<link rel="canonical" href="${url}" />`
    ].join('\n    ')
    const html = withText(template, { title, paragraphs: [p.desc, ...(extra[p.path]?.paragraphs ?? [])], links: extra[p.path]?.links })
      .replace(/<!-- share:start -->[\s\S]*?<!-- share:end -->/, () => `<!-- share:start -->\n    ${tags}\n    <!-- share:end -->`)
      .replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`)
      .replace(/<meta name="description" content="[^"]*" \/>/, () => `<meta name="description" content="${escape(p.desc)}" />`)
    mkdirSync(dirname(`${DIST}${p.path.slice(1)}.html`), { recursive: true })
    writeFileSync(`${DIST}${p.path.slice(1)}.html`, html)
    made++
  }
  console.log(`搜尋引擎：做了 ${made} 個公開頁面`)
}

function writeSitemap(paths) {
  const urls = [...new Set(paths)].map((p) => `  <url><loc>${escape(SITE + p)}</loc></url>`)
  writeFileSync(
    `${DIST}sitemap.xml`,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
  )
  console.log(`sitemap.xml：${urls.length} 個網址`)
}

async function activityPages(template) {
  const list = await activityRecords()
  mkdirSync(`${DIST}council/activities`, { recursive: true })
  let made = 0
  let withImage = 0
  const paths = []
  for (const a of list) {
    if (!SAFE_ID.test(a.id) || !a.title) continue
    let image = `${SITE}/og.png`
    if (a.cover) {
      try {
        const buf = await firstImage(a.id, a.cover, 'activities', 'photos')
        if (buf) {
          mkdirSync(`${DIST}share`, { recursive: true })
          writeFileSync(`${DIST}share/act-${a.id}.jpg`, buf)
          image = `${SITE}/share/act-${a.id}.jpg`
          withImage++
        }
      } catch (err) {
        console.warn(`活動「${a.title}」的封面讀不到，用通用預覽圖：${err.message}`)
      }
    }
    const when = dateText(a.date)
    const body = [when, a.note].filter(Boolean).join('・')
    writeFileSync(
      `${DIST}council/activities/${a.id}.html`,
      sharePage(template, {
        id: a.id,
        title: a.title,
        body,
        image,
        path: `/council/activities/${a.id}`,
        fallback: '台中高工資訊科科學會的活動紀錄'
      })
    )
    paths.push([`/council/activities/${a.id}`, a.title])
    made++
  }
  console.log(`分享預覽：做了 ${made} 場活動（${withImage} 場有封面）`)
  return paths
}

main().catch((err) => {
  console.warn(`分享預覽沒做成（網站照常部署，只是分享時顯示通用預覽）：${err.message}`)
})
