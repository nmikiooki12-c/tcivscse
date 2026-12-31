// 拿起來看的玻璃獎座（TrophyHold.vue）：科網標誌的閃電是透明玻璃，標誌下面那一點是紫色的球，站在黑色底座上。
// 鏡頭跟架上的圖同一個（data.js 的 VIEW、CROP），圖飛到定位之後換成 3D，看起來是同一座。
// 閃電的形狀在 bolt.bin（從 src/constants/logo.js 的標誌做的立體模型：頂點、法線、三角形）。
import { BufferAttribute, BufferGeometry, CanvasTexture, EquirectangularReflectionMapping, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, PMREMGenerator, SphereGeometry, SRGBColorSpace } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { clamp, createStageOrFlat, cssColor, damp, drawTexture, glassMaterial, isDark, pageColor, seeThrough } from '@/eggs/three/stage3d'
import { CROP, PLINTH, plinthText, TILT, VIEW } from './data'
import boltUrl from './bolt.bin?url'

const TURN = Math.PI * 2
const W = 1.96
const H = 0.5
const D = 0.7
const BALL = 0.159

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
  const pos = Float32Array.from(new Int16Array(buf, 12, n * 3), (x) => x * k)
  const nor = Float32Array.from(new Int8Array(buf, 12 + n * 6, n * 3), (x) => x / 127)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('normal', new BufferAttribute(nor, 3))
  g.setIndex(new BufferAttribute(new Uint16Array(buf, 12 + n * 9 + (n % 2), t * 3), 1))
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

/** 玻璃照到的攝影棚：左右各一條燈和一塊黑，玻璃的邊才會有亮有暗 */
function studio(dark) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const x = c.getContext('2d')
  const bg = x.createLinearGradient(0, 0, 0, 512)
  const tones = dark ? ['#4a465c', '#1b1924', '#0c0b10'] : ['#ffffff', '#f1f1f4', '#d2d2d8']
  tones.forEach((t, i) => bg.addColorStop(i / 2, t))
  x.fillStyle = bg
  x.fillRect(0, 0, 1024, 512)
  const box = (at, w, top, h, color, blur) => {
    for (const o of [-1024, 0, 1024]) softBox(x, at - w / 2 + o, top, w, h, color, blur)
  }
  for (const at of [140, 372, 652, 884]) {
    if (dark) box(at, 62, 90, 260, '#ffffff', 9)
    else {
      box(at - 46, 84, 60, 330, '#24242b', 16)
      box(at + 40, 52, 80, 280, '#ffffff', 7)
    }
  }
  box(512, 420, 10, 70, '#ffffff', 14)
  const t = new CanvasTexture(c)
  t.mapping = EquirectangularReflectionMapping
  t.colorSpace = SRGBColorSpace
  return t
}

/**
 * 閃電的玻璃：平的那兩面看穿過去；圓邊的地方光會被折到旁邊，看到的是攝影棚而不是正後面，
 * three 內建的折射只看得到畫面裡的東西，所以邊緣自己去攝影棚的環境圖拿。
 */
function boltGlass() {
  const m = glassMaterial({ thickness: 0.3, ior: 1.42, depth: 1.5, core: 0.5, edge: 2.4, glow: 0 })
  const base = m.onBeforeCompile
  m.userData.bend = { value: 1 }
  m.onBeforeCompile = (sh, r) => {
    base(sh, r)
    sh.uniforms.uBend = m.userData.bend
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vRaw;\nvoid main() {\n  vRaw = normal;')
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'varying vec3 vRaw;\nuniform float uBend;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `#if defined(USE_TRANSMISSION) && defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
          {
            vec3 eye = normalize(vViewPosition);
            float side = 1.0 - abs(normalize(vRaw).z);
            vec3 through = refract(-eye, normalize(normal), 1.0 / 1.47);
            through = normalize(mix(through, -normalize(normal), 0.35 + 0.4 * side));
            vec3 far = inverseTransformDirection(through, viewMatrix);
            vec3 seen = textureCubeUV(envMap, far, 0.06).rgb * envMapIntensity;
            float k = smoothstep(0.04, 0.42, side) * uBend;
            outgoingLight = mix(outgoingLight, seen * mix(vec3(1.0), attenuationColor, 0.35) + totalSpecular * 0.6, k);
          }
        #endif
        #include <opaque_fragment>`
      )
  }
  return m
}

/** 底座正面的字，跟圖上的字同一份排法 */
async function faceTexture(item) {
  const lines = plinthText(item)
  const font = (l) => `${l.bold ? 700 : 500} ${l.size}px 'Space Grotesk', 'Taipei Sans TC', sans-serif`
  await Promise.all(lines.map((l) => document.fonts?.load(font(l), l.text))).catch(() => {})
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

export async function createTrophy3D(canvas, { item, reduced = false }) {
  const [buf, face] = await Promise.all([loadBolt(), faceTexture(item)])
  const stage = createStageOrFlat(canvas, { shadow: 2.6, env: 1 })
  const { scene, camera, sun } = stage
  const lite = !!stage.lite
  sun.position.set(-4, 5.5, 5)
  camera.fov = 23.91 // 跟算圖時一樣：85mm
  camera.position.set(0, 2.6, 11.3)
  camera.lookAt(0, 1.42, 0)

  const award = new Group()
  scene.add(award)
  const glass = boltGlass()
  glass.userData.flat = 1 // 平面版沒有折射，半透明會看到一片一片的三角形，改成實心的霧玻璃
  const bolt = new Mesh(boltGeometry(buf), glass)
  bolt.userData.layer = 4
  bolt.renderOrder = 4
  const ballMat = new MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9 })
  const ball = new Mesh(new SphereGeometry(BALL, lite ? 28 : 64, lite ? 20 : 40), ballMat)
  ball.position.set(0.04, H + BALL, 0)
  ball.userData.layer = 3
  const stoneMat = new MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.25, clearcoatRoughness: 0.25, envMapIntensity: 0.55 })
  const stone = new Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.022), stoneMat)
  stone.position.y = H / 2
  stone.userData.layer = 2
  ball.castShadow = stone.receiveShadow = true
  const label = new Mesh(new PlaneGeometry(W, H), new MeshBasicMaterial({ map: face, transparent: true, depthWrite: false }))
  Object.assign(label.material.userData, { cells: 1, bleed: 0 }) // 平面版：整塊貼，字才不會被切開
  label.position.set(0, H / 2, D / 2 + 0.002)
  label.renderOrder = 3
  label.userData.layer = 2.5
  award.add(bolt, ball, stone, label)

  // 底座踩著的影子
  const soft = drawTexture(256, (c, s) => {
    softBox(c, s * 0.2, s * 0.27, s * 0.6, s * 0.46, '#000', 16)
  })
  const footMat = seeThrough(new MeshBasicMaterial({ map: soft, opacity: 0.4 }))
  const foot = new Mesh(new PlaneGeometry((W / 0.6) * 1.04, (D / 0.46) * 1.12), footMat)
  foot.rotation.x = -Math.PI / 2
  foot.userData.layer = 1
  foot.renderOrder = 1
  const floor = new Group()
  floor.add(foot)
  scene.add(floor)

  let env = null
  function setColors() {
    const d = isDark()
    scene.background = pageColor(canvas)
    ballMat.color.copy(cssColor('--brand'))
    ballMat.emissive.copy(cssColor('--brand'))
    ballMat.emissiveIntensity = d ? 0.25 : 0.12
    stoneMat.color.set(d ? '#3b3944' : '#1b1a1f')
    // 白底：玻璃帶一點灰才看得出一塊；黑底：反過來，玻璃自己帶一點光
    glass.color.set(!lite ? '#ffffff' : d ? '#6b667f' : '#dfe1e7')
    glass.attenuationColor.set(d ? '#b9b4d0' : '#c3c6cc')
    glass.emissive.set(d ? '#6d6885' : '#000000')
    glass.emissiveIntensity = d ? 0.3 : 0
    footMat.opacity = d ? 0.6 : 0.34
    if (stage.renderer) {
      const pm = new PMREMGenerator(stage.renderer)
      const tex = studio(d)
      env?.dispose()
      env = pm.fromEquirectangular(tex)
      scene.environment = env.texture
      scene.environmentIntensity = d ? 1.25 : 1.05
      tex.dispose()
      pm.dispose()
    }
  }
  setColors()

  // ---------- 轉 ----------
  let yaw = TILT
  let vy = 0
  let pitch = 0
  let vp = 0
  let lift = 0 // 拿在手上會離開地面一點
  let vl = 0
  let held = false
  let goal = null // 自己轉到這個角度停下來
  let done = null
  let zoom = 1
  let zoomTo = 1
  let last = 0
  const box = { x: 0, y: 0, w: 1, h: 1 }
  const front = () => Math.round((yaw - TILT) / TURN) * TURN + TILT

  function step(h) {
    if (!held) {
      if (goal != null) vy += ((goal - yaw) * 26 - vy * 9) * h
      else vy *= Math.exp(-1.5 * h)
      yaw += vy * h
      vp += (-pitch * 60 - vp * 9) * h
      pitch += vp * h
      if (goal != null && Math.abs(goal - yaw) < 0.004 && Math.abs(vy) < 0.03 && Math.abs(pitch) < 0.01) {
        yaw = goal
        vy = 0
        goal = null
        done?.()
        done = null
      }
    } else {
      const k = Math.exp(-14 * h) // 手停著不動，放手才不會自己飛出去
      vy *= k
      vp *= k
    }
    vl += (((held ? 0.1 : 0) - lift) * 190 - vl * 15) * h
    lift += vl * h
  }
  function pose() {
    award.position.y = Math.max(0, lift) + Math.abs(Math.sin(pitch)) * (D / 2)
    award.rotation.set(pitch, 0, 0)
    award.rotation.order = 'XYZ'
    award.rotation.y = yaw
    floor.rotation.y = yaw
    foot.scale.setScalar(1 + award.position.y * 0.5)
    footMat.opacity = (isDark() ? 0.6 : 0.34) * clamp(1 - award.position.y * 2.4, 0.25, 1)
    // 平面版沒有前後遮擋，轉到背面就不要畫字
    if (lite) label.visible = Math.cos(yaw) > 0.12
  }
  function lens() {
    stage.resize()
    const { w, h } = stage.size()
    const k = (box.w / CROP.w) * zoom // 圖上的一格是畫面上幾 px
    // 那一格的中心固定，放大時往外長
    const cx = box.x + box.w / 2 - (CROP.x + CROP.w / 2) * k
    const cy = box.y + box.h / 2 - (CROP.y + CROP.h / 2) * k
    camera.aspect = VIEW.w / VIEW.h
    camera.setViewOffset(VIEW.w * k, VIEW.h * k, -cx, -cy, w, h)
  }

  return {
    lite,
    frame: (x, y, w, h) => Object.assign(box, { x, y, w, h }),
    setColors,
    grab() {
      held = true
      goal = null
      vy = vp = 0
      last = performance.now()
    },
    drag(dx, dy) {
      const k = 3.6 / box.w
      const now = performance.now()
      const dt = clamp((now - last) / 1000, 0.004, 0.05)
      last = now
      yaw += dx * k
      // 上下只能歪一點，越歪越拉不動
      const room = 1 - Math.min(1, Math.abs(pitch) / 0.55) * (Math.sign(dy) === Math.sign(pitch) ? 1 : 0)
      pitch = clamp(pitch + dy * k * 0.7 * room, -0.55, 0.55)
      vy += (clamp((dx * k) / dt, -20, 20) - vy) * 0.45
    },
    drop() {
      held = false
      if (reduced) vy = 0
    },
    nudge(x, y) {
      goal = null
      if (reduced) yaw += x * 0.4
      else {
        vy += x * 3.2
        vp += y * 2.4
      }
    },
    spin() {
      if (reduced) return
      yaw = TILT
      goal = TILT + TURN
      vy = 3
    },
    /** 轉回架上的角度；最多等 0.7 秒 */
    home() {
      held = false
      zoomTo = 1
      goal = front()
      return new Promise((ok) => {
        done = ok
        setTimeout(ok, 700)
      })
    },
    zoom: (k) => (zoomTo = clamp(zoomTo * k, 0.8, 2)),
    /** 離線畫影片用：直接擺到這個角度 */
    look: (y, p = 0) => {
      yaw = y
      pitch = p
      goal = null
      vy = vp = 0
    },
    render(dt) {
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) step(Math.min(left, 1 / 120))
      zoom = reduced ? zoomTo : damp(zoom, zoomTo, 12, dt)
      pose()
      lens()
      stage.render()
      stage.pace?.(dt * 1000)
    },
    dispose() {
      env?.dispose()
      face.dispose()
      stage.dispose()
    }
  }
}
