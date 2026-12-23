// 十二顆都找到的結局（EggFinale.vue）：十二顆玻璃蛋從底下的蛋盒升起來排成一圈，越轉越快、收到中間，合成一顆金蛋。
// 金蛋要自己敲：敲第一下、第二下裂縫越長，第三下打開。蛋殼的裂縫是鋸齒，上下兩半用同一條鋸齒切開，所以合起來剛剛好。
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, FrontSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Quaternion, SphereGeometry, SRGBColorSpace, Vector3 } from 'three'
import { clamp, createStageOrFlat, cssColor, damp, easeOutBack, glassMaterial, isDark, pageColor } from './stage3d'
import { paintMarks } from '../shells'

const RING = 2.55 // 一圈的半徑
const RISE = 1.5 // 升起來花幾秒
const HOLD = 0.55 // 排好停一下
const WHIRL = 1.7 // 轉著收進去
export const MERGE = RISE + HOLD + WHIRL

// 蛋的側面：v = 0 底、1 頂；最胖的地方在下半部
const half = 0.62
const tall = 1.62
const yOf = (v) => -Math.cos(v * Math.PI) * (tall / 2)
const rOf = (v) => {
  const s = Math.sin(v * Math.PI)
  const y = -Math.cos(v * Math.PI)
  return half * s * (1 - 0.19 * y - 0.05 * y * y)
}
const TEETH = 9
const crackAt = (a) => {
  const k = ((a / (Math.PI * 2)) * TEETH) % 1
  return 0.56 + (Math.abs(k - 0.5) * 4 - 1) * 0.042 + Math.sin(a * 2 + 1) * 0.012
}
/** 蛋殼的一段：從 from(角度) 到 to(角度) */
function shellGeometry(from, to, seg = 72, rows = 26, scale = 1) {
  const pos = []
  const uv = []
  const idx = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      const v = from(a) + (to(a) - from(a)) * (j / rows)
      const r = rOf(v) * scale
      pos.push(Math.sin(a) * r, yOf(v) * scale, Math.cos(a) * r)
      uv.push(i / seg, v)
    }
  const w = seg + 1
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) idx.push(j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i, j * w + i + 1, (j + 1) * w + i + 1)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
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
/** 裂縫：貼在殼外面的一條細帶子，從正面往兩邊長 */
function crackGeometry(seg = TEETH * 8) {
  const pos = []
  const idx = []
  const order = []
  for (let i = 0; i <= seg / 2; i++) for (const s of [1, -1]) order.push((s * i * Math.PI * 2) / seg)
  order.forEach((a) => {
    const v = crackAt((a + Math.PI * 2) % (Math.PI * 2))
    const wide = 0.011 * (1 - Math.abs(a) / (Math.PI * 1.25))
    for (const d of [-wide, wide]) {
      const r = rOf(v + d) * 1.006
      pos.push(Math.sin(a) * r, yOf(v + d) * 1.006, Math.cos(a) * r)
    }
  })
  for (let i = 0; i < order.length - 2; i++) {
    const p = i * 2
    const q = p + 4
    idx.push(p, p + 1, q, q, p + 1, q + 1)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return { geo: g, count: idx.length }
}

/** ids：十二顆的順序（先找到的在十二點鐘方向，順時針） */
export function createFinale3D(canvas, { ids, reduced = false } = {}) {
  const stage = createStageOrFlat(canvas, { fov: 32, shadow: 5, env: 0.75 })
  const { scene, camera, sun } = stage
  sun.position.set(-3, 7, 8)
  const lite = !!stage.lite
  const full = () => 1
  const zero = () => 0
  const m4 = new Matrix4()
  const q = new Quaternion()
  const v3 = new Vector3()

  // ---------- 十二顆：裡面是畫了花紋的蛋，外面包一層透明玻璃 ----------
  const inner = shellGeometry(zero, full, lite ? 16 : 40, lite ? 10 : 22, 0.88)
  const outer = shellGeometry(zero, full, lite ? 16 : 48, lite ? 10 : 26)
  const glass = glassMaterial({ thickness: 0.18, ior: 1.24, core: 0.04, edge: 2.2, glow: 0.25 })
  glass.userData.flatHide = true
  const eggs = ids.map((id, i) => {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 330
    const map = new CanvasTexture(c)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 8
    const mat = new MeshPhysicalMaterial({ map: lite ? null : map, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.15 })
    const g = new Group()
    const core = new Mesh(inner, mat)
    core.castShadow = true
    core.userData.layer = 3
    const coat = new Mesh(outer, glass)
    coat.userData.layer = 3.2
    core.rotation.y = coat.rotation.y = -Math.PI / 2 // 花紋的正中間朝前
    g.add(core, coat)
    scene.add(g)
    return { id, g, c, map, mat, a: (i / ids.length) * Math.PI * 2 }
  })

  // ---------- 金蛋：上下兩半 ----------
  const gold = new Group()
  const goldMat = glassMaterial({ thickness: 0.5, ior: 1.3, depth: 2.4, core: 0.3, edge: 1.6, glow: 0.5, side: DoubleSide })
  if (lite) goldMat.side = FrontSide // 平面版照遠近一面一面塗，兩面都畫會穿出來
  const lower = new Mesh(shellGeometry(zero, crackAt, TEETH * 12, 20), goldMat)
  const upper = new Mesh(shellGeometry(crackAt, full, TEETH * 12, 20), goldMat)
  lower.castShadow = upper.castShadow = true
  lower.userData.layer = 4
  upper.userData.layer = 4.2
  const lineMat = new MeshBasicMaterial({ side: DoubleSide })
  const crack = crackGeometry()
  const line = new Mesh(crack.geo, lineMat)
  line.userData.layer = 4.4
  line.visible = false
  // 裡面一顆金色的彈珠：打開之後浮起來
  const pearlMat = new MeshPhysicalMaterial({ roughness: 0.12, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 })
  const pearl = new Mesh(new SphereGeometry(0.33, lite ? 14 : 40, lite ? 10 : 28), pearlMat)
  pearl.userData.layer = 3.6
  gold.add(lower, upper, line, pearl)
  gold.scale.setScalar(0.001)
  scene.add(gold)

  // ---------- 金色碎片 ----------
  const BITS = 90
  const bitMat = new MeshPhysicalMaterial({ roughness: 0.16, metalness: 0.3, clearcoat: 1 })
  const bits = new InstancedMesh(new SphereGeometry(0.055, lite ? 5 : 10, lite ? 4 : 8), bitMat, BITS)
  bits.frustumCulled = false
  bits.userData.layer = 4.6
  scene.add(bits)
  const list = Array.from({ length: BITS }, () => ({ p: new Vector3(), v: new Vector3(), k: 1, life: 0 }))
  let at = 0
  function burst(n, power, y = 0) {
    if (reduced) return
    for (let i = 0; i < n; i++) {
      const o = list[at++ % BITS]
      const a = Math.random() * Math.PI * 2
      const up = Math.random() * 1.3 - 0.3
      o.p.set(Math.sin(a) * 0.4, y + up * 0.3, Math.cos(a) * 0.4)
      o.v.set(Math.sin(a) * (1.4 + Math.random() * 2), up * 3 + 1.4, Math.cos(a) * (0.8 + Math.random() * 1.4)).multiplyScalar(power)
      o.k = 0.5 + Math.random() * 0.9
      o.life = 0.8 + Math.random() * 0.6
    }
  }

  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    const white = new Color('#ffffff')
    const brand = cssColor('--brand')
    const b = cssColor('--egg-b', '#e3a53a')
    const paper = brand.clone().lerp(white, d ? 0.78 : 0.84)
    const css = (c) => `#${c.getHexString(SRGBColorSpace)}`
    const ink = { a: css(brand), b: css(b), c: css(cssColor('--egg-c', '#2b2735')) }
    for (const e of eggs) {
      const g = e.c.getContext('2d')
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.fillStyle = css(paper)
      g.fillRect(0, 0, 512, 330)
      // 前後各畫一次；貼到蛋上左右會被拉開，先壓窄一點
      for (const x of [0, 256]) {
        g.setTransform(1.86, 0, 0, 2.58, x + 35, 0)
        g.save()
        g.beginPath()
        g.rect(-18, 0, 136, 128)
        g.clip()
        paintMarks(g, e.id, ink)
        g.restore()
      }
      e.map.needsUpdate = true
      if (lite) e.mat.color.copy(eggs.indexOf(e) % 2 ? b : brand).lerp(paper, 0.35) // 平面版沒有貼圖：兩種顏色輪流
    }
    glass.color.copy(white)
    glass.attenuationColor.copy(white)
    const au = cssColor('--egg-gold', '#ecc25a')
    goldMat.color.copy(au)
    goldMat.attenuationColor.copy(au)
    goldMat.emissive.copy(au)
    goldMat.emissiveIntensity = d ? 0.42 : 0.04 // 深色底：玻璃後面是黑的，自己要有一點光
    goldMat.userData.flat = 0.92
    pearlMat.color.copy(au).lerp(white, 0.12)
    bitMat.color.copy(au)
    lineMat.color.copy(au).lerp(new Color('#3a2408'), 0.78)
  }
  setColors()

  let hits = 0
  let hitAt = -9
  let openAt = 0
  let merged = false
  let clock = 0
  let shown = 0 // 裂縫長到哪裡
  function knock() {
    if (hits >= 3) return hits
    hits++
    hitAt = clock
    burst(hits === 3 ? 60 : 7, hits === 3 ? 1.5 : 0.7, 0.1)
    if (hits === 3) openAt = clock
    return hits
  }

  /** t：開始到現在幾秒（reduced 直接從金蛋開始） */
  function render(dt, t) {
    clock = t
    stage.resize()
    const { w, h } = stage.size()
    const wide = RING + 0.95
    const dist = Math.max(wide / Math.tan((camera.fov * Math.PI) / 360), wide / (Math.tan((camera.fov * Math.PI) / 360) * (w / h)))
    camera.position.set(0, 0, dist)
    camera.lookAt(0, 0, 0)

    const spinT = clamp((t - RISE - HOLD) / WHIRL, 0, 1)
    eggs.forEach((e, i) => {
      const k = clamp((t - i * 0.07) / 0.72, 0, 1)
      const rise = easeOutBack(k)
      const inward = Math.pow(spinT, 3)
      const a = e.a + Math.pow(spinT, 2.4) * Math.PI * 3.2
      const r = RING * (1 - inward)
      const y0 = -RING - 3.4
      const x = Math.sin(a) * r
      const y = Math.cos(a) * r
      e.g.visible = !merged && k > 0
      e.g.position.set(x * rise + (1 - rise) * ((i % 6) - 2.5) * 0.5, y0 + (y - y0) * rise, 0.4 * Math.sin(i) * (1 - k))
      // 尖的那頭朝外，像時鐘的刻度；排好之後輕輕晃
      const sway = Math.sin(t * 2.2 + i * 0.7) * 0.05 * (1 - spinT)
      e.g.rotation.set(0, (1 - k) * 5 + inward * 5, -a * k * easeInOut(clamp((t - 0.5) / 1, 0, 1)) + sway)
      e.g.scale.setScalar(0.72 * (1 - inward * 0.35))
    })
    if (!merged && t >= MERGE) {
      merged = true
      burst(40, 1.15)
    }

    // 金蛋
    const born = t - MERGE
    const pop = born <= 0 ? 0.001 : reduced ? 1 : easeOutBack(clamp(born / 0.62, 0, 1))
    const since = t - hitAt
    const shake = since < 0.45 ? Math.sin(since * 46) * 0.13 * (1 - since / 0.45) : 0
    // 等人敲的時候每隔一下自己動一動
    const beat = born % 2.6
    const idle = !hits && !reduced && born > 1.2 && beat < 0.5 ? Math.sin(beat * 25) * 0.05 * (1 - beat / 0.5) : 0
    gold.scale.setScalar(pop * 1.75)
    gold.position.y = reduced ? 0 : Math.sin(born * 1.7) * 0.05
    gold.rotation.z = shake + idle
    gold.rotation.y = hits ? damp(gold.rotation.y, 0, 9, dt) : reduced ? 0 : Math.sin(born * 0.8) * 0.4
    shown = damp(shown, [0, 0.34, 0.72, 1][hits], 14, dt)
    line.visible = hits > 0 && !openAt
    crack.geo.setDrawRange(0, Math.floor((crack.count * shown) / 6) * 6)
    const o = openAt ? clamp((t - openAt) / 1.1, 0, 1) : 0
    const lift = 1 - Math.pow(1 - o, 3)
    // 上半殼被頂開，飛出畫面
    const fly = openAt ? t - openAt : 0
    upper.position.set(fly * 1.25, fly * 3.6 - fly * fly * 3.2, fly * 0.5)
    upper.rotation.set(fly * 0.5, 0, -fly * 2.6)
    upper.visible = !openAt || (!reduced && upper.position.y > -3.4)
    lower.position.y = -lift * 0.3
    pearl.position.y = -0.22 + lift * 0.46 + (o >= 1 && !reduced ? Math.sin((t - openAt) * 2) * 0.03 : 0)
    pearl.scale.setScalar(openAt ? 0.8 + easeOutBack(o) * 0.25 : 0.8)
    pearl.visible = merged || reduced

    list.forEach((b, i) => {
      if (b.life <= 0) return bits.setMatrixAt(i, m4.makeScale(0, 0, 0))
      b.life -= dt
      b.v.y -= 5.5 * dt
      b.p.addScaledVector(b.v, dt)
      const s = b.k * clamp(b.life / 0.35, 0, 1)
      bits.setMatrixAt(i, m4.compose(b.p, q, v3.setScalar(s)))
    })
    bits.instanceMatrix.needsUpdate = true
    stage.render()
    stage.pace?.(dt * 1000)
  }
  return { render, setColors, knock, dispose: stage.dispose }
}
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
