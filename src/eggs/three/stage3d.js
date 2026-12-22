// 3D 小遊戲共用的舞台：畫布、燈光、環境反光、影子、顏色跟著網站（黑底／白底、聖誕版）、手機跑不動時自動降解析度。
// 只有打開遊戲（貪吃蛇、404）時才下載；這裡只 import 用得到的零件，打包時會把其他的拿掉。
import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** 讀網站的顏色變數（只拿寫成 #rrggbb 的） */
export function cssColor(name, fallback = '#888888') {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return new Color(/^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback)
}
export const isDark = () => document.documentElement.dataset.theme === 'dark'

/** 每秒追上目標的比例，跟螢幕更新率無關 */
export const damp = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt))
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const easeOutBack = (t) => (t >= 1 ? 1 : 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2))

export function createStage(canvas, { fov = 30, shadow = 12, shadowSize = 1024, env = 0.6 } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  const coarse = matchMedia('(pointer: coarse)').matches
  let ratio = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2)
  renderer.setPixelRatio(ratio)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping // 顏色照原本的，不會變灰
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const envMap = pmrem.fromScene(room, 0.04).texture
  scene.environment = envMap
  scene.environmentIntensity = env
  room.dispose?.()
  pmrem.dispose()

  const camera = new PerspectiveCamera(fov, 1, 0.1, 4000)
  const hemi = new HemisphereLight(0xffffff, 0x9a98a8, 0.7)
  scene.add(hemi)
  const sun = new DirectionalLight(0xffffff, 2.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 0.1, far: shadow * 6 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.03
  sun.shadow.radius = 5
  scene.add(sun, sun.target)

  let w = 0
  let h = 0
  function resize() {
    const cw = canvas.clientWidth || 1
    const ch = canvas.clientHeight || 1
    if (cw === w && ch === h) return false
    w = cw
    h = ch
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    return true
  }

  // 連續 50 格平均超過 21 毫秒（低於 48 fps）就把解析度降一級，最低 1 倍
  let sum = 0
  let frames = 0
  function pace(ms) {
    if (ms > 120) return // 切到別的分頁再回來，不算
    sum += ms
    if (++frames < 50) return
    if (sum / frames > 21 && ratio > 1) {
      ratio = Math.max(1, ratio * 0.78)
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
    }
    sum = 0
    frames = 0
  }

  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose?.()
      for (const m of [].concat(o.material || [])) {
        m.map?.dispose?.()
        m.dispose?.()
      }
      if (o.isInstancedMesh) o.dispose()
    })
    envMap.dispose()
    renderer.dispose()
    renderer.forceContextLoss?.()
  }

  return { renderer, scene, camera, sun, hemi, resize, pace, dispose, render: () => renderer.render(scene, camera), size: () => ({ w, h }) }
}

/** 相機要退多遠，這些點才會全部在畫面裡（pad：四周留多少，0.94 = 6%）。dir 是從目標看向相機的方向 */
export function fitDistance(camera, dir, points, target, pad = 0.94) {
  const back = dir.clone().normalize()
  const right = new Vector3(0, 1, 0).cross(back).normalize()
  const up = back.clone().cross(right)
  const ty = Math.tan((camera.fov * Math.PI) / 360) * pad
  const tx = ty * camera.aspect
  let d = 0
  const p = new Vector3()
  for (const q of points) {
    p.copy(q).sub(target)
    const z = p.dot(back)
    d = Math.max(d, Math.abs(p.dot(right)) / tx + z, Math.abs(p.dot(up)) / ty + z)
  }
  return d
}

/** 圓角板子（平放，上面是 y = 0） */
export function slabGeometry(w, d, h, r, bevel = 0.18) {
  const s = new Shape()
  const x = -w / 2
  const y = -d / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + d - r)
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d)
  s.lineTo(x + r, y + d)
  s.quadraticCurveTo(x, y + d, x, y + d - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  const g = new ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 10 })
  g.rotateX(-Math.PI / 2)
  g.translate(0, -(h - bevel), 0)
  return g
}

/** 畫出來的貼圖 */
export function drawTexture(size, paint) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d'), size)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** 聖誕帽（底圈半徑 1，往上長；尖端往後彎）。只在聖誕版用 */
export function makeHat() {
  const g = new Group()
  const red = new MeshStandardMaterial({ color: cssColor('--xmas-red', '#a63446'), roughness: 0.85 })
  const fur = new MeshStandardMaterial({ color: 0xf6f8f7, roughness: 1 })
  // 帽身：圓柱一圈一圈縮小，越上面越往後彎
  const cone = new CylinderGeometry(0.06, 0.92, 1.9, 24, 14, true)
  const p = cone.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = (p.getY(i) + 0.95) / 1.9
    p.setZ(i, p.getZ(i) - k * k * 1.15)
    p.setY(i, p.getY(i) + 0.95 - k * k * 0.55)
  }
  cone.computeVertexNormals()
  const body = new Mesh(cone, red)
  const brim = new Mesh(new TorusGeometry(0.92, 0.24, 12, 28), fur)
  brim.rotation.x = Math.PI / 2
  brim.position.y = 0.06
  const pom = new Mesh(new SphereGeometry(0.3, 18, 14), fur)
  pom.position.set(0, 1.38, -1.18)
  g.add(body, brim, pom)
  g.traverse((o) => (o.castShadow = !!o.isMesh))
  return g
}
