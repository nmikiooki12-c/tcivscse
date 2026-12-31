// 競賽成績最上面那一座玻璃獎座（TrophyStage.vue）：標誌的閃電是玻璃，標誌下面那一點是紫色的球，站在黑色底座上，得獎人的名字在後面。
// 鏡頭跟算好的圖同一個（data.js 的 VIEW、CROP），圖換成 3D 的時候位置不會跳。畫布是透明的，後面就是網頁。
// 閃電的形狀在 bolt.bin（從 src/constants/logo.js 的標誌做的立體模型：頂點、法線、三角形、外框的距離圖）。玻璃在 glass.js。
import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, PMREMGenerator, SphereGeometry, SRGBColorSpace, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStage, cssColor, isDark } from '@/eggs/three/stage3d'
import { CROP, PLINTH, plinthText, TILT, VIEW } from './data'
import { STUDIO, studioMap, tracedGlass } from './glass'
import boltUrl from './bolt.bin?url'

const TURN = Math.PI * 2
const W = 1.96
const H = 0.5
const D = 0.7
const BALL = 0.159
const WALL = -1.2 // 名字在獎座後面多遠
// 冠軍是紫色的玻璃，第 2、3 名透明
const PURPLE = { light: new Vector3(0.7, 0.55, 0.98), dark: new Vector3(0.82, 0.68, 1) }
const FONT = "'Space Grotesk', 'Taipei Sans TC', sans-serif"

async function loadBolt() {
  const res = await fetch(boltUrl)
  if (!res.ok) throw new Error('獎座的模型沒有下載到')
  return res.arrayBuffer()
}
export function boltGeometry(buf) {
  const v = new DataView(buf)
  const n = v.getUint32(0, true)
  const t = v.getUint32(4, true)
  const k = v.getFloat32(8, true) / 32767
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(Float32Array.from(new Int16Array(buf, 12, n * 3), (x) => x * k), 3))
  const at = 12 + n * 9 + (n % 2)
  g.setIndex(new BufferAttribute(new Uint16Array(buf, at, t * 3), 1))
  g.userData.outline = Math.ceil((at + t * 6) / 4) * 4 // 距離圖從這裡開始
  return g
}

/** 邊緣糊掉的方塊。iPhone 的 Safari 不支援 ctx.filter，所以畫在畫布外面，只留影子 */
function softBox(x, left, top, w, h, color, blur) {
  x.save()
  x.shadowColor = color
  x.shadowBlur = blur * 2
  x.shadowOffsetX = 4096
  x.fillStyle = '#000'
  x.fillRect(left - 4096, top, w, h)
  x.restore()
}
function softMap(paint) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  paint(c.getContext('2d'))
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

const loadFonts = (list) => Promise.all(list.map(([font, text]) => document.fonts?.load(font, text))).catch(() => {})

/** 底座正面的字，跟圖上的字同一份排法 */
async function faceTexture(item) {
  const lines = plinthText(item)
  const font = (l) => `${l.bold ? 700 : 500} ${l.size}px ${FONT}`
  await loadFonts(lines.map((l) => [font(l), l.text]))
  const c = document.createElement('canvas')
  c.width = PLINTH.w
  c.height = PLINTH.h
  const x = c.getContext('2d')
  x.fillStyle = '#ffffff'
  for (const l of lines) {
    x.font = font(l)
    x.fillText(l.text, l.x, l.y)
  }
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** layout：data.js 的 stageLayout()，獎座和名字在畫面上的位置（px） */
export async function createTrophy3D(canvas, { item, layout, reduced = false }) {
  const [buf, face] = await Promise.all([loadBolt(), faceTexture(item), loadFonts([[`700 200px ${FONT}`, item.name]])])
  const stage = createStage(canvas, { shadow: 2.6, env: 1 })
  const { scene, camera, sun } = stage
  sun.position.set(-4, 5.5, 5)
  camera.fov = 23.91 // 跟算圖時一樣：85mm
  camera.position.set(0, 2.6, 11.3)
  camera.lookAt(0, 1.42, 0)

  const award = new Group()
  scene.add(award)
  const shape = boltGeometry(buf)
  const glass = tracedGlass(buf, shape.userData.outline, { box: [W / 2, H / 2, D / 2], ball: [0.04, H + BALL, 0, BALL] })
  const look = glass.uniforms
  const bolt = new Mesh(shape, glass)
  const ballMat = new MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9 })
  const ball = new Mesh(new SphereGeometry(BALL, 64, 40), ballMat)
  ball.position.set(0.04, H + BALL, 0)
  const stoneMat = new MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.25, clearcoatRoughness: 0.25, envMapIntensity: 0.55 })
  const stone = new Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.022), stoneMat)
  stone.position.y = H / 2
  ball.castShadow = stone.receiveShadow = true
  const label = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({ map: face, transparent: true, depthWrite: false, toneMapped: false }))
  label.position.set(0, H / 2, D / 2 + 0.002)
  label.renderOrder = 3
  award.add(bolt, ball, stone, label)

  // 後面的名字：一整面跟畫布一樣大的牆
  const wallMat = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
  const wall = new Mesh(new PlaneGeometry(1, 1), wallMat)
  wall.renderOrder = -1
  scene.add(wall)

  // 底座踩著的影子，和光穿過紫色玻璃落在地上的那一片顏色
  const flat = (map, w, h) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
    m.rotation.x = -Math.PI / 2
    return m
  }
  const foot = flat(softMap((c) => softBox(c, 51, 69, 154, 118, '#000', 16)), (W / 0.6) * 1.04, (D / 0.46) * 1.12)
  foot.renderOrder = 1
  const pool = flat(
    softMap((c) => {
      softBox(c, 77, 92, 87, 51, '#8b3dff', 20)
      softBox(c, 107, 107, 51, 18, '#c9a6ff', 7)
    }),
    3.4,
    2.6
  )
  pool.rotation.z = 0.35
  pool.position.set(1.15, -0.002, -0.25)
  const floor = new Group()
  floor.add(foot)
  scene.add(floor, pool)

  let now = item
  let place = layout
  const at = { ...layout.box } // 換人時獎座滑過去，不是跳過去
  let env = null
  function tint() {
    const d = isDark()
    const first = now.rank === 1
    look.uTint.value = first ? PURPLE[d ? 'dark' : 'light'] : (d ? STUDIO.dark : STUDIO.light).tint
    look.uLift.value.set(d ? (first ? '#4b2f8a' : '#25222f') : '#000000')
    pool.visible = first
    pool.material.opacity = d ? 0.55 : 0.45
  }
  function setColors() {
    const d = isDark()
    const room = d ? STUDIO.dark : STUDIO.light
    ballMat.color.copy(cssColor('--brand')).multiplyScalar(d ? 0.6 : 0.8)
    ballMat.emissive.copy(cssColor('--brand'))
    ballMat.emissiveIntensity = 0.1
    stoneMat.color.set(d ? '#3b3944' : '#1b1a1f')
    glass.userData.setStudio(room)
    look.uBallColor.value.copy(ballMat.color)
    look.uBoxColor.value.copy(stoneMat.color)
    tint()
    sun.intensity = d ? 0.9 : 1.3
    stage.hemi.intensity = d ? 0.25 : 0.4
    const pm = new PMREMGenerator(stage.renderer)
    const tex = studioMap(room)
    env?.dispose()
    env = pm.fromEquirectangular(tex)
    scene.environment = env.texture
    scene.environmentIntensity = d ? 0.55 : 0.8
    tex.dispose()
    pm.dispose()
    paintWall()
  }

  function lens(b = at) {
    stage.resize()
    const { w, h } = stage.size()
    const k = b.w / CROP.w // 圖上的一格是畫面上幾 px
    camera.aspect = VIEW.w / VIEW.h
    camera.setViewOffset(VIEW.w * k, VIEW.h * k, CROP.x * k - b.x, CROP.y * k - b.y, w, h)
    camera.updateMatrixWorld()
  }
  /** 畫面上的一點（-1～1）往後看，落在名字那面牆的哪裡 */
  const onWall = (x, y) => {
    const p = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position)
    return p.multiplyScalar((WALL - camera.position.z) / p.z).add(camera.position)
  }
  function paintWall() {
    lens(place.box)
    const { w, h } = stage.size()
    const k = Math.min(2, 2048 / w, devicePixelRatio || 1)
    const c = document.createElement('canvas')
    c.width = Math.round(w * k)
    c.height = Math.round(h * k)
    const x = c.getContext('2d')
    x.scale(k, k)
    x.fillStyle = `#${cssColor('--ink', '#1a1a1f').getHexString()}`
    for (const l of place.words) {
      x.font = `700 ${l.size}px ${FONT}`
      x.fillText(l.text, l.x, l.y)
    }
    wallMat.map?.dispose()
    const map = new CanvasTexture(c)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    wallMat.map = map
    wallMat.needsUpdate = true
    const [l, r, t, b] = [onWall(-1, 0), onWall(1, 0), onWall(0, 1), onWall(0, -1)]
    wall.scale.set(r.x - l.x, t.y - b.y, 1)
    wall.position.set((l.x + r.x) / 2, (t.y + b.y) / 2, WALL)
    look.uWords.value = map
    look.uBack.value.set(wall.scale.x, wall.position.y, WALL, wall.scale.y)
    look.uBackX.value = wall.position.x
  }
  setColors()

  // ---------- 轉 ----------
  let yaw = TILT
  let vy = 0
  let pitch = 0
  let vp = 0
  let lift = 0 // 拿著的時候會離開地面一點
  let vl = 0
  let held = false
  let goal = null // 自己轉到這個角度停下來
  let next = null // 轉到背面時要換成的那一座
  let fade = 1
  let last = 0
  let lean = 0 // 頁面捲動時跟著轉一點
  const front = () => Math.round((yaw - TILT) / TURN) * TURN + TILT

  function change() {
    label.material.map.dispose()
    label.material.map = next.face
    now = next.item
    place = next.layout
    next = null
    tint()
    paintWall()
  }
  function step(h) {
    if (held) {
      const k = Math.exp(-14 * h) // 手停著不動，放手才不會自己飛出去
      vy *= k
      vp *= k
    } else {
      if (goal == null && Math.abs(vy) < 0.9) goal = front() // 快停了：轉回看得到字的那一面
      if (goal != null) vy += ((goal - yaw) * 26 - vy * 9) * h
      else vy *= Math.exp(-1.5 * h)
      yaw += vy * h
      vp += (-pitch * 60 - vp * 9) * h
      pitch += vp * h
      if (goal != null && Math.abs(goal - yaw) < 0.002 && Math.abs(vy) < 0.01) {
        yaw = goal
        vy = 0
      }
    }
    vl += (((held ? 0.1 : 0) - lift) * 190 - vl * 15) * h
    lift += vl * h
    if (next && Math.cos(yaw) < -0.2) change()
    const slide = 1 - Math.exp(-9 * h)
    for (const k in at) at[k] += (place.box[k] - at[k]) * slide
    fade = clamp(fade + (next ? -6 : 4) * h, 0, 1)
  }
  function pose() {
    award.position.y = Math.max(0, lift) + Math.abs(Math.sin(pitch)) * (D / 2)
    award.rotation.set(pitch, yaw + lean, 0)
    floor.rotation.y = yaw + lean
    foot.scale.setScalar(1 + award.position.y * 0.5)
    foot.material.opacity = (isDark() ? 0.6 : 0.34) * clamp(1 - award.position.y * 2.4, 0.25, 1)
    wallMat.opacity = fade
    look.uFade.value = fade
  }

  // 太慢就先不做細修，再少走幾次反射，最後才降解析度（stage.pace）
  let slow = 0
  let seen = 0
  function pace(ms) {
    if (ms > 120) return
    if (!look.uFine.value && look.uHops.value < 6) return stage.pace(ms)
    slow += ms
    if (++seen < 24) return
    if (slow / seen > 21) {
      if (look.uFine.value) look.uFine.value = 0
      else look.uHops.value = 4
    }
    slow = seen = 0
  }

  return {
    setColors,
    /** 畫面大小變了 */
    setLayout(l) {
      place = l
      if (next) next.layout = l
      Object.assign(at, l.box)
      paintWall()
    },
    /** 換一座：轉一圈，轉到背面的時候換 */
    async show(it, l) {
      const tex = await faceTexture(it)
      await loadFonts([[`700 200px ${FONT}`, it.name]])
      if (next) next.face.dispose()
      next = { item: it, layout: l, face: tex }
      if (reduced) {
        change()
        return void Object.assign(at, l.box)
      }
      held = false
      goal = front() + TURN
    },
    grab() {
      held = true
      goal = null
      vy = vp = 0
      last = performance.now()
    },
    drag(dx, dy) {
      const k = 3.6 / at.w
      const t = performance.now()
      const dt = clamp((t - last) / 1000, 0.004, 0.05)
      last = t
      yaw += dx * k
      // 上下只能歪一點，越歪越拉不動
      const room = 1 - Math.min(1, Math.abs(pitch) / 0.4) * (Math.sign(dy) === Math.sign(pitch) ? 1 : 0)
      pitch = clamp(pitch + dy * k * 0.5 * room, -0.4, 0.4)
      vy += (clamp((dx * k) / dt, -20, 20) - vy) * 0.45
    },
    drop() {
      held = false
      if (reduced) vy = 0
    },
    lean: (v) => (lean = reduced ? 0 : v),
    /** 轉一圈停在正面，看得出來可以轉 */
    spin() {
      if (!reduced) goal = front() + TURN
    },
    /** 還在動：要繼續畫 */
    moving: () => held || !!next || fade < 1 || Math.abs(at.x - place.box.x) > 0.2 || goal == null || yaw !== goal || Math.abs(pitch) > 0.001 || Math.abs(vp) > 0.01 || Math.abs(lift) > 0.0005 || Math.abs(vl) > 0.005,
    /** 離線畫圖用：直接擺到這個角度 */
    look: (y, p = 0) => {
      yaw = goal = y
      pitch = p
      vy = vp = 0
    },
    render(dt) {
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) step(Math.min(left, 1 / 120))
      pose()
      lens()
      stage.render()
      if (dt) pace(dt * 1000)
    },
    dispose() {
      env?.dispose()
      wallMat.map?.dispose()
      next?.face.dispose()
      glass.userData.drop()
      stage.dispose()
    }
  }
}
