// 一次性：把科學會的科費 Google 試算表整份匯入 Firestore 的 fees（跟後台「科費收支 → 從試算表貼上」同一套解析）。
// 用法（GitHub Actions：.github/workflows/import-fees.yml，用 repository_dispatch 觸發，試算表網址放在 client_payload，不寫進 repo）：
//   SHEET_URL=https://docs.google.com/spreadsheets/d/…  TERM_YEAR=115  REPLACE=1  node scripts/import-fees.mjs
// 本機測試（寫 Firestore Emulator，不碰正式資料）：加上 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080，可以用 SHEET_FILE=帳本.tsv 代替網址。
//
// 這個 repo 是公開的，Actions 的紀錄任何人都看得到，所以這裡只印筆數和「結算對不對得上」，不印任何金額。
import { readFileSync } from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { parseLedger } from '../src/utils/ledger.js'

const mask = (s) => String(s).replace(/\d[\d,]*/g, '#')

function exportUrl(raw) {
  const u = new URL(raw)
  if (u.hostname !== 'docs.google.com') throw new Error('SHEET_URL 要是 docs.google.com 的試算表網址')
  const id = u.pathname.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)?.[1]
  if (!id) throw new Error('SHEET_URL 看不出試算表 id')
  const gid = (u.hash.match(/gid=(\d+)/) || u.search.match(/gid=(\d+)/))?.[1]
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=tsv${gid ? `&gid=${gid}` : ''}`
}

async function readSheet() {
  if (process.env.SHEET_FILE) return readFileSync(process.env.SHEET_FILE, 'utf8')
  const raw = process.env.SHEET_URL
  if (!raw) throw new Error('沒有 SHEET_URL')
  const res = await fetch(exportUrl(raw), { redirect: 'follow' })
  const text = await res.text()
  if (!res.ok || /^\s*<(!doctype|html)/i.test(text)) throw new Error(`讀不到試算表（HTTP ${res.status}）：要開成「知道連結的人都能檢視」`)
  return text
}

function defaultTerm(d = new Date()) {
  const y = d.getFullYear() - 1911
  return String(d.getMonth() + 1 >= 8 ? y : y - 1)
}

async function main() {
  const term = String(process.env.TERM_YEAR || defaultTerm())
  if (!/^\d{3}$/.test(term)) throw new Error('學年度要是三位數，例如 115')

  const ledger = parseLedger(await readSheet())
  if (ledger.problems.length) {
    ledger.problems.forEach((p) => console.error('::error::' + mask(p)))
    throw new Error(`試算表有 ${ledger.problems.length} 個問題，沒有匯入`)
  }
  const all = [{ title: '上期結餘', kind: 'opening', amount: ledger.opening }, ...ledger.rows]
  const expected = all.reduce((n, r) => n + (r.kind === 'expense' ? -r.amount : r.amount), 0)
  if (ledger.closing != null && ledger.closing !== expected) throw new Error('最後的結算跟加總對不上，沒有匯入')
  console.log(`讀到 ${ledger.rows.length} 筆收支（加上期結餘共 ${all.length} 筆），結算${ledger.closing != null ? '對得上' : '欄沒有填'}`)

  if (process.env.FIRESTORE_EMULATOR_HOST) initializeApp({ projectId: 'demo-tcivs-cse' })
  else {
    const sa = process.env.SA_JSON
    if (!sa) throw new Error('沒有服務帳號金鑰（SA_JSON）')
    initializeApp({ credential: cert(JSON.parse(sa)) })
  }
  const db = getFirestore()
  const col = db.collection('fees')

  const old = await col.where('term', '==', term).get()
  if (old.size && process.env.REPLACE !== '1') throw new Error(`${term} 學年已經有 ${old.size} 筆，要取代請設 REPLACE=1`)

  const batch = db.batch()
  old.docs.forEach((d) => batch.delete(d.ref))
  all.forEach((r, seq) =>
    batch.set(col.doc(), {
      term,
      seq,
      title: r.title.slice(0, 100),
      kind: r.kind,
      amount: Math.round(r.amount),
      note: '',
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: 'import-script'
    })
  )
  await batch.commit()

  // 讀回來再算一次
  const back = (await col.where('term', '==', term).get()).docs.map((d) => d.data())
  const sum = back.reduce((n, f) => n + (f.kind === 'expense' ? -f.amount : f.amount), 0)
  const ok = back.length === all.length && sum === expected
  console.log(`寫入 ${term} 學年 ${back.length} 筆（取代舊的 ${old.size} 筆）；讀回來的結算${ok ? '跟試算表一樣' : '對不上！'}`)
  if (!ok) process.exit(1)
}

main().catch((err) => {
  console.error('::error::' + mask(err.message))
  process.exit(1)
})
