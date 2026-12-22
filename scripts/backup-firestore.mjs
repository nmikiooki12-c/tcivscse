// 每週自動備份：把整個 Firestore 讀出來，用密碼加密後存成 backup/tcivs-cse-backup-日期.json。
// GitHub Actions（.github/workflows/backup.yml）每週日凌晨跑一次，把檔案存成 Actions 的 Artifact（保留 90 天）。
// 備份檔和後台「備份」分頁做的是同一種格式（src/utils/backupFormat.js），還原就在後台「備份」分頁。
//
// 需要兩個環境變數（在 GitHub 的 repo → Settings → Secrets and variables → Actions 設定，見 HANDOVER.md「備份」）：
//   FIRESTORE_BACKUP_SA  只能讀 Firestore 的服務帳號金鑰（JSON 全文）。只給「Cloud Datastore 檢視者」權限，不能寫入
//   BACKUP_PASSWORD      加密備份檔的密碼（至少 8 個字，越長越好）
//
// 本機測試（讀 Firestore Emulator，不碰正式資料）：
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 BACKUP_PASSWORD=至少八個字 node scripts/backup-firestore.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { BACKUP_APP, sealBackup, toPlain } from '../src/utils/backupFormat.js'

const OUT_DIR = fileURLToPath(new URL('../backup/', import.meta.url))
const SKIP = new Set(['videoChunks']) // 舊影片（2026-12 起不放影片），不備份

async function main() {
  const password = process.env.BACKUP_PASSWORD ?? ''
  // repo 是公開的，備份檔任何人都下載得到，安全全靠這個密碼：至少 24 字（建議 openssl rand -base64 32）
  if (password.length < 24) throw new Error('BACKUP_PASSWORD 沒設定或太短（至少 24 個字，建議 openssl rand -base64 32）')

  const emulator = !!process.env.FIRESTORE_EMULATOR_HOST
  if (emulator) {
    initializeApp({ projectId: 'demo-tcivs-cse' })
  } else {
    const raw = process.env.FIRESTORE_BACKUP_SA
    if (!raw) throw new Error('沒有設定 FIRESTORE_BACKUP_SA（服務帳號金鑰）')
    initializeApp({ credential: cert(JSON.parse(raw)) })
  }
  const db = getFirestore()

  const docs = {}
  async function walk(collections) {
    for (const col of collections) {
      if (SKIP.has(col.id)) continue
      const snap = await col.get()
      for (const d of snap.docs) {
        docs[d.ref.path] = toPlain(d.data())
        await walk(await d.ref.listCollections())
      }
    }
  }
  await walk(await db.listCollections())

  const createdAt = new Date().toISOString()
  const backup = { app: BACKUP_APP, v: 1, createdAt, source: emulator ? 'emulator' : 'github', docs }
  const text = await sealBackup(backup, password)
  mkdirSync(OUT_DIR, { recursive: true })
  const day = createdAt.slice(0, 10).replaceAll('-', '')
  const file = `${OUT_DIR}tcivs-cse-backup-${day}.json`
  writeFileSync(file, text)
  const mb = (Buffer.byteLength(JSON.stringify(docs)) / 1024 / 1024).toFixed(1)
  console.log(`備份完成：${Object.keys(docs).length} 份資料，資料庫大約 ${mb} MB（免費上限 1024 MB）→ ${file}`)
}

main().catch((err) => {
  console.error(`備份失敗：${err.message}`)
  process.exit(1)
})
