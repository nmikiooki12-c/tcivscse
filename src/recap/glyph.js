// 數字的形狀：把「98」畫在看不見的畫布上，記下哪些點在字裡面，給 layouts.js 的 digits() 塞珠子。
const STEP = 3
export function glyphOf(text, make = () => document.createElement('canvas'), font = "'Space Grotesk', 'Helvetica Neue', Arial, sans-serif") {
  const c = make()
  c.width = 160 * text.length + 40
  c.height = 230
  const g = c.getContext('2d', { willReadFrequently: true })
  g.font = `700 200px ${font}`
  g.textBaseline = 'alphabetic'
  // 一個字一個字放，字和字中間留空，珠子才不會黏在一起
  let x = 10
  for (const ch of text) {
    g.fillText(ch, x, 185)
    x += g.measureText(ch).width + 8
  }
  const d = g.getImageData(0, 0, c.width, c.height).data
  const pts = []
  for (let y = 0; y < c.height; y += STEP) for (let px = 0; px < c.width; px += STEP) if (d[(y * c.width + px) * 4 + 3] > 128) pts.push({ x: px, y })
  const x0 = Math.min(...pts.map((p) => p.x))
  const y0 = Math.min(...pts.map((p) => p.y))
  for (const p of pts) (p.x -= x0), (p.y -= y0)
  return { pts, w: Math.max(...pts.map((p) => p.x)), h: Math.max(...pts.map((p) => p.y)) }
}
/** 先等數字的字型下載好（最多 2.5 秒），不然會排成別的字型的樣子 */
export async function loadGlyph(n) {
  await Promise.race([document.fonts?.load("700 200px 'Space Grotesk'", String(n)).catch(() => {}), new Promise((r) => setTimeout(r, 2500))])
  return glyphOf(String(n))
}
