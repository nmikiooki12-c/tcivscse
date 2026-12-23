// 疊大樓的 3D 畫面（規則在 games/towerLogic.js，操作在 TowerGame.vue，這裡只負責畫）。
// 一層樓 = 一塊有顏色的玻璃，裡面看得到樓板和中間的電梯井；切掉的那塊會真的掉下去。跟貪吃蛇同一套玻璃、燈光和底板。
import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStageOrFlat, cssColor, damp, drawTexture, fitDistance, glassMaterial, glassTone, isDark, pageColor, rimGeometry, seeThrough, slabGeometry } from './stage3d'
import { FLOOR_H, floorsOf, offsetAt } from '../games/towerLogic'

const S = 1 / 20 // 規則裡的 20 = 畫面的 1
const FH = FLOOR_H * S
const TONES = 10 // 顏色一路往上慢慢深淺起伏
const KEEP = 26 // 只畫最上面這麼多層（結束時才全部畫出來）

export function createTower3D(canvas, { reduced = false, xmas = false } = {}) {
  const stage = createStageOrFlat(canvas, { fov: 26, shadow: 11, shadowSize: 1024 })
  const { scene, camera, sun } = stage

  // ---------- 底板：跟貪吃蛇的棋盤一樣，一塊白板圍一圈玻璃 ----------
  const base = new Group()
  const slabMat = new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 })
  const plinth = new Mesh(slabGeometry(9, 9, 0.8, 1.5), slabMat)
  plinth.receiveShadow = true
  const rimMat = glassMaterial({ thickness: 0.9, ior: 1.5 })
  const rim = new Mesh(rimGeometry(9, 9, 0.45, 0.5, 1.5, 0.16), rimMat)
  const groundTex = drawTexture(256, (c, s) => {
    c.filter = 'blur(13px)'
    c.fillStyle = '#000'
    c.beginPath()
    c.roundRect(s * 0.16, s * 0.16, s * 0.68, s * 0.68, s * 0.1)
    c.fill()
  })
  const groundMat = seeThrough(new MeshBasicMaterial({ map: groundTex }))
  const ground = new Mesh(new PlaneGeometry(14, 14), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0.3, -1.2, 0.5)
  ground.renderOrder = -1
  plinth.userData.layer = 1
  rim.userData.layer = 2
  ground.userData.layer = 0
  base.add(plinth, rim, ground)
  scene.add(base)

  // ---------- 材質 ----------
  const shells = Array.from({ length: TONES }, () => glassMaterial({ thickness: 0.8, ior: 1.36, core: 0.42, edge: 1.2, glow: 0.5 }))
  const nowMat = glassMaterial({ thickness: 0.8, ior: 1.36, core: 0.7, edge: 1, glow: 0.8 }) // 正在移動的那塊最濃
  const plateMat = new MeshStandardMaterial({ roughness: 0.5 })
  const coreMat = new MeshStandardMaterial({ roughness: 0.6 })
  plateMat.userData.flatHide = coreMat.userData.flatHide = true // 沒有 WebGL 時玻璃不透明，裡面不用畫
  const box = new BoxGeometry(1, 1, 1)

  /** 一層樓。w、d 是規則裡的大小 */
  function floorMesh(slab, mat, level) {
    const w = Math.max(0.06, slab.w * S)
    const d = Math.max(0.06, slab.d * S)
    const g = new Group()
    const r = Math.min(0.16, w / 2.2, d / 2.2)
    const shell = new Mesh(new RoundedBoxGeometry(w, FH - 0.07, d, stage.lite ? 1 : 4, r), mat)
    shell.position.y = FH / 2
    shell.castShadow = shell.receiveShadow = true
    const plate = new Mesh(box, plateMat)
    plate.scale.set(w * 0.9, 0.09, d * 0.9)
    plate.position.y = 0.2
    const core = new Mesh(box, coreMat)
    core.scale.set(w * 0.34, FH - 0.36, d * 0.34)
    core.position.y = FH / 2
    g.add(shell, plate, core)
    g.children.forEach((o) => (o.userData.layer = 10 + level)) // 沒有 WebGL 時：由下往上畫
    g.position.set(slab.x * S, 0, slab.z * S)
    g.userData.shell = shell
    return g
  }
  function drop(g) {
    scene.remove(g)
    g.userData.shell.geometry.dispose()
  }

  // ---------- 完美的時候：一圈光從那一層往外散 ----------
  const rings = []
  function ring(slab, level, power) {
    const m = new Mesh(rimGeometry(1, 1, 0.03, 0.05, 0.08, 0.012), new MeshStandardMaterial({ transparent: true, depthWrite: false, color: brand, emissive: brand, emissiveIntensity: 0.5 }))
    m.position.set(slab.x * S, level * FH, slab.z * S)
    m.userData.layer = 11 + level
    scene.add(m)
    rings.push({ m, age: 0, w: slab.w * S, d: slab.d * S, power })
  }

  // 最高紀錄：一圈細玻璃框套在那個高度，看得到還差多少
  const markMat = new MeshStandardMaterial({ transparent: true, opacity: 0.75, depthWrite: false })
  const mark = new Mesh(rimGeometry(6.6, 6.6, 0.09, 0.09, 0.9, 0.03), markMat)
  mark.visible = false
  scene.add(mark)

  const brand = new Color()
  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    brand.copy(cssColor('--brand'))
    const tint = xmas ? glassTone(brand.clone()) : brand.clone()
    shells.forEach((m, i) => {
      const wave = 0.5 - 0.5 * Math.cos((i / TONES) * Math.PI * 2)
      m.color.copy(tint).lerp(new Color('#ffffff'), 0.18 + wave * 0.5)
      m.attenuationColor.copy(m.color)
      m.userData.core.value = xmas ? 0.8 : 0.45
      m.emissive = brand.clone()
      m.emissiveIntensity = d ? 0.2 : 0.03
    })
    nowMat.color.copy(xmas ? glassTone(cssColor('--xmas-red')) : tint)
    nowMat.attenuationColor.copy(nowMat.color)
    nowMat.emissive = nowMat.color.clone()
    nowMat.emissiveIntensity = d ? 0.4 : 0.12
    plateMat.color.set(d ? '#d9d6e6' : '#ffffff')
    coreMat.color.copy(cssColor('--ink')).lerp(new Color(d ? '#000000' : '#ffffff'), d ? 0.35 : 0.25)
    slabMat.color.set(d ? '#26262c' : '#ffffff')
    rimMat.attenuationColor.copy(tint).lerp(new Color('#ffffff'), 0.7)
    rimMat.attenuationDistance = 2.2
    rimMat.userData.plain = 0.45
    markMat.color.copy(cssColor('--ink-3'))
    groundMat.opacity = d ? 0.6 : 0.2
    stage.hemi.intensity = d ? 0.55 : 0.9
    sun.intensity = d ? 2.4 : 2.1
  }
  setColors()

  // ---------- 狀態 ----------
  let floors = [] // 每一層的 Group（index = 第幾層，0 是地基）
  let falling = []
  let mover = null
  let moverKey = ''
  let whole = 0
  let topY = 0
  let kick = 0
  let spin = 0

  function reset() {
    floors.forEach(drop)
    falling.forEach((f) => drop(f.g))
    if (mover) drop(mover)
    floors = []
    falling = []
    mover = null
    moverKey = ''
  }
  function sync(game) {
    while (floors.length < game.slabs.length) {
      const n = floors.length
      const g = floorMesh(game.slabs[n], shells[n % TONES], n)
      g.position.y = n * FH
      scene.add(g)
      floors.push(g)
    }
  }
  /** 放下之後的反應：hit 是 towerLogic 的 drop() 回傳的東西 */
  function react(game, hit) {
    sync(game)
    if (hit.piece) {
      const g = floorMesh(hit.piece, nowMat, hit.level)
      g.position.y = hit.level * FH
      scene.add(g)
      const v = new Vector3()
      v[hit.axis] = hit.dir * (hit.type === 'miss' ? 2.2 : 3)
      falling.push({ g, v, w: new Vector3(hit.axis === 'z' ? hit.dir * 2.2 : 0, 0, hit.axis === 'x' ? -hit.dir * 2.2 : 0), age: 0 })
    }
    if (hit.slab) {
      floors[hit.level].userData.born = performance.now()
      if (hit.type === 'perfect' && !reduced) ring(hit.slab, hit.level, Math.min(1, hit.combo / 6))
    }
    kick = hit.type === 'perfect' ? 0.25 : hit.type === 'miss' ? 1 : 0.6
  }

  // ---------- 相機 ----------
  const dir = new Vector3()
  const target = new Vector3()
  const look = new Vector3(0, 2, 0)
  let dist = 40
  const dirOf = (az, el) => dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  const box8 = (x, y0, y1) => {
    const p = []
    for (const a of [-x, x]) for (const b of [-x, x]) for (const y of [y0, y1]) p.push(new Vector3(a, y, b))
    return p
  }

  /** v = { game, playing（在玩或示範）, over, best, alpha, inset }；alpha 是還不滿一格的時間 */
  function render(dt, now, v) {
    stage.resize()
    stage.pace(dt * 1000)
    const { game } = v
    sync(game)
    const n = floorsOf(game)

    // 正在移動的樓板
    const key = `${n}-${game.cur.axis}`
    if (moverKey !== key || game.over) {
      if (mover) drop(mover)
      mover = null
      moverKey = key
      if (!game.over) {
        mover = floorMesh({ x: 0, z: 0, w: game.cur.w, d: game.cur.d }, nowMat, n + 1)
        scene.add(mover)
      }
    }
    if (mover) {
      const top = game.slabs[n]
      const off = offsetAt(game, game.cur.t + v.alpha)
      const { axis } = game.cur
      mover.position.set((top.x + (axis === 'x' ? off : 0)) * S, (n + 1) * FH + 0.02, (top.z + (axis === 'z' ? off : 0)) * S)
    }

    // 剛放下的那層壓一下再彈回來
    floors.forEach((g, i) => {
      g.visible = v.over || i > n - KEEP
      const age = (now - (g.userData.born ?? -1e9)) / 1000
      g.scale.y = reduced || age > 0.4 ? 1 : 1 - Math.sin(Math.min(1, age / 0.4) * Math.PI) * 0.14 * (1 - age / 0.4)
    })
    falling = falling.filter((f) => {
      f.age += dt
      f.v.y -= 26 * dt
      f.g.position.addScaledVector(f.v, dt)
      f.g.rotation.x += f.w.x * dt
      f.g.rotation.z += f.w.z * dt
      if (f.age < 1.8) return true
      drop(f.g)
      return false
    })
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]
      r.age += dt
      const k = clamp(r.age / 0.6, 0, 1)
      const grow = (1 - (1 - k) ** 3) * (0.7 + r.power * 1.6)
      r.m.scale.set(r.w + grow * 2, 1 + r.power * 2, r.d + grow * 2)
      r.m.material.opacity = 0.9 * (1 - k)
      if (k >= 1) {
        scene.remove(r.m)
        r.m.geometry.dispose()
        r.m.material.dispose()
        rings.splice(i, 1)
      }
    }
    mark.visible = v.best > 3 && (v.over || Math.abs(v.best - n) < 14)
    mark.position.y = (v.best + 1) * FH

    // 相機：玩的時候跟著樓頂往上；結束後退到整棟都看得到，慢慢轉
    whole = reduced ? +v.over : damp(whole, v.over ? 1 : 0, 2.4, dt)
    topY = damp(topY, (n + 1) * FH, reduced ? 60 : 5, dt)
    spin = v.over && !reduced ? spin + dt * 0.16 : damp(spin, 0, 6, dt)
    const az = Math.PI / 4 + spin
    const el = 0.5 - whole * 0.2
    dirOf(az, el)
    // 上面留給分數、下面留給說明卡
    const near = fitDistance(camera, dir, box8(4.6, -FH * 4.6, FH * 2.4), target.set(0, 0, 0), 0.96)
    const far = fitDistance(camera, dir, [...box8(4.2, -0.6, 0), ...box8(2.6, 0, (n + 1) * FH)], target.set(0, ((n + 1) * FH) / 2, 0), 0.8)
    const y = topY - FH * 1.1
    kick = damp(kick, 0, 9, dt)
    look.set(0, y + (((n + 1) * FH) / 2 - y) * whole - (reduced ? 0 : kick * 0.16), 0)
    dist = near + (far - near) * whole
    camera.position.copy(look).addScaledVector(dir, dist)
    camera.lookAt(look)
    sun.position.set(-5, topY + 14, 7)
    sun.target.position.set(0, topY - 3, 0)
    stage.render()
  }

  return { render, react, reset, setColors, dispose: stage.dispose }
}
