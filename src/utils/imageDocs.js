// 公告內文的圖片、活動紀錄的照片：不用 Firebase Storage，一張圖一份 Firestore 文件。
// - 公告：announcements/{id}/images/{imageId}，公告文件的 images 是 id 清單（照順序，內文用 [圖1]、[圖2] 指第幾張）
// - 活動紀錄：activities/{id}/photos/{photoId}，活動紀錄的 photos 是 id 清單，coverId 是封面那張
// 每份文件只有 data（data:image/jpeg;base64,...），在瀏覽器縮到長邊 1600、壓到 550,000 字元以內
// （firestore.rules 限制 600,000）。圖片 id 要先存進上層文件的清單，才寫得進去（規則規定）。
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '@/firebase'

const MAX_EDGE = 1600
const MAX_CHARS = 550000

/** 新圖片的隨機 id（8～32 個英數字，規則規定） */
export function newImageId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const buf = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(buf, (b) => chars[b % chars.length]).join('')
}

function loadFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('讀不到這張圖片，請換一張 JPG 或 PNG'))
    }
    img.src = url
  })
}

/** 整張圖（不裁切）縮到長邊 1600，壓成 JPEG */
export async function compressPhoto(file) {
  if (!file.type.startsWith('image/')) throw new Error('請選擇圖片檔（JPG、PNG）')
  const img = await loadFile(file)
  let scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight))
  for (let attempt = 0; attempt < 6; attempt++) {
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff' // 透明背景（PNG）轉 JPEG 會變黑，先鋪白底
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    for (const quality of [0.82, 0.72, 0.62]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      if (dataUrl.length <= MAX_CHARS) return dataUrl
    }
    scale *= 0.8
  }
  throw new Error('這張圖片壓縮後還是太大，請換一張')
}

/** 從一張大圖裁出 16:9 的封面小圖（800×450，存在活動紀錄的 photo 欄位，列表用） */
export async function coverFromDataUrl(dataUrl) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => reject(new Error('封面處理失敗'))
    i.src = dataUrl
  })
  const ratio = 16 / 9
  const sw = Math.min(img.naturalWidth, img.naturalHeight * ratio)
  const sh = sw / ratio
  const sx = (img.naturalWidth - sw) / 2
  const sy = (img.naturalHeight - sh) / 2
  let w = Math.min(800, Math.round(sw))
  for (let attempt = 0; attempt < 5; attempt++) {
    const h = Math.round(w / ratio)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
    for (const quality of [0.82, 0.7, 0.6]) {
      const out = canvas.toDataURL('image/jpeg', quality)
      if (out.length <= 100000) return out
    }
    w = Math.round(w * 0.8)
  }
  throw new Error('封面處理失敗')
}

// parent：'announcements' 或 'activities'；sub：'images' 或 'photos'
const ref = (parent, parentId, sub, id) => doc(db, parent, parentId, sub, id)

export function saveImage(parent, parentId, sub, id, data) {
  return setDoc(ref(parent, parentId, sub, id), { data })
}

export function deleteImage(parent, parentId, sub, id) {
  return deleteDoc(ref(parent, parentId, sub, id))
}

// 讀過的圖留著，換頁回來不用再下載
const cache = new Map()

/** 讀一張圖，回傳 data 網址；讀不到（被刪、沒權限）回傳空字串 */
export function loadImage(parent, parentId, sub, id) {
  const key = `${parent}/${parentId}/${sub}/${id}`
  if (!cache.has(key)) {
    const job = getDoc(ref(parent, parentId, sub, id))
      .then((snap) => (snap.exists() ? snap.data().data : ''))
      .catch(() => '')
    cache.set(key, job)
  }
  return cache.get(key)
}

export function loadImages(parent, parentId, sub, ids = []) {
  return Promise.all(ids.map((id) => loadImage(parent, parentId, sub, id)))
}

export function forgetImage(parent, parentId, sub, id) {
  cache.delete(`${parent}/${parentId}/${sub}/${id}`)
}
