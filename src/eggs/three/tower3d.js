// 疊大樓的 3D 畫面（規則在 games/towerLogic.js，操作在 TowerGame.vue，這裡只負責畫）。
// 一層樓 = 一塊乾淨的淡色玻璃，只有正在移動的那塊是主色；放下後停在原地，顏色慢慢退成大樓的顏色。
// 切掉的那塊往外滑、往下掉、淡掉（落下的感覺照 qnianjun 在 PR #61 的版本）。玻璃、燈光和底板跟貪吃蛇同一套。
import { Color, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStageOrFlat, cssColor, damp, drawTexture, fitDistance, glassMaterial, glassTone, isDark, pageColor, softRim, seeThrough, softSlab, screenSpot } from './stage3d'
import { FLOOR_H, floorsOf, offsetAt } from '../games/towerLogic'

const S = 1 / 20 // 規則裡的 20 = 畫面的 1
const FH = FLOOR_H * S
const TONES = 13 // 顏色一路往上慢慢深淺起伏
const COOL = 420 // 放下後幾毫秒退成大樓的顏色
const FADE = 1.1 // 切掉的那塊幾秒淡掉
const G = 1500 * S
const KEEP = 26 // 只畫最上面這麼多層（結束時才全部畫出來）

export function createTower3D(canvas, { reduced = false, xmas = false } = {}) {
  const stage = createStageOrFlat(canvas, { fov: 26, shadow: 11, shadowSize: 1024 })
  const { scene, camera, sun } = stage

  // ---------- 底板：跟貪吃蛇的棋盤一樣，一塊白板圍一圈玻璃 ----------
  const base = new Group()
  const slabMat = new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 })
  const plinth = new Mesh(softSlab(9, 9, 0.8, 1.5), slabMat)
  plinth.receiveShadow = true
  const rimMat = glassMaterial({ thickness: 0.9, ior: 1.5 })
  const rim = new Mesh(softRim(9, 9, 0.45, 0.5, 1.5, 0.16), rimMat)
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
  const glass = () => glassMaterial({ thickness: 0.8, ior: 1.34, core: 0.5, edge: 1.1, glow: 0.5 })
  const shells = Array.from({ length: TONES }, glass)
  const nowMat = glass() // 正在移動的那塊
  const cooling = Array.from({ length: 3 }, glass) // 剛放下、正在退色的那幾層輪流用
  let coolAt = 0
  const paint = (m, from, to = from, k = 0) => {
    m.color.copy(from.color).lerp(to.color, k)
    m.attenuationColor.copy(m.color)
    m.emissive.copy(from.emissive).lerp(to.emissive, k)
    m.emissiveIntensity = from.emissiveIntensity + (to.emissiveIntensity - from.emissiveIntensity) * k
    m.userData.core.value = from.userData.core.value + (to.userData.core.value - from.userData.core.value) * k
  }

  /** 一層樓。w、d 是規則裡的大小 */
  function floorMesh(slab, mat, level) {
    const w = Math.max(0.06, slab.w * S)
    const d = Math.max(0.06, slab.d * S)
    const r = Math.min(0.2, w / 2.2, d / 2.2)
    const g = new Mesh(new RoundedBoxGeometry(w, FH - 0.05, d, stage.lite ? 1 : 5, r), mat)
    g.castShadow = g.receiveShadow = true
    g.userData.w = (w + d) / 2
    g.userData.layer = 10 + level // 沒有 WebGL 時：由下往上畫
    g.position.set(slab.x * S, 0, slab.z * S)
    return g
  }
  const yOf = (level) => (level + 0.5) * FH
  function drop(g) {
    scene.remove(g)
    g.geometry.dispose()
  }

  // ---------- 完美的時候：一圈光從那一層往外散 ----------
  const rings = []
  function ring(slab, level, power) {
    const m = new Mesh(softRim(1, 1, 0.012, 0.04, 0.05, 0.004), new MeshStandardMaterial({ transparent: true, depthWrite: false, color: brand, emissive: brand, emissiveIntensity: 0.5 }))
    m.position.set(slab.x * S, level * FH, slab.z * S)
    m.userData.layer = 11 + level
    scene.add(m)
    rings.push({ m, age: 0, w: slab.w * S, d: slab.d * S, power })
  }

  const brand = new Color()
  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    brand.copy(cssColor('--brand'))
    const tint = xmas ? glassTone(brand.clone()) : brand.clone()
    const white = new Color('#ffffff')
    shells.forEach((m, i) => {
      const wave = 0.5 - 0.5 * Math.cos((i / TONES) * Math.PI * 2)
      m.color.copy(tint).lerp(white, 0.86 - wave * 0.3)
      m.attenuationColor.copy(m.color)
      m.userData.core.value = 0.7
      m.emissive.copy(m.color)
      m.emissiveIntensity = d ? 0.16 : 0
    })
    nowMat.color.copy(tint).lerp(white, xmas ? 0 : 0.3)
    nowMat.attenuationColor.copy(nowMat.color)
    nowMat.userData.core.value = xmas ? 0.92 : 0.62
    nowMat.emissive.copy(tint)
    nowMat.emissiveIntensity = d ? 0.3 : 0.05
    slabMat.color.set(d ? '#26262c' : '#ffffff')
    rimMat.attenuationColor.copy(tint).lerp(new Color('#ffffff'), 0.7)
    rimMat.attenuationDistance = 2.2
    rimMat.userData.plain = 0.45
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
  let shake = 0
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
      g.position.y = yOf(n)
      scene.add(g)
      floors.push(g)
    }
  }
  /** 放下之後的反應：hit 是 towerLogic 的 drop() 回傳的東西 */
  function react(game, hit) {
    sync(game)
    if (hit.piece) {
      const mat = glass()
      paint(mat, nowMat, shells[hit.level % TONES], 0.15)
      mat.transparent = true
      const g = floorMesh(hit.piece, mat, hit.level)
      if (hit.dir < 0) g.userData.layer = 5 // 沒有 WebGL 時：往後掉的畫在大樓後面
      scene.add(g)
      falling.push({ g, axis: hit.axis, from: g.position[hit.axis], y: yOf(hit.level), dir: hit.dir, age: 0 })
    }
    if (hit.slab) {
      const g = floors[hit.level]
      if (!reduced) {
        const mat = cooling[coolAt++ % cooling.length]
        floors.forEach((o, i) => o.material === mat && (o.material = shells[i % TONES]))
        paint(mat, nowMat)
        g.material = mat
        g.userData.born = performance.now()
      }
      if (hit.type === 'perfect' && !reduced) ring(hit.slab, hit.level, hit.combo >= 3 ? 1.7 : 0.9)
    }
    if (hit.type === 'cut' && !reduced) shake = 1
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

  /** v = { game, playing（在玩或示範）, over, alpha }；alpha 是還不滿一格的時間 */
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
      mover.visible = !v.away
      const top = game.slabs[n]
      const off = offsetAt(game, game.cur.t + v.alpha)
      const { axis } = game.cur
      mover.position.set((top.x + (axis === 'x' ? off : 0)) * S, yOf(n + 1), (top.z + (axis === 'z' ? off : 0)) * S)
    }

    // 剛放下的那層：停在原地，顏色從主色退成大樓的顏色
    floors.forEach((g, i) => {
      g.visible = v.over || i > n - KEEP
      if (!cooling.includes(g.material)) return
      const k = (now - g.userData.born) / COOL
      if (k >= 1) g.material = shells[i % TONES]
      else paint(g.material, nowMat, shells[i % TONES], Math.max(0, k))
    })
    // 切掉的那塊：不翻滾，往外滑、往下掉，一路淡掉
    falling = falling.filter((f) => {
      f.age += dt
      f.g.position[f.axis] = f.from + f.dir * f.age * 46 * S
      f.g.position.y = f.y - (G * f.age * f.age) / 2
      f.g.material.opacity = f.g.material.userData.flat = clamp(1 - f.age / FADE, 0, 1)
      if (f.age < FADE) return true
      drop(f.g)
      f.g.material.dispose()
      return false
    })
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]
      r.age += dt
      const k = clamp(r.age / 0.56, 0, 1)
      const grow = (1 - (1 - k) ** 3) * r.power
      r.m.scale.set(r.w + grow * 2, 1, r.d + grow * 2)
      r.m.material.opacity = 0.9 * (1 - k)
      if (k >= 1) {
        scene.remove(r.m)
        r.m.geometry.dispose()
        r.m.material.dispose()
        rings.splice(i, 1)
      }
    }

    // 相機：玩的時候跟著樓頂往上；結束後退到整棟都看得到，慢慢轉
    whole = reduced ? +v.over : damp(whole, v.over ? 1 : 0, 2.4, dt)
    topY = damp(topY, (n + 1) * FH, reduced ? 60 : 8, dt)
    spin = v.over && !reduced ? spin + dt * 0.16 : damp(spin, 0, 6, dt)
    const az = Math.PI / 4 + spin
    const el = 0.5 - whole * 0.2
    dirOf(az, el)
    // 上面留給分數、下面留給說明卡
    const near = fitDistance(camera, dir, box8(4.6, -FH * 4.6, FH * 2.4), target.set(0, 0, 0), 0.96)
    const far = fitDistance(camera, dir, [...box8(4.2, -0.6, 0), ...box8(2.6, 0, (n + 1) * FH)], target.set(0, ((n + 1) * FH) / 2, 0), 0.8)
    const y = topY - FH * 1.1
    shake *= Math.exp(-14 * dt)
    look.set(0, y + (((n + 1) * FH) / 2 - y) * whole + Math.sin(now / 14) * shake * 0.05, 0)
    dist = near + (far - near) * whole
    camera.position.copy(look).addScaledVector(dir, dist)
    camera.lookAt(look)
    sun.position.set(-5, topY + 14, 7)
    sun.target.position.set(0, topY - 3, 0)
    stage.render()
  }

  // 45 度看過去，樓板的寬是對角線
  // 大小要自己記：RoundedBoxGeometry 的 parameters 一律是 1
  const spot = () => mover && screenSpot(camera, canvas, mover.position, mover.userData.w * 1.41, mover.userData.w * 0.72 + FH)

  return { render, react, reset, spot, setColors, dispose: stage.dispose }
}
