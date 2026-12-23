// 十二顆彩蛋的蛋殼花紋：一顆一種，畫的是那顆彩蛋在玩的東西。畫布是 100 × 128，蛋殼的外形在 SHELL。
// 每一筆是一個 SVG 元素：[標籤, 屬性]；c 是顏色：a 主色、b 輔色、c 亮色（EggArt.vue 換成實際的顏色）。
// EggArt.vue（網頁上的蛋）和結局的紀念卡（eggs/keepsake.js，畫到圖片裡）都讀這一份。
export const SHELL = 'M50 3C75 3 95 45 95 77C95 106 75 125 50 125C25 125 5 106 5 77C5 45 25 3 50 3Z'

const line = (d, c, w = 9) => ['path', { d, w, c }]
const dot = (cx, cy, r, c) => ['circle', { cx, cy, r, c }]
const box = (x, y, width, height, c, rx = 4) => ['rect', { x, y, width, height, rx, c }]
const range = (n) => Array.from({ length: n }, (_, i) => i)

export const PATTERNS = {
  // 貪吃蛇：一條轉彎的蛇，前面一顆食物
  snake: [line('M-6 98H64a13 13 0 0 0 0-27H34a13 13 0 0 1 0-26H60', 'a', 14), dot(60, 45, 3, 'c'), dot(80, 45, 6, 'b')],
  // 科幹合成：一樣的兩顆碰在一起，變成大一號的
  merge: [dot(30, 96, 9, 'b'), dot(52, 100, 9, 'b'), dot(76, 88, 13, 'a'), dot(42, 58, 25, 'a'), dot(42, 58, 12, 'c')],
  // 綠色終端機：一行一行的字和游標
  konami: [box(18, 40, 30, 8, 'b'), box(18, 58, 48, 8, 'a'), box(18, 76, 22, 8, 'b'), box(46, 76, 34, 8, 'a'), box(18, 94, 13, 13, 'c', 2)],
  // 開發者：大括號
  console: [line('M42 38c-12 0-12 8-12 16s-2 14-10 16c8 2 10 8 10 16s0 16 12 16', 'a', 8), line('M58 38c12 0 12 8 12 16s2 14 10 16c-8 2-10 8-10 16s0 16-12 16', 'b', 8)],
  // 打磚塊：三排磚，少一塊，下面一顆球
  breakout: [
    ...range(4).map((i) => box(i * 27 - 6, 34, 24, 12, 'a')),
    ...range(5).map((i) => box(i * 27 - 19, 49, 24, 12, 'b')),
    ...[0, 1, 3].map((i) => box(i * 27 - 6, 64, 24, 12, 'a')),
    dot(61, 90, 7, 'c')
  ],
  // 隱藏檔案：一整面點點，有一顆不一樣
  secret: range(24).map((i) => dot(14 + (i % 4) * 24 + (Math.floor(i / 4) % 2) * -9, 26 + Math.floor(i / 4) * 17, i === 13 ? 7 : 4, i === 13 ? 'b' : 'a')),
  // 桌上曲棍球：中線、開球圈和球
  sudo: [line('M0 72H100', 'a', 6), ['circle', { cx: 50, cy: 72, r: 24, w: 6, c: 'a' }], dot(50, 72, 10, 'b')],
  // 疊大樓：一層一層，歪一點點
  matrix: [box(24, 96, 56, 13, 'a'), box(20, 80, 56, 13, 'b'), box(26, 64, 50, 13, 'a'), box(30, 48, 42, 13, 'b'), box(26, 32, 42, 13, 'c')],
  // 玻璃滾球：彈珠裡扭轉的彩帶
  teapot: [line('M18 112C30 84 66 88 60 60C56 40 34 42 42 12', 'a', 15), line('M46 120C52 98 92 92 82 62C76 44 58 44 62 20', 'b', 11)],
  // 夜貓子：月亮和星星
  night: [['path', { d: 'M62 44A28 28 0 1 0 74 88A24 24 0 0 1 62 44Z', c: 'b' }], dot(76, 42, 4, 'c'), dot(30, 34, 3, 'c'), dot(82, 66, 3, 'a'), dot(70, 108, 4, 'a')],
  // 立牌：站在底座上的一個人
  standee: [dot(50, 48, 14, 'b'), ['path', { d: 'M26 98C26 78 36 68 50 68S74 78 74 98Z', c: 'a' }], box(16, 98, 68, 9, 'c')],
  // 林居利：最大的那一顆，外面一圈光
  lin: [dot(50, 74, 24, 'b'), ...range(10).map((i) => { const a = (i / 10) * Math.PI * 2; const p = (r) => `${(50 + Math.sin(a) * r).toFixed(1)} ${(74 - Math.cos(a) * r).toFixed(1)}`; return line(`M${p(32)}L${p(40)}`, 'a', 7) })]
}

/** 把花紋畫到 2D 畫布上（結局的 3D 蛋和紀念卡用）。座標跟上面一樣 100 × 128；ink：{ a, b, c } 三個顏色 */
export function paintMarks(g, id, ink) {
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const [tag, m] of PATTERNS[id] ?? []) {
    g.beginPath()
    g.fillStyle = g.strokeStyle = ink[m.c]
    let shape
    if (tag === 'path') shape = new Path2D(m.d)
    else if (tag === 'circle') g.arc(m.cx, m.cy, m.r, 0, Math.PI * 2)
    else g.roundRect(m.x, m.y, m.width, m.height, m.rx)
    if (m.w) g.lineWidth = m.w
    if (shape) m.w ? g.stroke(shape) : g.fill(shape)
    else m.w ? g.stroke() : g.fill()
  }
}
