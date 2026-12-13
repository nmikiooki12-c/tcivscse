// 備份檔的格式：後台「備份」分頁（瀏覽器）和每週自動備份（scripts/backup-firestore.mjs，GitHub Actions）共用。
// 這個檔案不能 import Firebase，Node 和瀏覽器都要能跑。
//
// 備份內容（加密前）：
//   { app: 'tcivs-cse-backup', v: 1, createdAt, source, docs: { 'announcements/abc': {...}, 'announcements/abc/images/x': {...}, ... } }
//   時間欄位存成 { $ts: 'ISO 時間' }，還原時再轉回 Firestore 的時間。
//
// 備份檔一定加密（裡面有同學的學校 email）：先用 gzip 壓縮，再用密碼加密（PBKDF2 → AES-GCM）。
// 忘記密碼就打不開，密碼要記在安全的地方（見 HANDOVER.md「備份」）。

export const BACKUP_APP = 'tcivs-cse-backup'
const ITERATIONS = 310000

const b64encode = (bytes) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const b64decode = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

async function deriveKey(password, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

/** Firestore 的值 → 可以存成 JSON 的值（時間轉成 { $ts }；二進位資料不備份） */
export function toPlain(value) {
  if (value === null || value === undefined) return null
  if (Array.isArray(value)) return value.map(toPlain)
  if (typeof value === 'object') {
    if (typeof value.toDate === 'function' && 'seconds' in value) return { $ts: value.toDate().toISOString() }
    if (value instanceof Date) return { $ts: value.toISOString() }
    if (value instanceof Uint8Array || typeof value.toUint8Array === 'function') return null
    const out = {}
    for (const [k, v] of Object.entries(value)) out[k] = toPlain(v)
    return out
  }
  return value
}

/** JSON 的值 → Firestore 的值；makeTime 把 Date 轉成 Firestore 的時間（瀏覽器傳 Timestamp.fromDate） */
export function fromPlain(value, makeTime) {
  if (value === null || value === undefined) return null
  if (Array.isArray(value)) return value.map((v) => fromPlain(v, makeTime))
  if (typeof value === 'object') {
    if (typeof value.$ts === 'string' && Object.keys(value).length === 1) return makeTime(new Date(value.$ts))
    const out = {}
    for (const [k, v] of Object.entries(value)) out[k] = fromPlain(v, makeTime)
    return out
  }
  return value
}

/** 備份內容 → 加密後的檔案內容（文字） */
export async function sealBackup(backup, password) {
  if (!password || password.length < 8) throw new Error('備份密碼至少要 8 個字')
  const plain = new TextEncoder().encode(JSON.stringify(backup))
  const zipped = await pipe(plain, new CompressionStream('gzip'))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt)
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, zipped))
  return JSON.stringify({
    app: BACKUP_APP,
    v: 1,
    createdAt: backup.createdAt,
    enc: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: ITERATIONS,
    salt: b64encode(salt),
    iv: b64encode(iv),
    data: b64encode(data)
  })
}

/** 加密的檔案內容 → 備份內容；密碼錯或檔案不對會丟出看得懂的錯誤 */
export async function openBackup(text, password) {
  let box
  try {
    box = JSON.parse(text)
  } catch {
    throw new Error('這不是科網的備份檔')
  }
  if (box?.app !== BACKUP_APP || !box.data) throw new Error('這不是科網的備份檔')
  let zipped
  try {
    const key = await deriveKey(password, b64decode(box.salt))
    zipped = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64decode(box.iv) }, key, b64decode(box.data)))
  } catch {
    throw new Error('密碼不對，打不開這個備份檔')
  }
  const plain = await pipe(zipped, new DecompressionStream('gzip'))
  const backup = JSON.parse(new TextDecoder().decode(plain))
  if (backup?.app !== BACKUP_APP || typeof backup.docs !== 'object') throw new Error('備份檔的內容不完整')
  return backup
}
