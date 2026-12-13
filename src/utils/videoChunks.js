// 活動紀錄的影片：不用 Firebase Storage，在瀏覽器把影片檔切成每段 900 KB 的二進位資料，
// 存在 Firestore 的 activities/{id}/videoChunks/{key}_{n}（firestore.rules 限制每段 950,000 bytes、最多 20 段）。
// 活動紀錄文件的 video 欄位記錄 { key, type, size, chunks }；看影片時把每一段讀回來接成一個檔案播放。
// key 每次上傳都換新的，換影片時先存好新的再刪舊的，正在看的人不會讀到一半新一半舊。
// 上傳順序：活動紀錄先存 uploadKey → 傳影片段 → 活動紀錄改存 video、拿掉 uploadKey → 刪舊影片。
import { Bytes, deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '@/firebase'

export const VIDEO_MAX_BYTES = 15 * 1024 * 1024 // 15 MB（規則也是這個數字）
export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']
const CHUNK = 900_000

const chunkRef = (activityId, key, n) => doc(db, 'activities', activityId, 'videoChunks', `${key}_${n}`)

/** 每支影片一個新的隨機 key；上傳前要先登記在活動紀錄的 uploadKey（規則規定） */
export function newVideoKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const buf = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(buf, (b) => chars[b % chars.length]).join('')
}

/** 上傳前檢查：回傳錯誤訊息，沒問題就回傳空字串 */
export function checkVideo(file) {
  if (!VIDEO_TYPES.includes(file.type)) return '只接受 MP4、WebM 或 MOV 影片'
  if (file.size > VIDEO_MAX_BYTES) {
    return `影片 ${formatBytes(file.size)}，超過 15 MB。請先剪短或壓縮（手機相簿的「編輯」、或用 HandBrake），或是上傳到 YouTube 後改貼網址。`
  }
  return ''
}

export function formatBytes(n) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
}

/** 把影片切段上傳，回傳要存進活動紀錄的 video 欄位。onProgress(0~1) */
export async function uploadVideo(activityId, file, key, onProgress = () => {}) {
  const err = checkVideo(file)
  if (err) throw new Error(err)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const chunks = Math.ceil(bytes.length / CHUNK)
  onProgress(0)
  // 一段一段傳（每段將近 1 MB，同時傳太多容易失敗）；最多重試兩次
  for (let n = 0; n < chunks; n++) {
    const data = Bytes.fromUint8Array(bytes.subarray(n * CHUNK, (n + 1) * CHUNK))
    for (let attempt = 0; ; attempt++) {
      try {
        await setDoc(chunkRef(activityId, key, n), { data })
        break
      } catch (e) {
        if (attempt >= 2 || e?.code === 'permission-denied') {
          await deleteVideo(activityId, { key, chunks: n }).catch(() => {})
          throw e
        }
      }
    }
    onProgress((n + 1) / chunks)
  }
  return { key, type: file.type, size: file.size, chunks }
}

/** 刪掉一支影片的所有段落 */
export async function deleteVideo(activityId, video) {
  if (!video?.key) return
  await Promise.all(Array.from({ length: video.chunks }, (_, n) => deleteDoc(chunkRef(activityId, video.key, n))))
}

// 同一支影片讀過就留著，切換分頁回來不用再下載一次
const cache = new Map()

/** 把影片讀回來，回傳可以給 <video src> 用的網址。onProgress(0~1) */
export function loadVideo(activityId, video, onProgress = () => {}) {
  const id = `${activityId}/${video.key}`
  if (!cache.has(id)) {
    let done = 0
    const job = Promise.all(
      Array.from({ length: video.chunks }, async (_, n) => {
        const snap = await getDoc(chunkRef(activityId, video.key, n))
        if (!snap.exists()) throw new Error('影片資料不完整')
        onProgress(++done / video.chunks)
        return snap.data().data.toUint8Array()
      })
    ).then((parts) => URL.createObjectURL(new Blob(parts, { type: video.type })))
    job.catch(() => cache.delete(id))
    cache.set(id, job)
  }
  return cache.get(id)
}
