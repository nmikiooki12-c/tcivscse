// 蛋圖：public/images/eggs/box*.webp，7 × 2 格，每格 200 × 256。前 12 格照這個順序，第 13 格是空的玻璃蛋，第 14 格是金蛋。
// 圖是用 three/charms.js 的模型畫出來的（平常版／聖誕版 × 白底／黑底，共四張），用哪一張由 base.css、xmas.css 的 --egg-box 決定。
export const CELLS = ['snake', 'merge', 'konami', 'console', 'breakout', 'secret', 'sudo', 'matrix', 'teapot', 'night', 'standee', 'lin', 'none', 'gold']
export const COLS = 7
export const CELL_W = 200
export const CELL_H = 256
const at = (id) => Math.max(0, CELLS.indexOf(id))
/** background-position */
export const cellPosition = (id) => `${((at(id) % COLS) / (COLS - 1)) * 100}% ${Math.floor(at(id) / COLS) * 100}%`
/** 畫到 canvas 用的來源位置 */
export const cellRect = (id) => [(at(id) % COLS) * CELL_W, Math.floor(at(id) / COLS) * CELL_H, CELL_W, CELL_H]
/** 現在該用的那張圖 */
export async function boxImage() {
  const url = getComputedStyle(document.documentElement).getPropertyValue('--egg-box').match(/url\(["']?(.*?)["']?\)/)?.[1]
  const img = new Image()
  img.src = url
  await img.decode()
  return img
}
