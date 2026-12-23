// 玻璃滾球的 3D 畫面（規則在 games/rollLogic.js，操作在 RollGame.vue）。
// 球是一顆彈珠：透明玻璃裡面有一片扭轉的彩帶，滾起來才看得出在轉。磚從前面浮上來、滾過去就掉下去。
// 整條路往遠處彎下去，像滾在一顆很大的球上；彎只是畫面，規則裡的路是直的。
import { BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, BoxGeometry, Quaternion, SphereGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStageOrFlat, cssColor, damp, glassMaterial, glassTone, isDark, pageColor, screenSpot } from './stage3d'
import { BLOCK, CELL, COLS, R, ROW, blockX, colX } from '../games/rollLogic'

const BACK = 4 // 球後面留幾列
const DROP = 0.0023 // 路往下彎多少
const SIDE = 0.0016 // 路往旁邊彎多少

export function createRoll3D(canvas, { reduced = false, xmas = false, gold = false } = {}) {
  const stage = createStageOrFlat(canvas, { fov: 46, shadow: 17, shadowSize: 1024 })
  const { scene, camera, sun } = stage
  const VIEW = stage.lite ? 24 : 36 // 前面看得到幾列
  const m4 = new Matrix4()
  const q = new Quaternion()
  const e = new Euler()
  const v3 = new Vector3()
  const one = new Vector3(1, 1, 1)
  const hidden = new Matrix4().makeScale(0, 0, 0)

  // ---------- 磚 ----------
  const N = (VIEW + BACK) * COLS
  const tileGeo = stage.lite ? new BoxGeometry(CELL - 0.1, 0.5, ROW - 0.1) : new RoundedBoxGeometry(CELL - 0.09, 0.5, ROW - 0.09, 3, 0.16)
  const tileMats = [0, 1, 2].map(() => new MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2 })) // 深淺兩種、彈跳板
  const tiles = tileMats.map((m) => {
    const t = new InstancedMesh(tileGeo, m, N)
    t.receiveShadow = true
    t.userData.layer = 1
    t.frustumCulled = false
    scene.add(t)
    return t
  })

  // ---------- 擋路的玻璃 ----------
  const blockMat = glassMaterial({ thickness: 0.9, ior: 1.36, core: 0.5, edge: 1.1, glow: 0.5 })
  const blocks = new InstancedMesh(new RoundedBoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d, stage.lite ? 1 : 5, 0.24), blockMat, 40)
  blocks.castShadow = true
  blocks.frustumCulled = false
  blocks.userData.layer = 4
  scene.add(blocks)

  // ---------- 珠子 ----------
  const gemMat = new MeshPhysicalMaterial({ roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 })
  const gems = new InstancedMesh(new SphereGeometry(0.3, stage.lite ? 8 : 20, stage.lite ? 6 : 16), gemMat, VIEW + BACK)
  gems.castShadow = true
  gems.frustumCulled = false
  gems.userData.layer = 4
  scene.add(gems)

  // ---------- 彈珠 ----------
  const ball = new Group()
  const spin = new Group()
  const shellMat = glassMaterial({ thickness: 0.7, ior: 1.3, core: 0.05, edge: 1.7, glow: 0.35 })
  shellMat.userData.flat = 0.35
  const shell = new Mesh(new SphereGeometry(R, stage.lite ? 18 : 48, stage.lite ? 12 : 32), shellMat)
  shell.castShadow = true
  shell.userData.layer = 4.2
  const swirlMats = [0, 1].map(() => new MeshStandardMaterial({ roughness: 0.3, side: DoubleSide }))
  swirlMats.forEach((m, i) => {
    const s = new Mesh(swirl(R * 0.82, (i * Math.PI) / 2, stage.lite ? 14 : 40), m)
    s.userData.layer = 4.1
    s.rotation.z = Math.PI / 2 // 彩帶橫著放，往前滾的時候一直在翻
    spin.add(s)
  })
  ball.add(spin, shell)
  scene.add(ball)

  // ---------- 碎片 ----------
  const BITS = 70
  const bitMat = new MeshPhysicalMaterial({ roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03 })
  const goodMat = bitMat.clone()
  const bits = [bitMat, goodMat].map((m) => {
    const b = new InstancedMesh(new RoundedBoxGeometry(0.26, 0.26, 0.26, 1, 0.07), m, BITS)
    b.frustumCulled = false
    b.castShadow = true
    b.userData.layer = 4.5
    scene.add(b)
    return { mesh: b, at: 0, list: Array.from({ length: BITS }, () => ({ x: 0, y: 0, s: 0, vx: 0, vy: 0, vs: 0, r: 0, life: 0 })) }
  })
  function burst(kind, x, y, s, n, power, vs = 0) {
    if (reduced) return
    const b = bits[kind]
    for (let i = 0; i < n; i++) {
      const o = b.list[b.at++ % BITS]
      o.x = x + (Math.random() - 0.5) * 1.2
      o.y = y + Math.random() * 0.9
      o.s = s
      o.vx = (Math.random() - 0.5) * 9 * power
      o.vy = (2 + Math.random() * 6) * power
      o.vs = vs * (0.7 + Math.random() * 0.6) + (Math.random() - 0.5) * 5 * power
      o.r = Math.random() * 6
      o.life = 0.55 + Math.random() * 0.45
    }
  }

  function setColors() {
    const d = isDark()
    const white = new Color('#ffffff')
    scene.background = pageColor(canvas)
    const brand = cssColor('--brand')
    const tint = xmas ? glassTone(brand.clone()) : brand.clone()
    const red = glassTone(cssColor(xmas ? '--xmas-red' : '--exam'))
    tileMats[0].color.copy(d ? new Color('#3a3a43') : white)
    tileMats[1].color.copy(d ? new Color('#30303a') : tint.clone().lerp(white, 0.78))
    tileMats[2].color.copy(brand).lerp(white, d ? 0 : 0.12)
    blockMat.color.copy(red).lerp(white, 0.18)
    blockMat.attenuationColor.copy(blockMat.color)
    blockMat.emissive.copy(red)
    blockMat.emissiveIntensity = d ? 0.3 : 0.05
    blockMat.userData.core.value = xmas ? 0.8 : 0.62
    gemMat.color.copy(xmas ? cssColor('--xmas-gold') : brand)
    shellMat.color.set('#ffffff')
    shellMat.attenuationColor.copy(tint).lerp(white, 0.55)
    shellMat.userData.plain = 0.3
    swirlMats[0].color.copy(brand)
    swirlMats[1].color.copy(xmas ? cssColor('--xmas-gold') : brand.clone().lerp(white, 0.55))
    // 十二顆彩蛋都找到的人：金色的彈珠
    if (gold) {
      const au = cssColor('--egg-gold', '#ecc25a')
      swirlMats[0].color.copy(au)
      swirlMats[1].color.copy(au).lerp(white, 0.6)
      shellMat.attenuationColor.copy(au).lerp(white, 0.35)
    }
    swirlMats.forEach((m) => m.emissive.copy(m.color))
    bitMat.color.copy(blockMat.color)
    goodMat.color.copy(gemMat.color)
    stage.hemi.intensity = d ? 0.6 : 0.95
    sun.intensity = d ? 2.4 : 2.1
  }
  setColors()

  let dist = 18
  let camX = 0
  let camY = 0
  let wide = 0
  let lift = 0 // 說明卡在的時候鏡頭往下看，球才不會被蓋住
  let bend = 0
  let shake = 0
  let lastS = 0
  let lastX = 0
  let gone = 0
  const axis = new Vector3()
  const turn = new Quaternion()

  /** 規則裡的位置 → 畫面上：ahead 是離球多遠 */
  function place(x, y, ahead, scale = one, twist = 0) {
    const f = Math.max(0, ahead)
    v3.set(x + bend * f * f * SIDE, y - f * f * DROP, -ahead)
    q.setFromEuler(e.set(Math.atan(-2 * f * DROP), -bend * Math.atan(2 * f * SIDE), twist))
    return m4.compose(v3, q, scale)
  }

  /** v = { g, idle } */
  function render(dt, now, v) {
    if (stage.resize()) dist = clamp(5.7 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect), 16, 25)
    stage.pace(dt * 1000)
    const { g } = v
    for (const ev of g.events) {
      if (ev.type === 'smash') burst(0, ev.x, 0.2, ev.row * ROW + 1, 14, 1.2, g.v * 0.7), (shake = Math.max(shake, 0.5))
      else if (ev.type === 'gem') burst(1, ev.x, 0.4, ev.row * ROW + 1, 4, 0.6, g.v * 0.8)
      else if (ev.type === 'land') burst(1, g.x, 0, g.s, 5, 0.5, g.v * 0.6)
      else if (ev.type === 'over') {
        shake = 1
        if (ev.why === 'crash') burst(0, g.x, 0.2, g.s, 22, 1.3), burst(1, g.x, 0.2, g.s, 16, 1.2)
      }
    }
    if (g.s < lastS) (lastS = g.s), (lastX = g.x), (gone = 0), spin.quaternion.identity()
    bend = reduced ? 0 : Math.sin(g.s / 95) * clamp(g.s / 60, 0, 1)

    // 磚
    const first = Math.floor(g.s / ROW) - BACK + 1
    const n = [0, 0, 0]
    let nb = 0
    let ng = 0
    for (let i = Math.max(0, first); i < first + VIEW + BACK; i++) {
      const row = g.rows[i]
      if (!row) break
      const ahead = (i + 0.5) * ROW - g.s
      // 遠的從下面浮上來，過去的掉下去
      const far = clamp((ahead - (VIEW - 9) * ROW) / (8 * ROW), 0, 1)
      const past = Math.max(0, -ahead - 1.6)
      const y = reduced ? 0 : -far * far * 9 - past * past * 0.5
      for (let c = 0; c < COLS; c++) {
        if (!(row.mask & (1 << c))) continue
        const k = row.pad ? 2 : (i + c) % 2
        tiles[k].setMatrixAt(n[k]++, place(colX(c), y - 0.25 - (reduced ? 0 : far * ((c * 7 + i * 3) % 5) * 0.5), ahead))
      }
      if (row.gem >= 0 && !(row.got && Math.abs(ahead) < 40 && ahead < 1.4)) {
        const up = row.high ? hop(g, i) : 0.62
        gems.setMatrixAt(ng++, place(colX(row.gem), y + up + (reduced ? 0 : Math.sin(now / 260 + i) * 0.06), ahead))
      }
      for (const b of row.blocks) if (!b.gone && nb < 40) blocks.setMatrixAt(nb++, place(blockX(b, ahead), y + BLOCK.h / 2 + 0.02, ahead))
    }
    tiles.forEach((t, k) => flush(t, n[k]))
    flush(blocks, nb)
    flush(gems, ng)

    // 球：滾多遠就轉多少
    const dx = g.x - lastX
    const ds = g.s - lastS
    lastX = g.x
    lastS = g.s
    const len = Math.hypot(dx, ds)
    if (len > 1e-5) spin.quaternion.premultiply(turn.setFromAxisAngle(axis.set(-ds / len, 0, -dx / len), len / R))
    const rush = g.rush > 0
    const size = 1 + (rush && !reduced ? 0.16 : 0)
    ball.scale.setScalar(damp(ball.scale.x, size, 10, dt))
    ball.position.set(g.x, g.y + R * ball.scale.x, 0)
    ball.visible = !g.over && !v.away
    const glow = rush ? 0.9 : (g.charge / 20) * 0.35 + (isDark() ? 0.15 : 0)
    swirlMats.forEach((m) => (m.emissiveIntensity = damp(m.emissiveIntensity, glow, 8, dt)))
    if (rush && !reduced && Math.random() < dt * 34) burst(1, g.x, 0.1, g.s - 0.6, 1, 0.45, g.v * 0.35)

    // 碎片
    for (const b of bits) {
      let c = 0
      for (const o of b.list) {
        if (o.life <= 0) continue
        o.life -= dt
        o.vy -= 24 * dt
        o.x += o.vx * dt
        o.y += o.vy * dt
        o.s += o.vs * dt
        const k = clamp(o.life / 0.3, 0, 1)
        b.mesh.setMatrixAt(c++, place(o.x, o.y, o.s - g.s, axis.set(k, k, k), o.r + o.life * 7))
      }
      flush(b.mesh, c)
    }

    // 相機：跟在後面，左右只跟一半；衝刺時視野拉開
    gone = g.over ? gone + dt : 0
    camX = damp(camX, g.x * 0.5, 7, dt)
    camY = damp(camY, Math.max(0, g.y) * 0.35, 8, dt)
    wide = damp(wide, rush && !reduced ? 1 : 0, 5, dt)
    const fov = 46 + wide * 9
    if (Math.abs(camera.fov - fov) > 0.05) (camera.fov = fov), camera.updateProjectionMatrix()
    shake = damp(shake, 0, 7, dt)
    const k = reduced ? 0 : shake * 0.22
    lift = reduced ? +v.idle : damp(lift, v.idle ? 1 : 0, 4, dt)
    const sway = v.idle && !reduced ? Math.sin(now / 2600) * 1.4 : 0
    camera.position.set(camX + sway + Math.sin(now / 21) * k, dist * 0.5 + camY + Math.cos(now / 17) * k, dist * 0.84)
    camera.lookAt(camX * 0.9 + bend * 1.2, camY, -dist * (0.42 - lift * 0.3))
    camera.rotateZ(reduced ? 0 : -g.vx * 0.0011)
    sun.position.set(-11, 17, -11)
    sun.target.position.set(0, 0, -9)
    stage.render()
  }
  /** 空中的珠子排成球飛過去的那條弧線 */
  function hop(g, i) {
    let a = i
    while (a > 0 && !g.rows[a].pad) a--
    const len = (g.rows[a].pad || 6) + 0.6
    const t = clamp((i + 0.5 - a) / len, 0, 1)
    const time = (len * ROW) / (g.v || 13)
    return 0.62 + (46 * time * time * t * (1 - t)) / 2
  }
  function flush(mesh, n) {
    for (let i = n; i < (mesh.userData.n ?? mesh.instanceMatrix.count); i++) mesh.setMatrixAt(i, hidden)
    mesh.userData.n = n
    mesh.instanceMatrix.needsUpdate = true
  }

  const spot = () => screenSpot(camera, canvas, ball.position, R * 2)

  return { render, spot, setColors, dispose: stage.dispose }
}

/** 彈珠裡扭轉的彩帶：中間寬、兩頭收尖 */
function swirl(r, start, n) {
  const pos = []
  const idx = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const y = (t * 2 - 1) * r
    const w = Math.sqrt(Math.max(0, r * r - y * y)) * 0.92
    const a = start + t * Math.PI * 1.5
    for (const s of [-1, 0, 1]) pos.push(Math.cos(a) * w * s, y, Math.sin(a) * w * s)
    if (i < n) for (const o of [0, 1]) idx.push(i * 3 + o, i * 3 + 3 + o, i * 3 + 1 + o, i * 3 + 1 + o, i * 3 + 3 + o, i * 3 + 4 + o)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
