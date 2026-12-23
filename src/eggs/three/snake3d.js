// 貪吃蛇的 3D 畫面（規則和操作在 SnakeGame.vue，這裡只負責畫）。
// 一格 = 1 單位，棋盤中心在原點、表面是 y = 0。蛇是一條沿著路徑長出來的圓管：轉角是圓的、尾巴變細，
// 吃到東西時鼓一下，從頭一路傳到尾巴；撞到時身體散成一顆一顆的珠子彈開。
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  CylinderGeometry,
  TorusGeometry,
  Vector3
} from 'three'
import { clamp, createStage, cssColor, damp, drawTexture, easeOutBack, fitDistance, glassMaterial, glassTone, isDark, makeHat, pageColor, rimGeometry, seeThrough, slabGeometry, screenSpot } from './stage3d'

export const N = 17
const HALF = N / 2
const at = (v) => v - (N - 1) / 2
const SIDES = 12 // 圓管一圈幾邊
const PER = 7 // 一格切幾段
const R = 0.4
const EL = 1.0 // 玩的時候相機的仰角（弧度）

export function createSnake3D(canvas, { reduced = false, xmas = false } = {}) {
  const stage = createStage(canvas, { fov: 30, shadow: 12, shadowSize: 1024 })
  const { scene, camera, sun } = stage
  sun.position.set(-7, 17, 6)

  // ---------- 棋盤 ----------
  const slabMat = new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 })
  const slab = new Mesh(slabGeometry(N + 1.3, N + 1.3, 1, 1.7), slabMat)
  slab.position.y = -0.03
  slab.receiveShadow = true
  scene.add(slab)
  // 棋盤格：一格一格淡淡交錯，看得出要走幾格
  const topMat = seeThrough(new MeshStandardMaterial({ roughness: 0.6 }))
  const top = new Mesh(new PlaneGeometry(N, N), topMat)
  top.rotation.x = -Math.PI / 2
  top.position.y = 0.002
  top.receiveShadow = true
  top.renderOrder = 1
  scene.add(top)
  // 圍一圈厚玻璃框，跟網站上玻璃面板的亮邊同一個樣子
  const wallMat = glassMaterial({ thickness: 0.9, ior: 1.5 })
  const wall = new Mesh(rimGeometry(N + 1.3, N + 1.3, 0.62, 0.72, 1.7, 0.2), wallMat)
  wall.position.y = -0.02
  scene.add(wall)
  // 棋盤落在網頁上的影子
  // （畫好的柔邊影子，不用真的陰影：真的會很長、在畫布邊緣被切斷）
  const groundTex = drawTexture(256, (c, s) => {
    c.filter = 'blur(13px)'
    c.fillStyle = '#000'
    c.beginPath()
    c.roundRect(s * 0.14, s * 0.14, s * 0.72, s * 0.72, s * 0.06)
    c.fill()
  })
  const groundMat = seeThrough(new MeshBasicMaterial({ map: groundTex }))
  const ground = new Mesh(new PlaneGeometry(N * 1.5, N * 1.5), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.renderOrder = -1
  ground.position.set(0.3, -1.5, 0.7)
  scene.add(ground)

  // ---------- 蛇 ----------
  // 有顏色的玻璃管：看得到後面的格子被折過去
  const bodyMat = glassMaterial({ vertexColors: true, thickness: 0.9, ior: 1.42, core: 0.5, edge: 1.1, glow: 0.5 })
  let cap = 0 // 幾圈
  const bodyGeo = new BufferGeometry()
  function reserve(rings) {
    if (rings <= cap) return
    cap = Math.ceil(rings * 1.6)
    const mk = () => new BufferAttribute(new Float32Array(cap * SIDES * 3), 3).setUsage(DynamicDrawUsage)
    bodyGeo.dispose()
    bodyGeo.setAttribute('position', mk())
    bodyGeo.setAttribute('normal', mk())
    bodyGeo.setAttribute('color', mk())
    const idx = new Uint32Array((cap - 1) * SIDES * 6)
    let o = 0
    for (let r = 0; r < cap - 1; r++)
      for (let s = 0; s < SIDES; s++) {
        const a = r * SIDES + s
        const b = r * SIDES + ((s + 1) % SIDES)
        idx[o++] = a
        idx[o++] = b
        idx[o++] = a + SIDES
        idx[o++] = b
        idx[o++] = b + SIDES
        idx[o++] = a + SIDES
      }
    bodyGeo.setIndex(new BufferAttribute(idx, 1))
  }
  reserve(12 * PER)
  const body = new Mesh(bodyGeo, bodyMat)
  body.castShadow = body.receiveShadow = true
  body.frustumCulled = false
  scene.add(body)

  const head = new Group()
  const headMat = new MeshPhysicalMaterial({ roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 })
  const skull = new Mesh(new SphereGeometry(0.5, 32, 24), headMat)
  skull.scale.set(0.96, 0.8, 1.14)
  skull.castShadow = true
  head.add(skull)
  const white = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
  const dark = new MeshStandardMaterial({ color: 0x131216, roughness: 0.15 })
  const eyes = [-1, 1].map((s) => {
    const e = new Group()
    const ball = new Mesh(new SphereGeometry(0.17, 18, 14), white)
    const pupil = new Mesh(new SphereGeometry(0.1, 14, 10), dark)
    pupil.position.set(0, 0.035, 0.095)
    e.add(ball, pupil)
    e.position.set(s * 0.26, 0.26, 0.25)
    head.add(e)
    return e
  })
  if (xmas) {
    const hat = makeHat()
    hat.scale.setScalar(0.36)
    hat.position.set(0, 0.3, -0.12)
    hat.rotation.x = -0.16
    head.add(hat)
  }
  head.scale.setScalar(1.3)
  scene.add(head)

  // ---------- 食物：logo 底下那顆圓點；聖誕版是掛在樹上的玻璃球 ----------
  const food = new Group()
  // 透明的玻璃珠，中間包著那顆圓點
  const foodMat = new MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1 })
  const dot = new Mesh(new SphereGeometry(0.25, 28, 20), foodMat)
  dot.castShadow = true
  const shellMat = glassMaterial({ thickness: 0.12, ior: 1.3, core: 0.05, edge: 1.6, glow: 0.6 })
  food.add(dot, new Mesh(new SphereGeometry(0.43, 36, 26), shellMat))
  if (xmas) {
    const gold = new MeshStandardMaterial({ color: cssColor('--xmas-gold', '#c8a15a'), metalness: 0.85, roughness: 0.3 })
    const cap = new Mesh(new CylinderGeometry(0.1, 0.1, 0.1, 16), gold)
    cap.position.y = 0.38
    const loop = new Mesh(new TorusGeometry(0.07, 0.02, 8, 18), gold)
    loop.position.y = 0.48
    food.add(cap, loop)
  }
  scene.add(food)

  // 加分水晶：外圈慢慢縮，縮完就不見
  const bonus = new Group()
  const gemMat = glassMaterial({ thickness: 0.8, depth: 0.7, ior: 1.7, dispersion: 6, flatShading: true })
  const gem = new Mesh(new IcosahedronGeometry(0.4, 0), gemMat)
  gem.castShadow = true
  const ringMat = new MeshStandardMaterial({ transparent: true, opacity: 0.8, depthWrite: false })
  const timer = new Mesh(new RingGeometry(0.62, 0.72, 40), ringMat)
  timer.rotation.x = -Math.PI / 2
  timer.position.y = 0.02
  bonus.add(gem, timer)
  bonus.visible = false
  scene.add(bonus)

  // ---------- 碎粒（吃到）和珠子（撞到） ----------
  const BITS = 36
  const bits = new InstancedMesh(new SphereGeometry(0.09, 10, 8), foodMat, BITS)
  bits.castShadow = true
  bits.frustumCulled = false
  const bitList = Array.from({ length: BITS }, () => ({ p: new Vector3(), v: new Vector3(), life: 0 }))
  let bitAt = 0
  scene.add(bits)
  const BEADS = 90
  const beadMat = glassMaterial({ thickness: 0.9, ior: 1.42, core: 0.5, edge: 1.1, glow: 0.5 })
  const beads = new InstancedMesh(new SphereGeometry(R, 20, 16), beadMat, BEADS)
  beads.castShadow = beads.receiveShadow = true
  beads.frustumCulled = false
  beads.visible = false
  scene.add(beads)
  let beadList = []

  // ---------- 顏色 ----------
  const ink = new Color()
  const brand = new Color()
  let headBase = new Color()
  let bad = new Color()
  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    brand.copy(cssColor('--brand'))
    // 整條是同一種顏色的玻璃：頭最濃，越往尾巴越淡、越透
    ink.copy(brand).lerp(new Color('#ffffff'), 0.42)
    // 聖誕版的松綠比較暗，調亮、染濃一點才看得出是綠的
    if (xmas) ink.copy(glassTone(brand.clone()))
    bodyMat.userData.core.value = beadMat.userData.core.value = xmas ? 0.92 : 0.5
    bad = cssColor('--exam')
    headBase = brand.clone()
    slabMat.color.copy(d ? new Color('#26262c') : new Color('#ffffff'))
    wallMat.color.set('#ffffff')
    wallMat.attenuationColor.copy(xmas ? ink : brand).lerp(new Color('#ffffff'), 0.7)
    wallMat.attenuationDistance = 2.2
    wallMat.userData.plain = 0.45
    shellMat.userData.plain = 0.35
    foodMat.color.copy(xmas ? cssColor('--xmas-red') : cssColor('--ink'))
    gemMat.attenuationColor.copy(xmas ? ink : brand)
    gemMat.emissive = brand.clone()
    gemMat.emissiveIntensity = d ? 0.3 : 0.12
    ringMat.color.copy(brand)
    // 黑底：玻璃後面是暗的，自己發一點光才看得清楚蛇在哪
    for (const m of [bodyMat, beadMat]) (m.emissive = brand.clone()), (m.emissiveIntensity = d ? 0.3 : 0.05)
    shellMat.attenuationColor.copy(d ? new Color('#ffffff') : brand).lerp(new Color('#ffffff'), 0.5)
    beadMat.color.copy(brand).lerp(ink, 0.5)
    groundMat.opacity = d ? 0.6 : 0.2
    stage.hemi.intensity = d ? 0.5 : 0.9
    sun.intensity = d ? 2.4 : 2.1
    topMat.map?.dispose()
    topMat.map = drawTexture(1024, (c, s) => {
      const u = s / N
      c.fillStyle = d ? 'rgba(255,255,255,0.035)' : 'rgba(40,30,70,0.05)'
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          if ((x + y) % 2) continue
          c.beginPath()
          c.roundRect(x * u + 2, y * u + 2, u - 4, u - 4, u * 0.24)
          c.fill()
        }
    })
    topMat.needsUpdate = true
  }
  setColors()

  // ---------- 路徑：頭正在往前滑、尾巴正在收，轉角的圓弧跟著長出來 ----------
  const pts = [] // { x, z } 從頭到尾
  function buildPath(snake, prev, k) {
    const line = []
    const h0 = prev[0] ?? snake[0]
    line.push({ x: h0.x + (snake[0].x - h0.x) * k, z: h0.y + (snake[0].y - h0.y) * k })
    for (let i = 1; i < snake.length; i++) line.push({ x: snake[i].x, z: snake[i].y })
    const t1 = snake[snake.length - 1]
    const t0 = prev[prev.length - 1] ?? t1
    if (prev.length === snake.length && k < 1) line.push({ x: t0.x + (t1.x - t0.x) * k, z: t0.y + (t1.y - t0.y) * k })
    pts.length = 0
    const add = (x, z) => pts.push({ x: at(x), z: at(z) })
    add(line[0].x, line[0].z)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]
      const b = line[i]
      const c = line[i + 1]
      const ab = Math.hypot(b.x - a.x, b.z - a.z)
      const f1 = ab / 2
      const bc = c ? Math.hypot(c.x - b.x, c.z - b.z) : 0
      const f = c ? Math.min(f1, bc / 2, 0.5) : 0
      const ux = ab > 1e-5 ? (b.x - a.x) / ab : 0
      const uz = ab > 1e-5 ? (b.z - a.z) / ab : 0
      // 直線那段：從上一個圓弧的終點到這個圓弧的起點
      const from = pts[pts.length - 1]
      const ex = b.x - ux * f
      const ez = b.z - uz * f
      const len = Math.hypot(at(ex) - from.x, at(ez) - from.z)
      const n = Math.max(1, Math.round(len * PER))
      for (let j = 1; j <= n; j++) pts.push({ x: from.x + ((at(ex) - from.x) * j) / n, z: from.z + ((at(ez) - from.z) * j) / n })
      if (f > 0.001) {
        const vx = (c.x - b.x) / bc
        const vz = (c.z - b.z) / bc
        const m = Math.max(2, Math.round(f * 2 * PER))
        for (let j = 1; j <= m; j++) {
          const t = j / m
          const u = 1 - t
          add(u * u * ex + 2 * u * t * b.x + t * t * (b.x + vx * f), u * u * ez + 2 * u * t * b.z + t * t * (b.z + vz * f))
        }
      }
    }
    return pts
  }

  const heading = { a: 0 }
  const col = new Color()
  let grown = 1 // 身體長出多少
  function buildBody(now, eatenAt) {
    const n = Math.max(2, Math.ceil(pts.length * grown))
    reserve(n + 2)
    const P = bodyGeo.attributes.position
    const Nn = bodyGeo.attributes.normal
    const C = bodyGeo.attributes.color
    let total = 0
    const dist = new Float32Array(n)
    for (let i = 1; i < n; i++) dist[i] = total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
    const wave = (now - eatenAt) / 1000 * 15 // 鼓起來的位置，一秒走 15 格
    let tx = 0
    let tz = 1
    let v = 0
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(n - 1, i + 1)]
      const l = Math.hypot(b.x - a.x, b.z - a.z)
      if (l > 1e-4) {
        tx = (b.x - a.x) / l
        tz = (b.z - a.z) / l
      }
      const s = dist[i]
      const left = total - s
      let r = R * (0.3 + 0.7 * Math.sqrt(clamp(left / 1.9, 0, 1)))
      if (left < 0.12) r *= Math.sqrt(clamp(left / 0.12, 0, 1)) // 尾巴尖端收圓
      const g = s - wave
      if (!reduced && wave < total + 2) r += 0.13 * Math.exp(-g * g * 1.6)
      col.copy(brand).lerp(ink, clamp((s - 0.5) / Math.max(6, total), 0, 1))
      for (let q = 0; q < SIDES; q++) {
        const t = (q / SIDES) * Math.PI * 2
        const c = Math.cos(t)
        const u = Math.sin(t)
        P.setXYZ(v, pts[i].x + tz * c * r, R * 0.96 + u * r * 0.96, pts[i].z - tx * c * r)
        Nn.setXYZ(v, tz * c, u, -tx * c)
        C.setXYZ(v, col.r, col.g, col.b)
        v++
      }
    }
    P.needsUpdate = Nn.needsUpdate = C.needsUpdate = true
    bodyGeo.setDrawRange(0, Math.max(0, (n - 1) * SIDES * 6))
  }

  // ---------- 相機：還沒開始時低低地繞著看，開始後升到看得清楚整盤的高度 ----------
  const corners = []
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [-1.1, 0.62]) corners.push(new Vector3(x * (HALF + 0.65), y, z * (HALF + 0.65)))
  const playDir = new Vector3(0, Math.sin(EL), Math.cos(EL))
  const target = new Vector3(0, -0.2, 0.25)
  let playDist = 50
  let idleDist = 60
  const cam = { mode: 0, sway: 0, swayZ: 0, kick: 0 }
  function resize() {
    if (!stage.resize()) return
    // 遠近感會讓靠近的那邊比較大：把看的點前後挪一點，找出退最少的位置
    let best = Infinity
    let bz = 0
    for (let z = -1.5; z <= 2.5; z += 0.1) {
      target.set(0, 0, z)
      const d = fitDistance(camera, playDir, corners, target, 0.97)
      if (d < best) (best = d), (bz = z)
    }
    target.set(0, 0, bz)
    playDist = best
    idleDist = fitDistance(camera, new Vector3(Math.sin(0.72) * Math.cos(0.62), Math.sin(0.62), Math.cos(0.72) * Math.cos(0.62)), corners, target, 0.97)
  }
  resize()

  const m4 = new Matrix4()
  const dirV = new Vector3()
  const look = new Vector3()
  let last = 0
  let bornFood = 0
  let foodKey = ''
  let blink = 0
  let t0 = 0

  function burst(x, z, n = 14) {
    if (reduced) return
    for (let i = 0; i < n; i++) {
      const b = bitList[bitAt++ % BITS]
      const a = Math.random() * Math.PI * 2
      const s = 1.5 + Math.random() * 3.5
      b.p.set(x, 0.4, z)
      b.v.set(Math.cos(a) * s, 4 + Math.random() * 5, Math.sin(a) * s)
      b.life = 0.9 + Math.random() * 0.4
    }
  }
  function shatter() {
    beadList = []
    const step = Math.max(PER, Math.ceil(pts.length / BEADS))
    const hx = pts[0]?.x ?? 0
    const hz = pts[0]?.z ?? 0
    for (let i = step; i < pts.length && beadList.length < BEADS; i += step) {
      const dx = pts[i].x - hx
      const dz = pts[i].z - hz
      const d = Math.hypot(dx, dz) || 1
      const f = 6 / (1 + d * 0.25)
      beadList.push({
        p: new Vector3(pts[i].x, R, pts[i].z),
        v: new Vector3((dx / d) * f + (Math.random() - 0.5) * 3, 3 + Math.random() * 4 + f * 0.4, (dz / d) * f + (Math.random() - 0.5) * 3)
      })
    }
    beads.count = beadList.length
    beads.visible = true
    body.visible = false
    cam.kick = 1
  }
  function restore() {
    beads.visible = false
    body.visible = true
  }

  /** 畫一格。v = { now, state, snake, prev, k, food, eatenAt, eatenPos, bonus: { x, y, left } | null, dir } */
  function render(v) {
    resize()
    const { now } = v
    if (!t0) t0 = now
    const ms = last ? now - last : 16
    const dt = Math.min(0.05, ms / 1000)
    last = now
    stage.pace(ms)

    buildPath(v.snake, v.prev, v.k)
    // 從載入畫面跳進來：頭還在飛的時候先不要畫，落地之後身體從頭後面長出來
    head.visible = !v.away
    grown = v.away ? 0 : reduced ? 1 : Math.min(1, grown + dt * 2.4)
    if (body.visible) buildBody(now, v.eatenAt)

    // 頭：往前進方向平順地轉過去；撞到變紅、往後仰
    const want = Math.atan2(v.dir.x, v.dir.y)
    let da = want - heading.a
    da = Math.atan2(Math.sin(da), Math.cos(da))
    heading.a += reduced ? da : da * (1 - Math.exp(-22 * dt))
    head.position.set(pts[0].x, R * 1.06, pts[0].z)
    head.rotation.set(0, heading.a, 0)
    const over = v.state === 'over'
    headMat.color.lerp(over ? bad : headBase, reduced ? 1 : 1 - Math.exp(-10 * dt))
    const gulp = reduced ? 0 : Math.max(0, 1 - (now - v.eatenAt) / 220)
    skull.scale.set(0.96 + gulp * 0.16, 0.8 + gulp * 0.12, 1.14)
    if (now > blink) blink = now + 2200 + Math.random() * 2600
    const lid = blink - now < 110 ? 0.12 : over ? 0.45 : 1
    // 眼睛看著食物的方向（一點點）
    const fx = at(v.food?.x ?? 0) - pts[0].x
    const fz = at(v.food?.y ?? 0) - pts[0].z
    const eyeA = clamp(Math.atan2(Math.sin(Math.atan2(fx, fz) - heading.a), Math.cos(Math.atan2(fx, fz) - heading.a)), -0.6, 0.6)
    for (const e of eyes) {
      e.scale.y = damp(e.scale.y, lid, 40, dt)
      e.rotation.y = damp(e.rotation.y, eyeA, 8, dt)
    }

    // 食物：掉下來、彈一下，之後輕輕浮著轉
    if (v.food) {
      const key = `${v.food.x},${v.food.y}`
      if (key !== foodKey) (foodKey = key), (bornFood = now)
      const age = (now - bornFood) / 1000
      const grow = reduced ? 1 : easeOutBack(clamp(age / 0.42, 0, 1))
      food.position.set(at(v.food.x), 0.42 + (reduced ? 0 : Math.sin(now / 380) * 0.05 + Math.max(0, 1 - age / 0.32) ** 2 * 3), at(v.food.y))
      food.scale.setScalar(Math.max(0.001, grow))
      food.rotation.set(0.18, now / 900, 0)
    }
    food.visible = !!v.food

    bonus.visible = !!v.bonus
    if (v.bonus) {
      bonus.position.set(at(v.bonus.x), 0, at(v.bonus.y))
      gem.position.y = 0.62 + (reduced ? 0 : Math.sin(now / 260) * 0.08)
      gem.rotation.set(0.4, now / 420, 0)
      const s = 0.35 + v.bonus.left * 0.75
      timer.scale.setScalar(s)
      ringMat.opacity = 0.35 + v.bonus.left * 0.5
    }

    // 碎粒
    for (let i = 0; i < BITS; i++) {
      const b = bitList[i]
      let s = 0
      if (b.life > 0) {
        b.life -= dt
        b.v.y -= 22 * dt
        b.p.addScaledVector(b.v, dt)
        if (b.p.y < 0.09 && b.v.y < 0) (b.p.y = 0.09), (b.v.y *= -0.45), (b.v.x *= 0.7), (b.v.z *= 0.7)
        s = clamp(b.life / 0.35, 0, 1)
      }
      m4.makeScale(s, s, s).setPosition(b.p)
      bits.setMatrixAt(i, m4)
    }
    bits.instanceMatrix.needsUpdate = true

    // 珠子：重力、地板和四面玻璃牆會彈
    if (beads.visible) {
      const L = HALF - R
      beadList.forEach((b, i) => {
        b.v.y -= 24 * dt
        b.p.addScaledVector(b.v, dt)
        if (b.p.y < R) {
          b.p.y = R
          b.v.y = b.v.y < -1.2 ? -b.v.y * 0.42 : 0
          b.v.x *= 1 - 1.6 * dt
          b.v.z *= 1 - 1.6 * dt
        }
        if (Math.abs(b.p.x) > L) (b.p.x = Math.sign(b.p.x) * L), (b.v.x *= -0.55)
        if (Math.abs(b.p.z) > L) (b.p.z = Math.sign(b.p.z) * L), (b.v.z *= -0.55)
        m4.makeTranslation(b.p.x, b.p.y, b.p.z)
        beads.setMatrixAt(i, m4)
      })
      beads.instanceMatrix.needsUpdate = true
    }

    // 相機
    const idle = v.state === 'ready'
    cam.mode = reduced ? 1 : damp(cam.mode, idle ? 0 : 1, 2.6, dt)
    const m = cam.mode
    const el = 0.62 + (EL - 0.62) * m
    const az = (1 - m) * (0.42 + Math.sin((now - t0) / 3600) * 0.3)
    dirV.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    const follow = v.state === 'playing' && !reduced ? 0.045 : 0
    cam.sway = damp(cam.sway, pts[0].x * follow, 2, dt)
    cam.swayZ = damp(cam.swayZ, pts[0].z * follow, 2, dt)
    cam.kick = damp(cam.kick, 0, 5, dt)
    const shake = cam.kick * 0.35
    look.set(target.x + cam.sway + Math.sin(now / 21) * shake, target.y, target.z + cam.swayZ + Math.cos(now / 17) * shake)
    const dist = idleDist + (playDist - idleDist) * m
    camera.position.copy(look).addScaledVector(dirV, dist)
    camera.lookAt(look)
    stage.render()
  }

  const spot = () => pts.length && screenSpot(camera, canvas, head.position, 1.28)

  return { render, spot, resize, setColors, burst: (c) => burst(at(c.x), at(c.y)), burstBig: (c) => burst(at(c.x), at(c.y), 30), shatter, restore, dispose: stage.dispose }
}
