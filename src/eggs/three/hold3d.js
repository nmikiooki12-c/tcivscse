// 把一顆自己找到的蛋拿起來看（EggHold.vue）：蛋像不倒翁一樣站著，拖著可以往任何方向轉，放手會晃回來站好。
// 裡面的小東西沒有黏在殼上：轉起來會慢半拍跟上，停下來會再晃一下；「隱藏檔案」那顆只有一顆珠子，會在裡面滾。
// 鏡頭、燈光、玻璃跟蛋圖（public/images/eggs）同一套，所以圖飛到定位之後換成 3D，看起來是同一顆。
// 畫布是整個畫面，蛋站在 frame（畫面上那一格，100 × 128）裡；放大時不會被切掉。
import { Color, DoubleSide, FrontSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, Quaternion, ShadowMaterial, SphereGeometry, Vector3 } from 'three'
import { clamp, createStageOrFlat, cssColor, damp, drawTexture, easeOutBack, glassMaterial, isDark, pageColor, seeThrough } from './stage3d'
import { CHARM_Y, charmMaterials, eggCamera, eggR, eggY, makeCharm, paintCharms, shellGeometry } from './charms'

const TURN = Math.PI * 2
const FLOOR = eggY(0)
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const RING = Array.from({ length: 25 }, (_, i) => [eggR(i / 24), eggY(i / 24)])
/** 蛋歪了多少（弧度）的時候，最低的地方離中心多遠：蛋才會貼著地面滾，不會陷下去 */
const support = (tilt) => {
  const s = Math.abs(Math.sin(tilt))
  const c = Math.cos(tilt)
  let low = 0
  for (const [r, y] of RING) low = Math.min(low, y * c - r * s)
  return low
}

export function createHold3D(canvas, { id, reduced = false }) {
  const stage = createStageOrFlat(canvas, { shadow: 2.4, env: 0.75 })
  const { scene, camera, sun } = stage
  const lite = !!stage.lite
  sun.position.set(-3, 6, 6)
  eggCamera(camera)

  const egg = new Group()
  scene.add(egg)
  const full = () => 1
  const zero = () => 0
  const geo = shellGeometry(zero, full, lite ? 40 : 96, lite ? 28 : 48)
  const glass = glassMaterial({ thickness: 0.16, ior: 1.22, core: 0.03, edge: 1.7, glow: 0.35 })
  glass.userData.flat = 0.24
  const goldGlass = glassMaterial({ thickness: 0.5, ior: 1.3, depth: 2.4, core: 0.3, edge: 1.6, glow: 0.5, side: lite ? FrontSide : DoubleSide })
  goldGlass.userData.flat = 0.34
  const shell = new Mesh(geo, glass)
  shell.userData.layer = 3.6
  shell.renderOrder = 4
  egg.add(shell)

  const paints = charmMaterials()
  const pearlMat = new MeshPhysicalMaterial({ roughness: 0.12, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 })

  // ---------- 地上 ----------
  const soft = drawTexture(128, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    g.addColorStop(0, 'rgb(0 0 0 / 1)')
    g.addColorStop(0.45, 'rgb(0 0 0 / 0.5)')
    g.addColorStop(1, 'rgb(0 0 0 / 0)')
    c.fillStyle = g
    c.fillRect(0, 0, s, s)
  })
  const glow = drawTexture(128, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    g.addColorStop(0, 'rgb(255 255 255 / 1)')
    g.addColorStop(0.35, 'rgb(255 255 255 / 0.55)')
    g.addColorStop(1, 'rgb(255 255 255 / 0)')
    c.fillStyle = g
    c.fillRect(0, 0, s, s)
  })
  const plate = (mat, w, d, y, order) => {
    const m = new Mesh(new PlaneGeometry(w, d), mat)
    m.rotation.x = -Math.PI / 2
    m.position.y = FLOOR + y
    m.renderOrder = order
    m.userData.layer = order
    scene.add(m)
    return m
  }
  // 蛋踩著的影子、光穿過玻璃在地上聚成的一塊顏色、裡面小東西的影子（會跟著轉）
  const footMat = seeThrough(new MeshBasicMaterial({ map: soft, opacity: 0.3 }))
  const foot = plate(footMat, 1.25, 1.1, 0.001, 1)
  const lightMat = seeThrough(new MeshBasicMaterial({ map: glow, opacity: 0.5 }))
  const pool = plate(lightMat, 1.5, 1.3, 0.003, 2)
  pool.visible = !lite
  const castMat = seeThrough(new ShadowMaterial({ opacity: 0.16 }))
  plate(castMat, 7, 7, 0.004, 3).receiveShadow = true

  // ---------- 裡面的東西 ----------
  let charm = null
  let leaving = null
  let age = 9
  let what = ''
  function build(k) {
    if (k !== 'gold') return makeCharm(k, paints, lite && 0.75) // 只有一顆，平面版也畫細一點
    const g = new Group()
    const p = new Mesh(new SphereGeometry(0.33, lite ? 32 : 48, lite ? 24 : 32), pearlMat)
    p.position.y = -0.16
    p.castShadow = true
    p.userData.layer = 3
    g.position.y = CHARM_Y
    g.add(p)
    return g
  }
  const loose = () => what === 'secret'
  function put(k) {
    what = k
    charm = build(k)
    egg.add(charm)
    shell.material = k === 'gold' ? goldGlass : glass
    age = 9
  }
  put(id)

  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    const white = new Color('#ffffff')
    const brand = cssColor('--brand')
    const au = cssColor('--egg-gold', '#ecc25a')
    paintCharms(paints, brand, cssColor('--egg-b', '#e3a53a'))
    glass.color.copy(white)
    glass.attenuationColor.copy(brand).lerp(white, d ? 0.62 : 0.55)
    goldGlass.color.copy(au)
    goldGlass.attenuationColor.copy(au)
    goldGlass.emissive.copy(au)
    goldGlass.emissiveIntensity = d ? 0.42 : 0.04
    pearlMat.color.copy(au).lerp(white, 0.12)
    lightMat.color.copy(what === 'gold' ? au : brand).lerp(white, d ? 0.1 : 0.45)
    lightMat.opacity = d ? 0.3 : 0.5
    footMat.opacity = d ? 0.75 : 0.3
    castMat.opacity = d ? 0.4 : 0.16
  }
  setColors()

  // ---------- 轉 ----------
  let yaw = 0
  let vy = 0
  let pitch = 0
  let vp = 0
  let lean = 0
  let vl = 0
  let held = false
  let face = false // 轉完自己停在正面（剛拿起來、換一顆的時候）
  let lag = 0 // 裡面比殼慢多少
  let vlag = 0
  let nod = 0
  let vnod = 0
  let hop = 0 // 落地時裡面往下沉一下
  let vhop = 0
  let zoom = 1
  let zoomTo = 1
  let last = 0
  const roll = { x: 0, z: 0, vx: 0, vz: 0 } // 會滾的那顆珠子
  const q = new Quaternion()
  const q2 = new Quaternion()
  const v3 = new Vector3()
  const up = new Vector3()
  const box = { x: 0, y: 0, w: 1, h: 1 }

  function step(h) {
    const was = vy
    const wasP = vp
    if (!held) {
      if (reduced) {
        vy = vl = 0
        pitch = damp(pitch, Math.round(pitch / TURN) * TURN, 10, h)
        lean = damp(lean, 0, 10, h)
      } else {
        // 不倒翁：重心在下面，歪掉會晃回來
        vp += (-Math.sin(pitch) * 46 - vp * 2.3) * h
        pitch += vp * h
        vl += (-Math.sin(lean) * 46 - vl * 2.3) * h
        lean += vl * h
        if (face && Math.abs(vy) < 3.2) {
          const goal = Math.round((yaw + vy * 0.12) / TURN) * TURN
          vy += ((goal - yaw) * 24 - vy * 7.5) * h
        } else vy *= Math.exp(-1.25 * h)
        yaw += vy * h
      }
    } else {
      // 手停著不動：速度很快就沒了，放手才不會自己飛出去
      const k = Math.exp(-14 * h)
      vy *= k
      vp *= k
      lean = damp(lean, clamp(-vy * 0.018, -0.2, 0.2), 9, h)
    }
    if (reduced) return
    vlag += (-lag * 120 - vlag * 8) * h - (vy - was) * 0.55
    lag = clamp(lag + vlag * h, -0.9, 0.9)
    vnod += (-nod * 150 - vnod * 9) * h - (vp - wasP) * 0.25
    nod = clamp(nod + vnod * h, -0.3, 0.3)
    vhop += (-hop * 210 - vhop * 9) * h
    hop = clamp(hop + vhop * h, -0.12, 0.12)
    // 珠子：永遠想待在最下面；殼轉的時候被帶著繞圈
    const drive = clamp(vy, -9, 9)
    roll.vx += (-roll.x * 48 - roll.vx * 2.4 - roll.z * drive * 5) * h - (vy - was) * 0.05
    roll.vz += (-roll.z * 48 - roll.vz * 2.4 + roll.x * drive * 5) * h - (vp - wasP) * 0.09
    roll.x = clamp(roll.x + roll.vx * h, -0.9, 0.9)
    roll.z = clamp(roll.z + roll.vz * h, -0.9, 0.9)
  }

  function pose() {
    q.setFromAxisAngle(X, pitch).multiply(q2.setFromAxisAngle(Z, lean))
    up.copy(Y).applyQuaternion(q)
    const low = support(Math.acos(clamp(up.y, -1, 1)))
    egg.position.set(-Math.sin(lean) * 0.35, FLOOR - low, Math.sin(pitch) * 0.3)
    egg.quaternion.copy(q).multiply(q2.setFromAxisAngle(Y, yaw))
    // 影子跟著碰到地面的那一點
    foot.position.x = pool.position.x = egg.position.x + up.x * 0.35
    foot.position.z = pool.position.z = egg.position.z + up.z * 0.35
    pool.position.x += 0.12
    const flat = 1 + (1 - Math.abs(up.y)) * 0.35
    foot.scale.set(flat, flat, 1)

    for (const c of [charm, leaving]) {
      if (!c) continue
      c.rotation.set(nod, lag, 0)
      if (loose() && c === charm) {
        // 殼怎麼歪，珠子都在世界的最下面
        const ball = c.children[0].children[0]
        v3.set(Math.sin(roll.x), -Math.cos(Math.hypot(roll.x, roll.z)), Math.sin(roll.z)).normalize().multiplyScalar(0.4)
        c.rotation.set(0, 0, 0)
        c.position.set(0, 0, 0)
        ball.position.set(0, 0, 0).add(v3.applyQuaternion(q2.copy(egg.quaternion).invert()))
      } else c.position.y = CHARM_Y + hop
    }
    if (leaving) {
      const k = 1 - age / 0.13
      if (k <= 0) {
        egg.remove(leaving)
        leaving.traverse((o) => o.geometry?.dispose())
        leaving = null
      } else leaving.scale.setScalar(k)
    }
    const born = clamp((age - 0.1) / 0.5, 0, 1)
    charm.scale.setScalar(reduced || age > 0.6 ? 1 : Math.max(0.001, easeOutBack(born)))
  }

  function lens() {
    stage.resize()
    const { w, h } = stage.size()
    const fw = box.w * zoom
    const fh = box.h * zoom
    camera.aspect = box.w / box.h
    // 鏡頭照那一格算，再往外多看到整個畫面
    camera.setViewOffset(fw, fh, -(box.x + box.w / 2 - fw / 2), -(box.y + box.h / 2 - fh / 2), w, h)
  }

  return {
    lite,
    /** 蛋站在畫布的哪裡（px） */
    frame: (x, y, w, h) => Object.assign(box, { x, y, w, h }),
    setColors,
    grab() {
      held = true
      face = false
      vy = vp = vl = 0
      last = performance.now()
    },
    /** 拖了幾 px */
    drag(dx, dy) {
      const k = 4 / (box.w * zoom)
      const now = performance.now()
      const dt = clamp((now - last) / 1000, 0.004, 0.05)
      last = now
      yaw += dx * k
      pitch += dy * k
      vy += (clamp((dx * k) / dt, -26, 26) - vy) * 0.45
      vp += (clamp((dy * k) / dt, -16, 16) - vp) * 0.45
    },
    drop() {
      held = false
      if (reduced) vy = vp = 0
      else vl += clamp(-vy * 0.12, -2.2, 2.2)
      pitch = ((pitch + Math.PI) % TURN + TURN) % TURN - Math.PI
    },
    /** 點一下：推它一下 */
    poke(side) {
      if (reduced) return
      vl -= side * 2.6
      vy += side * 4.5
      vhop -= 1.4
    },
    /** 鍵盤 */
    nudge(x, y) {
      face = false
      if (reduced) yaw += x * 0.4
      else {
        vy += x * 3.4
        vp += y * 4
      }
    },
    spin(v) {
      if (reduced) return
      vy += v
      face = true
    },
    jolt(v, side = 0) {
      vhop -= v
      vl += side
    },
    zoom: (k) => (zoomTo = clamp(zoomTo * k, 0.8, 1.8)),
    /** 換一顆：殼不動，裡面的換掉 */
    show(k) {
      if (k === what) return
      if (leaving) egg.remove(leaving)
      leaving = charm
      put(k)
      age = 0
      yaw = yaw % TURN
      if (reduced) {
        egg.remove(leaving)
        leaving = null
        yaw = 0
      } else {
        vy = 13
        face = true
        vl += 0.9
      }
      setColors()
    },
    render(dt) {
      age += dt
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) step(Math.min(left, 1 / 120))
      zoom = reduced ? zoomTo : damp(zoom, zoomTo, 12, dt)
      pose()
      lens()
      stage.render()
      stage.pace?.(dt * 1000)
    },
    dispose() {
      geo.dispose()
      stage.dispose()
    }
  }
}
