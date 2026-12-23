// 桌上曲棍球的 3D 畫面（規則和物理在 games/hockeyLogic.js，操作在 HockeyGame.vue）。
// 桌子跟貪吃蛇的棋盤同一套：白板、四周厚玻璃框。機器人的球拍有兩顆會發光的眼睛，會一直盯著球。
import { CapsuleGeometry, Color, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, InstancedMesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Plane, PlaneGeometry, Raycaster, SphereGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStageOrFlat, cssColor, damp, drawTexture, fitDistance, glassMaterial, glassTone, isDark, pageColor, seeThrough, slabGeometry } from './stage3d'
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
  const slab = new Mesh(slabGeometry(W, L, 1, 1.3), slabMat)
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
  // 玻璃框：兩邊各一條，前後各兩段，中間空著就是球門
  const wallMat = glassMaterial({ thickness: 0.9, ior: 1.5 })
  const bar = (w, d, x, z) => {
    const m = new Mesh(new RoundedBoxGeometry(w, 0.72, d, stage.lite ? 1 : 5, 0.24), wallMat)
    m.position.set(x, 0.34, z)
    scene.add(m)
  }
  for (const s of [-1, 1]) {
    bar(EDGE, L, s * (TW + EDGE / 2), 0)
    for (const t of [-1, 1]) bar(TW - GOAL, EDGE, t * (GOAL + (TW - GOAL) / 2), s * (TL + EDGE / 2))
  }
  // 球門：兩邊各一條發光的線，自己的是主色、機器人的是墨色
  const goalMats = [-1, 1].map((s) => {
    const m = new MeshStandardMaterial({ roughness: 0.4 })
    const g = new Mesh(new CapsuleGeometry(0.07, GOAL * 2 - 0.3, 6, 14), m)
    g.rotation.z = Math.PI / 2
    g.position.set(0, 0.03, s * (TL + 0.12))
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
  // 拖尾：越後面越小
  const TRAIL = 12
  const trailMat = seeThrough(new MeshBasicMaterial({ opacity: 0.16 }))
  const trail = new InstancedMesh(new CylinderGeometry(PUCK, PUCK, 0.01, 24), trailMat, TRAIL)
  trail.frustumCulled = false
  trail.renderOrder = 2
  trail.userData.layer = 3
  trailMat.userData.flat = 0.16
  scene.add(trail)
  const path = Array.from({ length: TRAIL }, () => new Vector3(0, 0.01, 0))

  // ---------- 球拍 ----------
  const meMat = glassMaterial({ thickness: 0.9, ior: 1.42, core: 0.6, edge: 1.1, glow: 0.6 })
  const knobMat = new MeshPhysicalMaterial({ roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03 })
  const me = new Group()
  // 寬寬的底、中間一顆握把
  const foot = [[0, 0], [0.7, 0], [0.79, 0.03], [MALLET, 0.1], [MALLET, 0.34], [0.77, 0.43], [0.66, 0.46], [0.4, 0.42], [0.3, 0.46], [0, 0.46]].map((p) => new Vector2(...p))
  const footGeo = new LatheGeometry(foot, stage.lite ? 24 : 48)
  const meFoot = new Mesh(footGeo, meMat)
  const knob = new Mesh(new SphereGeometry(0.36, 28, 20), knobMat)
  knob.scale.y = 1.15
  knob.position.y = 0.72
  me.add(meFoot, knob)

  const botMat = glassMaterial({ thickness: 0.9, ior: 1.42, core: 0.6, edge: 1.1, glow: 0.4 })
  const skullMat = new MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 })
  const eyeMat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 })
  const bot = new Group()
  const botHead = new Group()
  const skull = new Mesh(new RoundedBoxGeometry(1.06, 0.72, 0.8, 5, 0.26), skullMat)
  const eyes = [-1, 1].map((s) => {
    const e = new Mesh(new CapsuleGeometry(0.075, 0.12, 6, 12), eyeMat)
    e.position.set(s * 0.21, 0.04, 0.4)
    botHead.add(e)
    return e
  })
  const stem = new Mesh(new CylinderGeometry(0.03, 0.03, 0.24, 10), skullMat)
  stem.position.y = 0.46
  const tip = new Mesh(new SphereGeometry(0.085, 14, 10), eyeMat)
  tip.position.y = 0.62
  botHead.add(skull, stem, tip)
  botHead.position.y = 0.78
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
    const foe = xmas ? glassTone(cssColor('--xmas-red')) : ink.clone().lerp(new Color(d ? '#000000' : '#ffffff'), 0.35)
    slabMat.color.set(d ? '#26262c' : '#ffffff')
    wallMat.attenuationColor.copy(tint).lerp(new Color('#ffffff'), 0.7)
    wallMat.attenuationDistance = 2.2
    wallMat.userData.plain = 0.45
    for (const [m, c] of [[meMat, tint], [botMat, foe]]) {
      m.color.copy(c)
      m.attenuationColor.copy(c)
      m.emissive = c.clone()
      m.emissiveIntensity = d ? 0.25 : 0.04
      m.userData.core.value = xmas ? 0.9 : 0.6
    }
    knobMat.color.copy(tint)
    skullMat.color.set(d ? '#3a3944' : '#1d1c22')
    puckMat.color.copy(ink)
    trailMat.color.copy(tint)
    bitMat.color.copy(tint)
    bitMat.emissive = tint.clone()
    bitMat.emissiveIntensity = 0.3
    goalMats[0].color.copy(foe)
    goalMats[1].color.copy(tint)
    for (const m of goalMats) (m.emissive = m.color.clone()), (m.emissiveIntensity = 0.35)
    groundMat.opacity = d ? 0.6 : 0.2
    stage.hemi.intensity = d ? 0.5 : 0.9
    sun.intensity = d ? 2.4 : 2.1
    topMat.map?.dispose()
    topMat.map = drawTexture(1024, (c, s) => {
      const line = d ? 'rgba(255,255,255,0.16)' : 'rgba(50,38,90,0.16)'
      const ux = s / (TW * 2) // 長寬不同，圓要各自換算
      const uz = s / (TL * 2)
      c.strokeStyle = line
      const ell = (x, z, r, fill) => {
        c.beginPath()
        c.ellipse(x * ux + s / 2, z * uz + s / 2, r * ux, r * uz, 0, 0, Math.PI * 2)
        if (fill) (c.fillStyle = line), c.fill()
        else (c.lineWidth = 7), c.stroke()
      }
      c.fillStyle = line
      c.fillRect(0, s / 2 - 0.05 * uz, s, 0.1 * uz)
      ell(0, 0, 1.7)
      ell(0, 0, 0.16, true)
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
  }

  // 手指／滑鼠的位置 → 桌面上的位置
  const ray = new Raycaster()
  const plane = new Plane(new Vector3(0, 1, 0), -0.3)
  const ndc = new Vector2()
  const hitAt = new Vector3()
  function toTable(clientX, clientY) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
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
    // 過了球門線就往下掉
    const out = Math.abs(p.z) - TL - 0.1
    puck.position.set(p.x, 0.15 - (out > 0 ? out * 0.7 : 0), p.z)
    puck.scale.setScalar(damp(puck.scale.x, g.wait > 0.5 ? 0.6 : 1, 12, dt))
    trailT += dt
    if (trailT > 0.014) {
      trailT = 0
      path.unshift(path.pop().set(p.x, 0.012, p.z))
    }
    const fast = clamp((Math.hypot(p.vx, p.vz) - 7) / 12, 0, 1)
    path.forEach((q, i) => {
      const s = reduced || g.wait > 0 ? 0 : fast * (1 - i / TRAIL)
      trail.setMatrixAt(i, m4.makeScale(s, 1, s).setPosition(q.x, 0.012 + i * 0.0004, q.z))
    })
    trail.instanceMatrix.needsUpdate = true

    me.position.set(g.me.x, 0.02, g.me.z)
    bot.position.set(g.ai.x, 0.02, g.ai.z)
    // 往移動的方向歪一點點
    for (const [o, m] of [[me, g.me], [botHead, g.ai]]) {
      o.rotation.x = damp(o.rotation.x, reduced ? 0 : clamp(m.vz * 0.012, -0.2, 0.2), 12, dt)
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
    botHead.position.y = 0.78 + (reduced ? 0 : Math.sin(now / 420) * 0.03 + Math.max(0, mood) * Math.abs(Math.sin(now / 90)) * 0.25)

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

  return { render, setColors, toTable, dispose: stage.dispose }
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
