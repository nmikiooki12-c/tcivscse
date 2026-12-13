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

// 讀過的圖留著：這次瀏覽記在記憶體，另外存一份在裝置裡（IndexedDB），下次打開網站不用再從資料庫下載。
// 圖片文件建立後不會再改（換圖就是新的 id），所以存在裝置裡的一定是最新的。
// 這樣可以省下 Firestore 的流量（免費方案每月 10 GB，見 HANDOVER.md「資料庫用量」）。
const cache = new Map()

const DEVICE_DB = 'cse-images'
const DEVICE_MAX = 200 // 裝置裡最多留幾張（每張最多約 450 KB），超過就丟掉最久沒看的
let deviceDb = null
function openDevice() {
  if (!deviceDb) {
    deviceDb = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DEVICE_DB, 1)
        req.onupgradeneeded = () => req.result.createObjectStore('images')
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => resolve(null)
        req.onblocked = () => resolve(null)
      } catch {
        resolve(null) // 無痕模式等不能用 IndexedDB 的情況：照常從資料庫讀
      }
    })
  }
  return deviceDb
}
async function deviceGet(key) {
  const idb = await openDevice()
  if (!idb) return null
  return new Promise((resolve) => {
    const tx = idb.transaction('images', 'readwrite')
    const store = tx.objectStore('images')
    const req = store.get(key)
    req.onsuccess = () => {
      const hit = req.result
      if (hit) store.put({ data: hit.data, t: Date.now() }, key) // 記下最近看過，清理時留著
      resolve(hit?.data ?? null)
    }
    req.onerror = () => resolve(null)
  })
}
async function devicePut(key, data) {
  const idb = await openDevice()
  if (!idb || !data) return
  const tx = idb.transaction('images', 'readwrite')
  const store = tx.objectStore('images')
  store.put({ data, t: Date.now() }, key)
  const count = store.count()
  count.onsuccess = () => {
    if (count.result <= DEVICE_MAX) return
    // 超過上限：找出最久沒看的幾張刪掉
    const all = []
    store.openCursor().onsuccess = (e) => {
      const cur = e.target.result
      if (cur) {
        all.push([cur.key, cur.value.t])
        cur.continue()
      } else {
        all.sort((a, b) => a[1] - b[1])
        all.slice(0, all.length - DEVICE_MAX).forEach(([k]) => store.delete(k))
      }
    }
  }
}
function deviceDelete(key) {
  openDevice().then((idb) => idb?.transaction('images', 'readwrite').objectStore('images').delete(key))
}

/**
 * 讀一張圖，回傳 data 網址；讀不到（被刪、沒權限）回傳空字串。
 * keep：要不要存一份在裝置裡。只給校內看的公告圖片不存（學校的公用電腦登出後別人就看得到），活動照片一律公開，預設存。
 */
export function loadImage(parent, parentId, sub, id, { keep = parent === 'activities' } = {}) {
  const key = `${parent}/${parentId}/${sub}/${id}`
  if (!cache.has(key)) {
    const job = (keep ? deviceGet(key) : Promise.resolve(null))
      .catch(() => null)
      .then(async (saved) => {
        if (saved) return saved
        const snap = await getDoc(ref(parent, parentId, sub, id))
        const data = snap.exists() ? snap.data().data : ''
        if (keep) devicePut(key, data).catch(() => {})
        return data
      })
      .catch(() => '')
    cache.set(key, job)
  }
  return cache.get(key)
}

export function loadImages(parent, parentId, sub, ids = [], opts) {
  return Promise.all(ids.map((id) => loadImage(parent, parentId, sub, id, opts)))
}

export function forgetImage(parent, parentId, sub, id) {
  const key = `${parent}/${parentId}/${sub}/${id}`
  cache.delete(key)
  deviceDelete(key)
}
