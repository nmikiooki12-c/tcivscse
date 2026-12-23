// 404 打磚塊的 3D 畫面（規則在 NotFoundView.vue，這裡只負責畫）。
// 座標跟畫布一樣用像素：相機剛好退到 z = 0 那面等於畫布大小，所以球碰到哪裡、看起來就在哪裡。
// 敲掉的磚塊會真的飛出去、一邊轉一邊掉；旁邊的磚塊會被震一下。滑鼠移動時整面字會跟著轉一點，看得到側面。
import {
  CapsuleGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  Quaternion,
  ShadowMaterial,
  SphereGeometry,
  Euler,
  Vector3
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStage, cssColor, damp, easeOutBack, glassMaterial, glassTone, isDark, pageColor, seeThrough } from './stage3d'

const TRAIL = 14

export function createBricks3D(canvas, { count, xmas = false }) {
  const stage = createStage(canvas, { fov: 30, shadow: 400, shadowSize: 1024 })
  const { scene, camera, sun } = stage
  sun.shadow.bias = -0.002
  sun.shadow.normalBias = 1

  // 一塊一塊有顏色的厚玻璃：看得到後面的影子被折過去
  const mat = glassMaterial({ thickness: 0.9, ior: 1.42, roughness: 0.05, core: 0.42, edge: 1.1, glow: 0.55 })
  const bricks = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 5, 0.24), mat, count)
  bricks.castShadow = bricks.receiveShadow = true
  bricks.frustumCulled = false
  scene.add(bricks)
  const wall = new Mesh(new PlaneGeometry(1, 1), seeThrough(new ShadowMaterial({ opacity: 0.14 })))
  wall.renderOrder = -1
  wall.receiveShadow = true
  scene.add(wall)
  const ballMat = new MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 })
  const ball = new Mesh(new SphereGeometry(1, 28, 20), ballMat)
  ball.castShadow = true
  scene.add(ball)
  const trailMat = new MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false })
  const trail = new InstancedMesh(new SphereGeometry(1, 12, 8), trailMat, TRAIL)
  trail.frustumCulled = false
  scene.add(trail)
  const trailPts = []
  const barMat = glassMaterial({ thickness: 0.8, ior: 1.42, core: 0.5, edge: 1.1, glow: 0.5 })
  let bar = null

  const body = Array.from({ length: count }, () => ({
    fly: false, p: new Vector3(), v: new Vector3(), q: new Quaternion(), spin: new Vector3(), life: 0, z: 0, vz: 0, from: 0
  }))
  let W = 0
  let H = 0
  let size = 0
  let born = -1e9 // 磚塊飛進來的開始時間
  let ripple = 0 // 換成 3D 的那一刻，一道波從左邊掃過去

  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas.parentElement ?? canvas)
    const tint = xmas ? glassTone(cssColor('--brand')) : cssColor('--brand')
    const ink = cssColor('--ink')
    const pair = xmas ? [glassTone(cssColor('--xmas-pine')), glassTone(cssColor('--xmas-red'))] : null
    for (let i = 0; i < count; i++) bricks.setColorAt(i, pair ? pair[body[i].col >= 6 && body[i].col <= 10 ? 1 : 0] : tint)
    if (bricks.instanceColor) bricks.instanceColor.needsUpdate = true
    // 玻璃磚是紫色的，球換成墨色才看得清楚
    ballMat.color.copy(ink)
    trailMat.color.copy(ink)
    barMat.color.copy(tint)
    mat.userData.core.value = barMat.userData.core.value = xmas ? 0.92 : 0.46
    if (!xmas) mat.emissive = tint.clone() // 聖誕版有紅有綠，不能都發同一種光
    mat.emissiveIntensity = barMat.emissiveIntensity = d ? 0.25 : 0.04
    barMat.emissive = tint.clone()
    wall.material.opacity = d ? 0.45 : 0.14
    sun.intensity = d ? 2 : 2.4
    stage.hemi.intensity = d ? 0.5 : 0.9
  }

  /** 版面變了（視窗大小）：list 是磚塊 [{ c, r }] */
  function layout(o) {
    ;({ W, H, size } = o)
    stage.resize()
    const list = o.bricks
    list.forEach((b, i) => {
      body[i].col = b.c
      body[i].home = new Vector3(o.ox + (b.c + 0.5) * size - W / 2, H / 2 - (o.oy + (b.r + 0.5) * size), 0)
    })
    wall.scale.set(W * 2, H * 2, 1)
    wall.position.z = -size * 1.5
    if (bar) scene.remove(bar), bar.geometry.dispose()
    const r = Math.max(4, size * 0.2)
    bar = new Mesh(new CapsuleGeometry(r, Math.max(1, o.paddleW - r * 2), 8, 20), barMat)
    bar.rotation.z = Math.PI / 2
    bar.castShadow = true
    scene.add(bar)
    const reach = Math.max(size * 10, H * 0.7)
    sun.position.set(-reach * 0.5, reach * 0.9, reach * 1.3)
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 5 })
    sun.shadow.camera.updateProjectionMatrix()
    setColors()
  }

  /** 敲掉第 i 塊；vx、vy 是球撞上去的方向（畫布座標） */
  function knock(i, vx, vy) {
    const b = body[i]
    const s = Math.hypot(vx, vy) || 1
    b.fly = true
    b.life = 1.7
    b.p.copy(b.home)
    b.p.z += b.z
    b.v.set((vx / s) * size * 9 + (Math.random() - 0.5) * size * 7, (-vy / s) * size * 6 + size * 8, size * (10 + Math.random() * 12))
    b.q.identity()
    b.spin.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 9)
    // 旁邊的磚塊被震到
    body.forEach((o) => {
      if (o.fly || o === b) return
      const d = o.home.distanceTo(b.home) / size
      if (d < 3.2) o.vz -= (size * 16) / (d * d + 0.4)
    })
  }
  /** 全部重來：磚塊從前面飛回原位 */
  function rebuild() {
    born = performance.now()
    for (const b of body) (b.fly = false), (b.life = 0), (b.z = 0), (b.vz = 0), (b.from = Math.random())
    trailPts.length = 0
  }

  const m4 = new Matrix4()
  const q = new Quaternion()
  const dq = new Quaternion()
  const eu = new Euler()
  const pos = new Vector3()
  const scl = new Vector3()
  const still = new Quaternion()
  let last = 0
  let cx = 0
  let cy = 0

  /** v = { now, ball: { x, y, r, stuck } | null, paddle: { x, y }, pointer: { x, y }（-1～1）, cleared } */
  function render(v) {
    const { now } = v
    if (!ripple) ripple = now
    const ms = last ? now - last : 16
    last = now
    const dt = Math.min(0.04, ms / 1000)
    stage.pace(ms)
    const side = size * 0.92
    body.forEach((b, i) => {
      if (!b.home) return
      if (b.fly) {
        if (b.life > 0) {
          b.life -= dt
          b.v.y -= size * 62 * dt
          b.p.addScaledVector(b.v, dt)
          dq.setFromEuler(eu.set(b.spin.x * dt, b.spin.y * dt, b.spin.z * dt))
          b.q.premultiply(dq)
        }
        const s = side * clamp(b.life / 0.45, 0, 1)
        m4.compose(b.p, b.q, scl.setScalar(Math.max(0.0001, s)))
      } else {
        b.vz += (-b.z * 190 - b.vz * 13) * dt
        b.z += b.vz * dt
        const wave = (now - ripple) / 1000 - 0.15 - b.col * 0.035
        const lift = wave > 0 && wave < 0.5 ? Math.sin((wave / 0.5) * Math.PI) * size * 0.9 : 0
        pos.copy(b.home)
        pos.z += b.z + lift
        q.copy(still)
        const t = clamp((now - born - b.col * 26 - b.from * 160) / 620, 0, 1)
        if (t < 1) {
          const e = 1 - easeOutBack(t)
          pos.y += e * size * 7
          pos.z += e * size * 16
          q.setFromEuler(eu.set(e * 2.2, e * 1.6, 0))
        }
        m4.compose(pos, q, scl.setScalar(t <= 0 ? 0.0001 : side))
      }
      bricks.setMatrixAt(i, m4)
    })
    bricks.instanceMatrix.needsUpdate = true

    const show = !v.cleared && !!v.ball
    ball.visible = trail.visible = show
    if (bar) bar.visible = show
    if (show) {
      const bx = v.ball.x - W / 2
      const by = H / 2 - v.ball.y
      ball.position.set(bx, by, 0)
      ball.scale.setScalar(v.ball.r)
      bar.position.set(v.paddle.x - W / 2, H / 2 - v.paddle.y, 0)
      trailPts.unshift({ x: bx, y: by })
      if (v.ball.stuck) trailPts.length = 1
      trailPts.length = Math.min(trailPts.length, TRAIL)
      for (let i = 0; i < TRAIL; i++) {
        const p = trailPts[i]
        const s = p && i > 0 ? v.ball.r * (1 - i / TRAIL) : 0.0001
        m4.makeScale(s, s, s).setPosition(p?.x ?? 0, p?.y ?? 0, -v.ball.r)
        trail.setMatrixAt(i, m4)
      }
      trail.instanceMatrix.needsUpdate = true
    }

    // 相機：跟著滑鼠（手機是擋板的位置）左右繞一點
    const d = H / 2 / Math.tan((camera.fov * Math.PI) / 360)
    cx = damp(cx, v.pointer.x, 4, dt)
    cy = damp(cy, v.pointer.y, 4, dt)
    const ax = cx * 0.2 + Math.sin(now / 2600) * 0.05
    const ay = -cy * 0.1 + 0.08
    camera.position.set(Math.sin(ax) * d, Math.sin(ay) * d, Math.cos(ax) * Math.cos(ay) * d)
    camera.lookAt(0, 0, 0)
    stage.render()
  }

  return { layout, render, knock, rebuild, setColors, dispose: stage.dispose }
}
