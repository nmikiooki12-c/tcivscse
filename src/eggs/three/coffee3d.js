// 倒咖啡的 3D 畫面（規則在 games/coffeeLogic.js，操作在 CoffeeGame.vue）。
// 玻璃杯、玻璃茶壺（就是 HTTP 418 的那支茶壺）；杯子外面那圈線是要倒到的高度。跟貪吃蛇同一套玻璃和燈光。
import { Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three'
import { TeapotGeometry } from 'three/examples/jsm/geometries/TeapotGeometry.js'
import { clamp, createStageOrFlat, cssColor, damp, drawTexture, easeOutBack, fitDistance, glassMaterial, glassTone, isDark, pageColor, rimGeometry, seeThrough, slabGeometry } from './stage3d'

const WALL = 0.1 // 杯子多厚
const FLOOR = 0.22 // 杯底多厚
const RINGS = 26
const TIP = new Vector3(-0.15, 5.55, 0) // 壺嘴的位置
const POT = 1.55

export function createCoffee3D(canvas, { reduced = false, xmas = false } = {}) {
  const stage = createStageOrFlat(canvas, { fov: 26, shadow: 7, shadowSize: 1024 })
  const { scene, camera, sun } = stage
  const SEG = stage.lite ? 24 : 48
  sun.position.set(-5, 12, 7)
  sun.target.position.set(0, 1.5, 0)

  // ---------- 桌面 ----------
  const slabMat = new MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 })
  const tray = new Mesh(slabGeometry(7, 5, 0.7, 1.5), slabMat)
  tray.receiveShadow = true
  const rimMat = glassMaterial({ thickness: 0.8, ior: 1.5 })
  const rim = new Mesh(rimGeometry(7, 5, 0.36, 0.42, 1.5, 0.14), rimMat)
  const groundMat = seeThrough(new MeshBasicMaterial({
    map: drawTexture(256, (c, s) => {
      c.filter = 'blur(13px)'
      c.fillStyle = '#000'
      c.beginPath()
      c.roundRect(s * 0.16, s * 0.16, s * 0.68, s * 0.68, s * 0.12)
      c.fill()
    })
  }))
  const ground = new Mesh(new PlaneGeometry(10.5, 7.8), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0.25, -1, 0.4)
  ground.renderOrder = -1
  ground.userData.layer = 0
  tray.userData.layer = 1
  rim.userData.layer = 2
  scene.add(tray, rim, ground)

  // ---------- 材質 ----------
  const cupMat = glassMaterial({ thickness: 0.18, ior: 1.3, core: 0.06, edge: 1.7, glow: 0.4 })
  const liquidMat = new MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 })
  const foamMat = new MeshStandardMaterial({ roughness: 0.7 })
  const lineMat = new MeshStandardMaterial({ roughness: 0.4 })
  const potMat = glassMaterial({ thickness: 0.5, ior: 1.34, core: 0.32, edge: 1.2, glow: 0.6, side: DoubleSide })

  // ---------- 杯子 ----------
  function makeCup(cup) {
    const g = new Group()
    const { h, r } = cup.type
    // 外面往上、杯口圓一下、裡面往下
    const p = [new Vector2(0, 0), new Vector2(r(0) + WALL - 0.08, 0), new Vector2(r(0) + WALL, 0.06)]
    for (let i = 0; i <= 22; i++) p.push(new Vector2(r(i / 22) + WALL, FLOOR + (i / 22) * h))
    for (let i = 1; i < 6; i++) p.push(new Vector2(r(1) + WALL / 2 + Math.cos((i / 6) * Math.PI) * (WALL / 2), FLOOR + h + Math.sin((i / 6) * Math.PI) * (WALL / 2)))
    for (let i = 22; i >= 0; i--) p.push(new Vector2(r(i / 22), FLOOR + (i / 22) * h))
    p.push(new Vector2(0, FLOOR))
    const glass = new Mesh(new LatheGeometry(p, stage.lite ? 28 : 64), cupMat)
    glass.castShadow = true
    // 咖啡：同一組頂點，每一格依照高度重新擺
    const flat = Array.from({ length: RINGS + 1 }, (_, i) => new Vector2(0.5, i / RINGS))
    const liquid = new Mesh(new LatheGeometry(flat, SEG), liquidMat)
    liquid.castShadow = true
    const surface = new Mesh(new CylinderGeometry(1, 1, 0.012, SEG), liquidMat)
    const crema = new Mesh(new TorusGeometry(1, 0.045, 8, SEG), foamMat)
    crema.rotation.x = Math.PI / 2
    liquid.visible = surface.visible = crema.visible = false
    // 要倒到的那條線：套在杯子外面
    const ringR = r(cup.line) + WALL + 0.03
    const line = new Mesh(new TorusGeometry(ringR, 0.036, stage.lite ? 5 : 10, stage.lite ? 40 : 72), lineMat)
    line.rotation.x = Math.PI / 2
    line.position.y = FLOOR + cup.line * h
    // 沒有 WebGL 時的順序：咖啡 → 杯子 → 線
    ;[liquid, surface, crema].forEach((o) => (o.userData.layer = 6))
    surface.userData.layer = crema.userData.layer = 7
    glass.userData.layer = 8
    line.userData.layer = 9
    g.add(glass, liquid, surface, crema, line)
    Object.assign(g.userData, { cup, liquid, surface, crema, line, level: -1 })
    scene.add(g)
    return g
  }
  function fill(g, wobble) {
    const { cup, liquid, surface, crema } = g.userData
    const k = Math.min(1, cup.level)
    const on = k > 0.004
    liquid.visible = surface.visible = crema.visible = on
    if (!on) return
    const { h, r } = cup.type
    if (g.userData.level !== k) {
      g.userData.level = k
      const pos = liquid.geometry.attributes.position
      let v = 0
      for (let s = 0; s <= SEG; s++) {
        const a = (s / SEG) * Math.PI * 2
        for (let i = 0; i <= RINGS; i++) {
          // 最下面兩圈收進去，做出底
          const t = i < 2 ? 0 : ((i - 2) / (RINGS - 2)) * k
          const rr = i === 0 ? 0 : r(t) - 0.012
          pos.setXYZ(v++, Math.sin(a) * rr, FLOOR + 0.012 + t * h, Math.cos(a) * rr)
        }
      }
      pos.needsUpdate = true
      liquid.geometry.computeVertexNormals()
      liquid.geometry.computeBoundingSphere()
    }
    const rs = r(k) - 0.012
    for (const o of [surface, crema]) {
      o.position.y = FLOOR + 0.012 + k * h
      o.rotation.z = wobble
    }
    surface.scale.set(rs, 1, rs)
    crema.scale.set(rs - 0.04, rs - 0.04, 1)
  }
  const cups = [] // { g, x, to, born, gone }

  // ---------- 茶壺：繞著壺嘴傾斜，水永遠從同一個地方出來 ----------
  const pot = new Group()
  const geo = new TeapotGeometry(POT, stage.lite ? 6 : 14)
  const spout = new Vector3((3.32 / 1.575) * POT, 0.5 * POT, 0)
  const potMesh = new Mesh(geo, potMat)
  potMesh.castShadow = true
  const inside = new Mesh(new SphereGeometry(POT * 0.93, 36, 24), liquidMat)
  inside.scale.set(1, 0.52, 1)
  inside.position.y = -POT * 0.36
  const body = new Group()
  body.add(potMesh, inside)
  body.position.copy(spout).negate()
  pot.add(body)
  pot.position.copy(TIP)
  potMesh.userData.layer = 11
  inside.userData.layer = 10
  scene.add(pot)

  const stream = new Mesh(new CylinderGeometry(0.095, 0.07, 1, 18), liquidMat)
  stream.castShadow = true
  stream.userData.layer = 9.5
  scene.add(stream)
  let head = TIP.y // 水柱最下面
  let tail = TIP.y // 水柱最上面（放開後往下掉）

  // ---------- 水珠 ----------
  const BITS = 40
  const bits = new InstancedMesh(new SphereGeometry(0.075, 10, 8), liquidMat, BITS)
  bits.frustumCulled = false
  scene.add(bits)
  const list = Array.from({ length: BITS }, () => ({ p: new Vector3(), v: new Vector3(), life: 0 }))
  let at = 0
  function splash(x, y, n, power, spread = 0.1) {
    if (reduced) return
    for (let i = 0; i < n; i++) {
      const b = list[at++ % BITS]
      const a = Math.random() * Math.PI * 2
      b.p.set(x + Math.cos(a) * spread, y, Math.sin(a) * spread)
      b.v.set(Math.cos(a) * power * (0.4 + Math.random()), power * (1 + Math.random() * 1.4), Math.sin(a) * power * (0.4 + Math.random()))
      b.life = 0.4 + Math.random() * 0.4
    }
  }

  const good = new Color()
  const bad = new Color()
  const brand = new Color()
  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    brand.copy(cssColor('--brand'))
    const tint = xmas ? glassTone(brand.clone()) : brand
    good.copy(tint)
    bad.copy(cssColor('--exam'))
    slabMat.color.set(d ? '#26262c' : '#ffffff')
    rimMat.attenuationColor.copy(tint).lerp(new Color('#ffffff'), 0.7)
    rimMat.attenuationDistance = 2.2
    rimMat.userData.plain = 0.45
    cupMat.attenuationColor.copy(tint).lerp(new Color('#ffffff'), 0.82)
    cupMat.attenuationDistance = 2
    cupMat.userData.plain = 0.28
    cupMat.userData.flat = 0.16
    potMat.color.copy(tint).lerp(new Color('#ffffff'), 0.25)
    potMat.attenuationColor.copy(potMat.color)
    potMat.userData.plain = 0.6
    potMat.emissive = brand.clone()
    potMat.emissiveIntensity = d ? 0.2 : 0.03
    liquidMat.color.set(d ? '#7a4a2c' : '#5b331d')
    foamMat.color.set('#c99a6b')
    lineMat.color.copy(tint)
    lineMat.emissive = tint.clone()
    lineMat.emissiveIntensity = 0.45
    groundMat.opacity = d ? 0.6 : 0.2
    stage.hemi.intensity = d ? 0.55 : 0.95
    sun.intensity = d ? 2.4 : 2.1
  }
  setColors()

  // ---------- 相機 ----------
  const pts = [new Vector3(-3.4, -0.7, 2.4), new Vector3(3.4, -0.7, 2.4), new Vector3(-3.2, 7.3, 0), new Vector3(2.4, 7.3, 0), new Vector3(-3.4, 0, -2.4), new Vector3(3.4, 0, -2.4)]
  const dir = new Vector3(0.1, 0.3, 1).normalize()
  const look = new Vector3(-0.1, 3.15, 0)
  let dist = 24
  let tilt = 0
  const m4 = new Matrix4()

  /** v = { g, holding, playing } */
  function render(dt, now, v) {
    if (stage.resize()) {
      // 電腦的舞台夠寬：把整個壺放進來；手機以杯子為主，壺從畫面左邊伸進來
      const wide = camera.aspect > 0.85
      look.x = wide ? -1.05 : -0.1
      dist = fitDistance(camera, dir, wide ? [...pts, new Vector3(-5.7, 6.4, 0), new Vector3(-5.7, 4, 0)] : pts, look, 0.97)
    }
    stage.pace(dt * 1000)
    const { cup } = v.g
    let cur = cups[cups.length - 1]
    if (!cur || cur.cup !== cup) {
      if (cur) cur.leave = now
      cur = { cup, g: makeCup(cup), born: now, leave: 0 }
      cups.push(cur)
    }
    for (let i = cups.length - 1; i >= 0; i--) {
      const c = cups[i]
      const age = (now - c.born) / 1000
      const inK = reduced ? 1 : clamp(age / 0.5, 0, 1)
      let x = (1 - easeOutBack(inK)) * 7
      if (c.leave) {
        const k = clamp((now - c.leave) / 380, 0, 1)
        x = -k * k * 9
        if (k >= 1 || reduced) {
          scene.remove(c.g)
          c.g.traverse((o) => o.geometry?.dispose())
          cups.splice(i, 1)
          continue
        }
      }
      c.g.position.x = x
      const flowing = c === cur && cup.flowing
      fill(c.g, reduced ? 0 : Math.sin(now / 60) * (flowing ? 0.012 : 0))
      // 結果：剛好的線亮起來、跳一下；沒倒好變紅
      const done = c.cup.done
      const ln = c.g.userData.line
      if (done && ln.material === lineMat) {
        ln.material = lineMat.clone()
        const okay = done.gain > 0
        ln.material.color.copy(okay ? good : bad)
        ln.material.emissive.copy(okay ? good : bad)
        ln.material.emissiveIntensity = done.id === 'perfect' ? 1 : 0.6
        c.at = now
        if (done.id === 'perfect') splash(0, FLOOR + c.cup.level * c.cup.type.h + 0.1, 12, 1.6, 0.3)
        if (done.id === 'spill') splash(0, FLOOR + c.cup.type.h + 0.1, 30, 1.9, c.cup.type.r(1))
      }
      const pulse = c.at && !reduced ? Math.max(0, 1 - (now - c.at) / 450) : 0
      ln.scale.setScalar(1 + (done?.id === 'perfect' ? 0.16 : 0.05) * Math.sin(pulse * Math.PI))
      c.g.scale.y = 1 + (done?.id === 'perfect' ? 0.05 : 0) * Math.sin(pulse * Math.PI * 2)
    }

    // 茶壺
    const pouring = v.holding && !cup.done
    tilt = reduced ? (pouring ? 1 : 0) : damp(tilt, pouring ? 1 : 0, pouring ? 16 : 12, dt)
    pot.rotation.z = -0.16 - tilt * 0.42 + (reduced ? 0 : Math.sin(now / 900) * 0.012)
    pot.position.y = TIP.y + (1 - tilt) * 0.22
    inside.rotation.z = -pot.rotation.z // 壺裡的水面保持水平

    // 水柱：往下掉到水面，放開後上面那端也跟著掉下去
    const surfaceY = FLOOR + Math.min(1, cup.level) * cup.type.h
    if (pouring) {
      tail = TIP.y
      head = Math.max(surfaceY, head - 40 * dt)
    } else {
      tail = Math.max(surfaceY, tail - 40 * dt)
      if (tail <= surfaceY + 0.02) head = TIP.y
    }
    const len = tail - Math.max(surfaceY, head)
    stream.visible = len > 0.03 && head < TIP.y - 0.01
    if (stream.visible) {
      const w = 1 + (reduced ? 0 : Math.sin(now / 38) * 0.05)
      stream.scale.set(w, len, w)
      stream.position.set(TIP.x, tail - len / 2, 0)
      if (cup.flowing && Math.random() < dt * 16) splash(TIP.x, surfaceY + 0.05, 1, 0.9)
    }

    for (let i = 0; i < BITS; i++) {
      const b = list[i]
      let s = 0
      if (b.life > 0) {
        b.life -= dt
        b.v.y -= 15 * dt
        b.p.addScaledVector(b.v, dt)
        if (b.p.y < 0.07 && b.v.y < 0) (b.p.y = 0.07), (b.v.y *= -0.3)
        s = clamp(b.life / 0.25, 0, 1)
      }
      bits.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(b.p))
    }
    bits.instanceMatrix.needsUpdate = true

    camera.position.copy(look).addScaledVector(dir, dist)
    if (!reduced) camera.position.x += Math.sin(now / 3200) * 0.5
    camera.lookAt(look)
    stage.render()
  }

  return { render, setColors, dispose: stage.dispose }
}
