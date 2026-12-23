// 玻璃蛋和封在裡面的小東西（一顆彩蛋一個，都是最簡單的形狀、兩個顏色）。
// 找到彩蛋（egg3d.js）、結局（finale3d.js）用這裡的模型；網頁上的蛋圖（public/images/eggs）也是用這裡畫出來的。
// 小東西的大小抓在半徑 0.4 左右，正面朝 +z；main 主色、side 輔色。
import { BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// ---------- 蛋殼 ----------
// 側面：v = 0 底、1 頂；最胖的地方在下半部
const HALF = 0.62
const TALL = 1.62
export const eggY = (v) => -Math.cos(v * Math.PI) * (TALL / 2)
export const eggR = (v) => {
  const y = -Math.cos(v * Math.PI)
  return HALF * Math.sin(v * Math.PI) * (1 - 0.19 * y - 0.05 * y * y)
}
/** 蛋殼的一段：從 from(角度) 到 to(角度) */
export function shellGeometry(from, to, seg = 72, rows = 26, scale = 1) {
  const pos = []
  const idx = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      const v = from(a) + (to(a) - from(a)) * (j / rows)
      const r = eggR(v) * scale
      pos.push(Math.sin(a) * r, eggY(v) * scale, Math.cos(a) * r)
    }
  const w = seg + 1
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) idx.push(j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i, j * w + i + 1, (j + 1) * w + i + 1)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // 頭尾接起來的那條線，兩邊的方向要一樣
  const n = g.attributes.normal
  for (let j = 0; j <= rows; j++) {
    const p = new Vector3().fromBufferAttribute(n, j * w).add(new Vector3().fromBufferAttribute(n, j * w + seg)).normalize()
    n.setXYZ(j * w, p.x, p.y, p.z)
    n.setXYZ(j * w + seg, p.x, p.y, p.z)
  }
  return g
}

/** 蛋圖用的鏡頭：蛋剛好填滿 100 × 128 的框。找到彩蛋的動畫（egg3d.js）也用這個，圖換成 3D 時才對得起來 */
export function eggCamera(camera) {
  camera.fov = 18.6
  camera.position.set(0, 0.5, 5.1)
  camera.lookAt(0, 0, 0)
}
export const CHARM_Y = -0.06

// ---------- 小東西 ----------
/** 一片扭轉的彩帶（彈珠裡面那種） */
export function swirl(r, turn, n) {
  const pos = []
  const idx = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const y = (t * 2 - 1) * r
    const w = Math.sqrt(Math.max(0, r * r - y * y)) * 0.96
    const a = turn + t * Math.PI * 1.5
    for (const s of [-1, -0.33, 0.33, 1]) pos.push(Math.cos(a) * w * s, y, Math.sin(a) * w * s)
    if (i < n) for (let k = 0; k < 3; k++) idx.push(i * 4 + k, i * 4 + k + 1, i * 4 + k + 4, i * 4 + k + 4, i * 4 + k + 1, i * 4 + k + 5)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function charmMaterials() {
  const make = (o) => new MeshPhysicalMaterial({ roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1, ...o })
  return { main: make(), side: make(), ribbon: make({ side: DoubleSide, clearcoat: 0.4 }), ribbon2: make({ side: DoubleSide, clearcoat: 0.4 }) }
}
/** 上色：main、side 是 three 的 Color */
export function paintCharms(m, main, side) {
  for (const k of ['main', 'ribbon']) m[k].color.copy(main)
  for (const k of ['side', 'ribbon2']) m[k].color.copy(side)
}

const V = (x, y, z = 0) => new Vector3(x, y, z)
export function makeCharm(id, m, lite = false) {
  const holder = new Group()
  holder.position.y = CHARM_Y
  const g = new Group()
  holder.add(g)
  // lite：平面塗色版用的面數比較少（true，或自己給 0–1）
  const q = lite === true ? 0.35 : lite || 1
  const n = (k) => Math.max(5, Math.round(k * q))
  const add = (geo, mat = m.main, x = 0, y = 0, z = 0) => {
    const o = new Mesh(geo, mat)
    o.position.set(x, y, z)
    o.castShadow = true
    o.userData.layer = 3
    g.add(o)
    return o
  }
  const ball = (r, mat, x, y, z) => add(new SphereGeometry(r, n(36), n(26)), mat, x, y, z)
  const tube = (pts, r, mat) => {
    const c = Array.isArray(pts) ? new CatmullRomCurve3(pts) : pts
    add(new TubeGeometry(c, n(90), r, n(20)), mat)
    // 兩頭是圓的
    for (const t of [0, 1]) {
      const p = c.getPoint(t)
      ball(r, mat, p.x, p.y, p.z)
    }
  }
  const bar = (len, r, mat, x, y, turn) => (add(new CapsuleGeometry(r, len, n(10), n(20)), mat, x, y).rotation.z = turn)

  if (id === 'snake') {
    // 盤一圈半往上，頭抬起來看一顆食物
    const pts = Array.from({ length: 26 }, (_, i) => {
      const t = i / 25
      const a = -0.5 + t * Math.PI * 3.1
      const r = 0.3 - t * 0.1
      return V(Math.sin(a) * r, -0.27 + t * 0.4, Math.cos(a) * r)
    })
    tube(pts, 0.085, m.main)
    const p = pts.at(-1)
    ball(0.125, m.main, p.x, p.y + 0.03, p.z)
    ball(0.075, m.side, -p.x * 0.4 + 0.12, 0.33, 0.06)
  } else if (id === 'merge') {
    ball(0.12, m.side, -0.24, -0.26, 0.12)
    ball(0.17, m.side, 0.16, -0.21, 0.14)
    ball(0.27, m.main, -0.02, 0.12, -0.04)
  } else if (id === 'konami') {
    bar(0.24, 0.062, m.main, -0.13, 0.12, -Math.PI / 4)
    bar(0.24, 0.062, m.main, -0.13, -0.05, Math.PI / 4)
    bar(0.2, 0.062, m.side, 0.17, -0.16, Math.PI / 2)
  } else if (id === 'console') {
    for (const s of [-1, 1]) tube([V(s * 0.1, 0.34), V(s * 0.2, 0.3), V(s * 0.215, 0.12), V(s * 0.31, 0), V(s * 0.215, -0.12), V(s * 0.2, -0.3), V(s * 0.1, -0.34)], 0.055, s < 0 ? m.main : m.side)
  } else if (id === 'breakout') {
    const brick = () => new RoundedBoxGeometry(0.29, 0.15, 0.2, lite ? 1 : 4, 0.04)
    add(brick(), m.main, -0.16, 0.24)
    add(brick(), m.main, 0.16, 0.24)
    add(brick(), m.main, -0.16, 0.06)
    ball(0.09, m.side, 0.14, -0.22)
  } else if (id === 'secret') {
    ball(0.13, m.side, 0, -0.34)
  } else if (id === 'sudo') {
    const mallet = [[0, -0.12], [0.27, -0.12], [0.31, -0.08], [0.31, 0], [0.27, 0.05], [0.13, 0.07], [0.1, 0.12], [0.1, 0.24], [0.13, 0.3], [0.12, 0.36], [0.06, 0.4], [0, 0.41]]
    add(new LatheGeometry(mallet.map(([x, y]) => new Vector2(x, y)), n(48)), m.main, 0, 0.02)
    add(new CylinderGeometry(0.2, 0.2, 0.08, n(44)), m.side, 0.06, -0.3, 0.1)
  } else if (id === 'matrix') {
    const w = [0.52, 0.5, 0.46, 0.4]
    const x = [0, 0.02, -0.02, 0.05]
    w.forEach((k, i) => add(new RoundedBoxGeometry(k, 0.135, k, lite ? 1 : 4, 0.035), i % 2 ? m.side : m.main, x[i], -0.27 + i * 0.155))
    g.rotation.set(0.42, 0.72, 0)
  } else if (id === 'teapot') {
    for (const [i, mat] of [m.ribbon, m.ribbon2].entries()) add(swirl(0.37, (i * Math.PI) / 2, n(60)), mat)
    g.rotation.z = -0.5
  } else if (id === 'night') {
    const s = new Shape()
    s.absarc(0, 0, 0.33, Math.PI * 0.36, Math.PI * 1.64, false)
    const a = V(0.33 * Math.cos(Math.PI * 1.64), 0.33 * Math.sin(Math.PI * 1.64))
    s.absarc(a.x + 0.075, 0, Math.hypot(0.075, a.y), Math.atan2(a.y, -0.075), Math.atan2(-a.y, -0.075) - Math.PI * 2, true)
    const e = new ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.03, bevelSegments: lite ? 1 : 6, curveSegments: n(48) })
    e.translate(0.06, 0, -0.035)
    add(e, m.main)
    ball(0.07, m.side, 0.21, 0.05)
  } else if (id === 'standee') {
    ball(0.15, m.main, 0, 0.25)
    const body = [[0, -0.2], [0.2, -0.2], [0.215, -0.16], [0.18, 0.02], [0.11, 0.09], [0, 0.11]]
    add(new LatheGeometry(body.map(([x, y]) => new Vector2(x, y)), n(40)), m.main)
    add(new CylinderGeometry(0.29, 0.29, 0.07, n(48)), m.side, 0, -0.27)
  } else if (id === 'lin') {
    ball(0.24, m.main)
    const ring = add(new TorusGeometry(0.36, 0.035, n(16), n(80)), m.side)
    ring.rotation.set(1.2, 0.35, 0)
  }
  return holder
}
