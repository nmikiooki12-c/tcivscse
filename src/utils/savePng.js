// 把畫布存成圖片：手機打開系統的分享選單（可以存進相簿），電腦直接下載。
// 回傳 'shared' 或 'downloaded'；在分享選單按取消會丟 AbortError。
export async function savePng(canvas, name) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'))
  const file = new File([blob], name, { type: 'image/png' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] })
    return 'shared'
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  return 'downloaded'
}
