// 桌上曲棍球的 3D 畫面（規則和物理在 games/hockeyLogic.js，操作在 HockeyGame.vue）。
// 桌子跟貪吃蛇的棋盤同一套：一塊白板、一整圈厚玻璃框，球門就是框上換了顏色的那一段。
// 機器人的眼睛跟貪吃蛇一樣（白眼球、黑眼珠），會一直盯著球。
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, LatheGeometry, Matrix4, Mesh, InstancedMesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Plane, PlaneGeometry, PerspectiveCamera, Raycaster, SphereGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStageOrFlat, cssColor, damp, drawTexture, fitDistance, glassMaterial, glassTone, isDark, pageColor, softRim, seeThrough, softSlab, screenSpot } from './stage3d'
import { GOAL, MALLET, PUCK, TL, TW } from '../games/hockeyLogic'

const EDGE = 0.55 // 玻璃框多寬

export function createHockey3D(canvas, { reduced = false, xmas = false } = {}) {
  const stage = createStageOrFlat(canvas, { fov: 28, shadow: 11, shadowSize: 1024 })
  const { scene, camera, sun } = stage
  sun.position.set(-6, 16, 5)

  // ---------- 桌子 ----------
  const W = (TW + EDGE) * 2
  const L = (TL + EDGE) * 2
  const slabMat = new MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.2 })
  const slab = new Mesh(softSlab(W, L, 1, 1.15), slabMat)
  slab.position.y = -0.03
  slab.receiveShadow = true
  slab.userData.layer = 1
  scene.add(slab)
  // 中線、中圈、門前的弧線
  const topMat = seeThrough(new MeshStandardMaterial({ roughness: 0.6 }))
  const top = new Mesh(new PlaneGeometry(TW * 2, TL * 2), topMat)
  top.rotation.x = -Math.PI / 2
  top.position.y = 0.002
  top.renderOrder = 1
  top.receiveShadow = true
  top.userData.layer = 2
  topMat.userData.cells = 10
  scene.add(top)
  // 玻璃框：完整的一圈；球門那段外面套一節有顏色的玻璃，球會滑進去
  const wallMat = glassMaterial({ thickness: 0.9, ior: 1.5 })
  const wall = new Mesh(softRim(W, L, EDGE, 0.66, 1.15, 0.2), wallMat)
  wall.userData.layer = 3
  scene.add(wall)
  const goalMats = [-1, 1].map((s) => {
    const m = glassMaterial({ thickness: 0.9, ior: 1.42, core: 0.7, edge: 1.1, glow: 0.6 })
    const g = new Mesh(new RoundedBoxGeometry(GOAL * 2, 0.74, EDGE + 0.08, stage.lite ? 2 : 6, 0.27), m)
    g.position.set(0, 0.34, s * (TL + EDGE / 2))
    g.userData.layer = 4
    scene.add(g)
    return m
  })
  const groundTex = drawTexture(256, (c, s) => {
    c.filter = 'blur(12px)'
    c.fillStyle = '#000'
    c.beginPath()
    c.roundRect(s * 0.15, s * 0.15, s * 0.7, s * 0.7, s * 0.06)
    c.fill()
  })
  const groundMat = seeThrough(new MeshBasicMaterial({ map: groundTex }))
  const ground = new Mesh(new PlaneGeometry(W * 1.5, L * 1.44), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.renderOrder = -1
  ground.position.set(0.3, -1.5, 0.7)
  ground.userData.layer = 0
  scene.add(ground)

  // ---------- 球 ----------
  const puckMat = new MeshPhysicalMaterial({ roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03 })
  const puck = new Group()
  const disc = new Mesh(new RoundedDisc(PUCK, 0.26, stage.lite ? 20 : 48), puckMat)
  disc.castShadow = true
  puck.add(disc)
  scene.add(puck)
  // 拖尾：一條越來越細的帶子
  const TRAIL = 16
  const trailMat = seeThrough(new MeshBasicMaterial({ opacity: 0.2, side: DoubleSide }))
  const trailGeo = new BufferGeometry()
  const trailPos = new Float32Array(TRAIL * 6)
  trailGeo.setAttribute('position', new BufferAttribute(trailPos, 3))
  trailGeo.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat())
  const trail = new Mesh(trailGeo, trailMat)
  trail.frustumCulled = false
  trail.renderOrder = 2
  trail.userData.layer = 2.5
  trailMat.userData.flat = 0.2
  scene.add(trail)
  const path = Array.from({ length: TRAIL }, () => ({ x: 0, z: 0 }))

  // ---------- 球拍 ----------
  const meMat = glassMaterial({ thickness: 0.9, ior: 1.42, core: 0.5, edge: 1.1, glow: 0.5 })
  const knobMat = new MeshPhysicalMaterial({ roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03 })
  const me = new Group()
  // 一片圓圓的玻璃、中間一顆握把
  const foot = [new Vector2(0, 0)]
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12 - 0.5) * Math.PI
    foot.push(new Vector2(MALLET - 0.22 + Math.cos(a) * 0.22, 0.22 + Math.sin(a) * 0.22))
  }
  foot.push(new Vector2(0, 0.44))
  const footGeo = new LatheGeometry(foot, stage.lite ? 24 : 48)
  const meFoot = new Mesh(footGeo, meMat)
  const knob = new Mesh(new SphereGeometry(0.42, 32, 24), knobMat)
  knob.position.y = 0.66
  me.add(meFoot, knob)

  const botMat = glassMaterial({ thickness: 0.9, ior: 1.42, core: 0.5, edge: 1.1, glow: 0.5 })
  const skullMat = new MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.25 })
  const eyeMat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
  const pupilMat = new MeshStandardMaterial({ color: 0x131216, roughness: 0.15 })
  const bot = new Group()
  const botHead = new Group()
  const skull = new Mesh(new RoundedBoxGeometry(1.34, 0.96, 1.04, stage.lite ? 3 : 8, 0.42), skullMat)
  const eyes = [-1, 1].map((s) => {
    const e = new Group()
    const pupil = new Mesh(new SphereGeometry(0.1, 14, 10), pupilMat)
    pupil.position.set(0, 0.02, 0.115)
    e.add(new Mesh(new SphereGeometry(0.19, 20, 16), eyeMat), pupil)
    e.position.set(s * 0.3, 0.12, 0.41)
    botHead.add(e)
    return e
  })
  const stem = new Mesh(new CylinderGeometry(0.035, 0.035, 0.2, 10), skullMat)
  stem.position.y = 0.55
  const tip = new Mesh(new SphereGeometry(0.12, 18, 14), botMat)
  tip.position.y = 0.71
  botHead.add(skull, stem, tip)
  bot.add(new Mesh(footGeo, botMat), botHead)
  for (const g of [me, bot]) {
    g.traverse((o) => o.isMesh && (o.castShadow = true))
    scene.add(g)
  }

  // ---------- 碰撞的火花 ----------
  const BITS = 40
  const bitMat = new MeshStandardMaterial({ roughness: 0.3 })
  const bits = new InstancedMesh(new SphereGeometry(0.085, 10, 8), bitMat, BITS)
  bits.frustumCulled = false
  bits.castShadow = true
  scene.add(bits)
  const list = Array.from({ length: BITS }, () => ({ p: new Vector3(), v: new Vector3(), life: 0 }))
  let at = 0
  function burst(x, z, n, power = 1) {
    if (reduced) return
    for (let i = 0; i < n; i++) {
      const b = list[at++ % BITS]
      const a = Math.random() * Math.PI * 2
      const s = (1 + Math.random() * 4) * power
      b.p.set(x, 0.3, z)
      b.v.set(Math.cos(a) * s, 2 + Math.random() * 5 * power, Math.sin(a) * s)
      b.life = 0.5 + Math.random() * 0.4
    }
  }

  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    const brand = cssColor('--brand')
    const ink = cssColor('--ink')
    const tint = xmas ? glassTone(brand.clone()) : brand
    const foe = xmas ? glassTone(cssColor('--xmas-red')) : cssColor(d ? '--ink-3' : '--ink').lerp(new Color('#ffffff'), 0.25)
    const white = new Color('#ffffff')
    slabMat.color.set(d ? '#26262c' : '#ffffff')
    wallMat.color.set('#ffffff')
    wallMat.attenuationColor.copy(tint).lerp(new Color('#ffffff'), 0.7)
    wallMat.attenuationDistance = 2.2
    wallMat.userData.plain = 0.45
    for (const [m, c] of [[meMat, tint], [goalMats[1], tint], [botMat, foe], [goalMats[0], foe]]) {
      m.color.copy(c).lerp(white, xmas ? 0.1 : 0.42)
      m.attenuationColor.copy(m.color)
      m.emissive = c.clone()
      m.emissiveIntensity = d ? 0.25 : 0.05
      m.userData.core.value = xmas ? 0.9 : 0.5
    }
    knobMat.color.copy(brand)
    skullMat.color.copy(xmas ? cssColor('--xmas-red') : new Color(d ? '#5b5966' : '#3a3843'))
    puckMat.color.copy(ink)
    trailMat.color.copy(tint)
    bitMat.color.copy(tint)
    bitMat.emissive = tint.clone()
    bitMat.emissiveIntensity = 0.3
    groundMat.opacity = d ? 0.6 : 0.2
    stage.hemi.intensity = d ? 0.5 : 0.9
    sun.intensity = d ? 2.4 : 2.1
    topMat.map?.dispose()
    topMat.map = drawTexture(1024, (c, s) => {
      const line = d ? 'rgba(255,255,255,0.1)' : 'rgba(40,30,70,0.11)'
      const ux = s / (TW * 2) // 長寬不同，圓要各自換算
      const uz = s / (TL * 2)
      c.strokeStyle = line
      const ell = (x, z, r, fill) => {
        c.beginPath()
        c.ellipse(x * ux + s / 2, z * uz + s / 2, r * ux, r * uz, 0, 0, Math.PI * 2)
        if (fill) (c.fillStyle = line), c.fill()
        else (c.lineWidth = 8), c.stroke()
      }
      c.fillStyle = line
      c.fillRect(0, s / 2 - 0.045 * uz, s, 0.09 * uz)
      ell(0, 0, 1.7)
      ell(0, -TL, GOAL + 0.5)
      ell(0, TL, GOAL + 0.5)
    })
    topMat.needsUpdate = true
  }
  setColors()

  // ---------- 相機 ----------
  const pts = []
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [-1, 0.7]) pts.push(new Vector3((x * W) / 2, y, (z * L) / 2))
  pts.push(new Vector3(0, 1.6, -6.2))
  const EL = 1.02
  const dir = new Vector3()
  const target = new Vector3()
  const look = new Vector3()
  let playD = 40
  let idleD = 40
  let tz = 0
  function resize() {
    if (!stage.resize()) return
    let best = Infinity
    dir.set(0, Math.sin(EL), Math.cos(EL))
    for (let z = -2; z <= 3; z += 0.1) {
      const d = fitDistance(camera, dir, pts, target.set(0, 0, z), 0.97)
      if (d < best) (best = d), (tz = z)
    }
    playD = best
    dir.set(Math.sin(0.6) * Math.cos(0.7), Math.sin(0.7), Math.cos(0.6) * Math.cos(0.7))
    idleD = fitDistance(camera, dir, pts, target.set(0, 0, tz), 0.97)
    settle()
  }

  // 手指／滑鼠的位置 → 桌面上的位置。一律用「玩的時候」那台固定的相機算，
  // 不能用正在拉近、正在晃的那台：畫面一晃，同一個位置就會算出不同的地方，球拍會自己跑掉
  const still = new PerspectiveCamera()
  function settle() {
    still.copy(camera, false)
    still.position.set(0, Math.sin(EL) * playD, tz + Math.cos(EL) * playD)
    still.lookAt(0, 0, tz)
    still.updateMatrixWorld()
    still.matrixWorldInverse.copy(still.matrixWorld).invert()
    // 桌子中間偏玩家的地方，手指滑 1 像素 = 桌上多遠
    const { width, height } = canvas.getBoundingClientRect()
    const at = (x, z) => new Vector3(x, 0.3, z).project(still)
    const o = at(0, 4)
    step.x = 2 / Math.max(1e-6, (at(1, 4).x - o.x) * width)
    step.z = 2 / Math.max(1e-6, (o.y - at(0, 5).y) * height)
  }
  const step = { x: 0.02, z: 0.02 }
  const ray = new Raycaster()
  const plane = new Plane(new Vector3(0, 1, 0), -0.3)
  const ndc = new Vector2()
  const hitAt = new Vector3()
  function toTable(clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, still)
    return ray.ray.intersectPlane(plane, hitAt) ? { x: hitAt.x, z: hitAt.z } : null
  }

  const m4 = new Matrix4()
  let mode = 0
  let shake = 0
  let t0 = 0
  let blink = 0
  let mood = 0 // 機器人的表情：1 開心（進球）、-1 難過（被進球）
  let trailT = 0

  /** v = { g, idle }；events 是這一格發生的事 */
  function render(dt, now, v) {
    resize()
    stage.pace(dt * 1000)
    if (!t0) t0 = now
    const { g } = v
    for (const e of g.events) {
      if (e.type === 'hit') burst(e.x, e.z, Math.round(2 + e.power * 7), 0.5 + e.power * 0.7)
      else if (e.type === 'goal') {
        burst(e.x, e.z > 0 ? TL : -TL, 26, 1.5)
        shake = 1
        mood = e.mine ? -1 : 1
      }
      if (e.type === 'hit' && e.power > 0.6) shake = Math.max(shake, 0.25)
    }
    const p = g.puck
    puck.visible = !v.away
    // 過了球門線就往下掉
    const out = Math.abs(p.z) - TL - 0.1
    puck.position.set(p.x, 0.15 - (out > 0 ? out * 0.7 : 0), p.z)
    puck.scale.setScalar(damp(puck.scale.x, g.wait > 0.5 ? 0.6 : 1, 12, dt))
    trailT += dt
    if (trailT > 0.014) {
      trailT = 0
      path.unshift(Object.assign(path.pop(), { x: p.x, z: p.z }))
    }
    const fast = clamp((Math.hypot(p.vx, p.vz) - 7) / 12, 0, 1)
    const show = reduced || g.wait > 0 ? 0 : fast * PUCK * 0.9
    for (let i = 0; i < TRAIL; i++) {
      const a = path[Math.max(0, i - 1)]
      const b = path[Math.min(TRAIL - 1, i + 1)]
      const l = Math.hypot(a.x - b.x, a.z - b.z) || 1
      const s = show * (1 - i / (TRAIL - 1))
      const nx = ((a.z - b.z) / l) * s
      const nz = (-(a.x - b.x) / l) * s
      trailPos.set([path[i].x + nx, 0.012, path[i].z + nz, path[i].x - nx, 0.012, path[i].z - nz], i * 6)
    }
    trailGeo.attributes.position.needsUpdate = true

    me.position.set(g.me.x, 0.02, g.me.z)
    bot.position.set(g.ai.x, 0.02, g.ai.z)
    // 往移動的方向歪一點點
    for (const [o, m] of [[me, g.me], [botHead, g.ai]]) {
      o.rotation.x = damp(o.rotation.x, (o === botHead ? -0.42 : 0) + (reduced ? 0 : clamp(m.vz * 0.012, -0.2, 0.2)), 12, dt)
      o.rotation.z = damp(o.rotation.z, reduced ? 0 : clamp(-m.vx * 0.012, -0.2, 0.2), 12, dt)
    }
    // 眼睛盯著球；偶爾眨眼；進球瞇眼笑、被進球垂下去
    const want = Math.atan2(p.x - g.ai.x, p.z - g.ai.z)
    botHead.rotation.y = damp(botHead.rotation.y, clamp(want, -1, 1), 9, dt)
    if (now > blink) blink = now + 2000 + Math.random() * 2600
    mood = damp(mood, 0, 0.7, dt)
    const open = blink - now < 110 ? 0.1 : mood > 0.25 ? 0.45 : mood < -0.25 ? 0.6 : 1
    eyes.forEach((e, i) => {
      e.scale.y = damp(e.scale.y, open, 30, dt)
      e.rotation.z = damp(e.rotation.z, mood < -0.25 ? (i ? -0.7 : 0.7) : 0, 12, dt)
    })
    botHead.position.y = 0.8 + (reduced ? 0 : Math.sin(now / 420) * 0.03 + Math.max(0, mood) * Math.abs(Math.sin(now / 90)) * 0.25)

    for (let i = 0; i < BITS; i++) {
      const b = list[i]
      let s = 0
      if (b.life > 0) {
        b.life -= dt
        b.v.y -= 20 * dt
        b.p.addScaledVector(b.v, dt)
        if (b.p.y < 0.08 && b.v.y < 0) (b.p.y = 0.08), (b.v.y *= -0.4)
        s = clamp(b.life / 0.3, 0, 1)
      }
      bits.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(b.p))
    }
    bits.instanceMatrix.needsUpdate = true

    mode = reduced ? 1 : damp(mode, v.idle ? 0 : 1, 3, dt)
    const el = 0.7 + (EL - 0.7) * mode
    const az = (1 - mode) * (0.4 + Math.sin((now - t0) / 3400) * 0.25)
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    shake = damp(shake, 0, 6, dt)
    const k = reduced ? 0 : shake * 0.22
    look.set(Math.sin(now / 21) * k, 0, tz + Math.cos(now / 17) * k)
    camera.position.copy(look).addScaledVector(dir, idleD + (playD - idleD) * mode)
    camera.lookAt(look)
    stage.render()
  }

  const spot = () => screenSpot(camera, canvas, puck.position, PUCK * 2, PUCK * 2 * Math.sin(0.7 + (EL - 0.7) * mode))

  return { render, spot, setColors, toTable, step, dispose: stage.dispose }
}

/** 圓餅，邊緣是圓的（車出來的） */
class RoundedDisc extends LatheGeometry {
  constructor(r, h, seg, b = 0.08) {
    const p = [new Vector2(0, -h / 2)]
    for (let i = 0; i <= 5; i++) p.push(new Vector2(r - b + Math.sin((i / 5) * (Math.PI / 2)) * b, -h / 2 + b - Math.cos((i / 5) * (Math.PI / 2)) * b))
    for (let i = 0; i <= 5; i++) p.push(new Vector2(r - b + Math.cos((i / 5) * (Math.PI / 2)) * b, h / 2 - b + Math.sin((i / 5) * (Math.PI / 2)) * b))
    p.push(new Vector2(0, h / 2))
    super(p, seg)
  }
}
