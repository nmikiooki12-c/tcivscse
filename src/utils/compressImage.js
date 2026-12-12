// 後台上傳照片：在瀏覽器裡把照片裁成正方形、縮到 400×400、壓成 JPEG，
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

export async function compressImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('請選擇圖片檔（JPG、PNG）')
  const img = await loadImage(file)
  // 從中間裁成正方形（大頭照通常人在中間）
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const sx = (img.naturalWidth - side) / 2
  const sy = (img.naturalHeight - side) / 2

  let size = Math.min(SIZE, side)
  for (let attempt = 0; attempt < 6; attempt++) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    // 透明背景（PNG）轉 JPEG 會變黑，先鋪白底
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
    for (const quality of [0.85, 0.75, 0.65, 0.55]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      if (dataUrl.length <= MAX_CHARS) return dataUrl
    }
    size = Math.round(size * 0.8)
  }
  throw new Error('這張圖片壓縮後還是太大，請換一張')
}
