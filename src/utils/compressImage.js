// 後台上傳照片：在瀏覽器裡把照片裁好（大頭照 400×400、活動封面 800×450）、壓成 JPEG，
// 回傳 data:image/jpeg;base64,... 直接存進 Firestore（不用 Firebase Storage）。
// firestore.rules 限制 120,000 字元，這裡壓到 MAX_CHARS 以下，留一點餘裕。
const SIZE = 400
const MAX_CHARS = 100000

function loadImage(file) {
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

/**
 * width / height：輸出大小，預設 400×400（大頭照）。活動紀錄的封面用 800×450（16:9）。
 * 都是從原圖正中間裁出同樣比例再縮小。maxChars：壓到幾個字元以內（自己的頭像用 256×256、50,000 字元）。
 */
export async function compressImage(file, { width = SIZE, height = SIZE, maxChars = MAX_CHARS } = {}) {
  if (!file.type.startsWith('image/')) throw new Error('請選擇圖片檔（JPG、PNG）')
  const img = await loadImage(file)
  // 從中間裁出要的比例（大頭照通常人在中間）
  const ratio = width / height
  const sw = Math.min(img.naturalWidth, img.naturalHeight * ratio)
  const sh = sw / ratio
  const sx = (img.naturalWidth - sw) / 2
  const sy = (img.naturalHeight - sh) / 2

  let w = Math.min(width, sw)
  for (let attempt = 0; attempt < 6; attempt++) {
    const h = Math.round(w / ratio)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    // 透明背景（PNG）轉 JPEG 會變黑，先鋪白底
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
    for (const quality of [0.85, 0.75, 0.65, 0.55]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      if (dataUrl.length <= maxChars) return dataUrl
    }
    w = Math.round(w * 0.8)
  }
  throw new Error('這張圖片壓縮後還是太大，請換一張')
}
