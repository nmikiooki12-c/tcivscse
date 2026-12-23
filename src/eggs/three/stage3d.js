// 3D 小遊戲共用的舞台：畫布、燈光、環境反光、影子、顏色跟著網站（黑底／白底、聖誕版）、手機跑不動時自動降解析度。
// 只有打開遊戲（貪吃蛇、404）時才下載；這裡只 import 用得到的零件，打包時會把其他的拿掉。
import { BufferGeometry, CanvasTexture, Color, CustomBlending, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Float32BufferAttribute, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, OneFactor, Path, PCFSoftShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer, ZeroFactor } from 'three'
import { createFlatStage } from './flatStage'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** 深色（松綠、酒紅）直接染玻璃會變成灰灰的，先調亮、調鮮再用。 */
export function glassTone(color) {
  const hsl = color.getHSL({}, SRGBColorSpace)
  return color.setHSL(hsl.h, Math.max(hsl.s, 0.72), clamp(hsl.l, 0.36, 0.5), SRGBColorSpace)
}

/** 讀網站的顏色變數（只拿寫成 #rrggbb 的） */
export function cssColor(name, fallback = '#888888') {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return new Color(/^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback)
}
/** 畫布後面那塊網頁的底色。玻璃要「看穿」到後面的東西，所以場景的背景畫成跟網頁一樣的顏色，看起來還是透明的 */
export function pageColor(el) {
  for (let n = el; n; n = n.parentElement) {
    const m = getComputedStyle(n).backgroundColor?.match(/^rgb\((\d+), (\d+), (\d+)\)$/)
    if (m) return new Color(`rgb(${m[1]}, ${m[2]}, ${m[3]})`)
  }
  return cssColor('--bg', '#ffffff')
}

/**
 * 液態玻璃：會折射後面的東西、邊緣反光。thickness 是玻璃多厚（跟場景同單位），越厚後面的東西歪得越多；
 * tint 是玻璃的顏色，depth 是光走多遠才會染成那個顏色（越小顏色越濃）。
 * core：正對著看的地方有多濃（0 = 全透明）。真的玻璃邊緣光走得比較遠，所以邊緣一圈顏色最深、中間透；
 * edge 越小那一圈越寬。
 * 手機太慢時 stage.pace() 會自動換成一般的半透明材質。
 */
export function glassMaterial({ thickness = 1, depth = 1, tint = '#ffffff', ior = 1.45, roughness = 0.04, dispersion = 0, core = 0.3, edge = 2, glow = 0.35, ...rest } = {}) {
  const m = new MeshPhysicalMaterial({
    transmission: 1,
    thickness,
    ior,
    roughness,
    dispersion,
    attenuationColor: new Color(tint),
    attenuationDistance: depth,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.35,
    ...rest
  })
  m.userData.core = { value: core }
  m.userData.edge = { value: edge }
  m.userData.glow = { value: glow }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCore = m.userData.core
    sh.uniforms.uEdge = m.userData.edge
    sh.uniforms.uGlow = m.userData.glow
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float uCore;\nuniform float uEdge;\nuniform float uGlow;\nvoid main() {')
      // 輪廓最邊邊的法線會背對鏡頭，折射算出來是黑的一條線：把它轉回來一點
      .replace(
        '#include <clearcoat_normal_fragment_maps>',
        `#include <clearcoat_normal_fragment_maps>
        {
          vec3 glassV = normalize(vViewPosition);
          normal = normalize(normal + glassV * max(0.0, 0.06 - dot(normal, glassV)));
          #ifdef USE_CLEARCOAT
            clearcoatNormal = normalize(clearcoatNormal + glassV * max(0.0, 0.06 - dot(clearcoatNormal, glassV)));
          #endif
        }`
      )
      .replace(
        '#include <transmission_fragment>',
        `#ifdef USE_TRANSMISSION
          vec3 glassTint = material.diffuseColor * attenuationColor;
          vec3 glassN = normalize(normal);
          float glassRim = pow(1.0 - saturate(dot(glassN, normalize(vViewPosition))), uEdge);
          material.diffuseColor = mix(vec3(1.0), material.diffuseColor, mix(uCore, 1.0, glassRim));
        #endif
        #include <transmission_fragment>
        #ifdef USE_TRANSMISSION
          // 光從左上進去，在右下那一側的玻璃裡聚成一道亮的顏色
          float glassGlow = pow(saturate(dot(glassN, normalize(vec3(0.42, -0.86, 0.3)))), 2.5);
          totalDiffuse += (glassTint * 0.75 + 0.25) * glassGlow * uGlow;
        #endif`
      )
  }
  return m
}

/**
 * 半透明的東西（棋盤格、影子）平常不會出現在玻璃後面：three 只折射「不透明」的東西。
 * 這裡讓它照樣半透明，但排進不透明那一批，玻璃就看得到、折得到。要自己用 renderOrder 排前後。
 */
export function seeThrough(m) {
  m.transparent = false
  m.blending = CustomBlending
  m.blendSrcAlpha = ZeroFactor
  m.blendDstAlpha = OneFactor
  m.depthWrite = false
  return m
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
    if (sum / frames > 21) {
      if (ratio > 1.2) {
        ratio = Math.max(1, ratio * 0.78)
        renderer.setPixelRatio(ratio)
        renderer.setSize(w, h, false)
      } else plainGlass()
    }
    sum = 0
    frames = 0
  }

  // 還是太慢：玻璃不折射了，改成一般的半透明（少畫一次整個場景）
  let plain = false
  function plainGlass() {
    if (plain) return
    plain = true
    scene.traverse((o) => {
      const m = o.material
      if (!m?.transmission) return
      m.transmission = 0
      m.dispersion = 0
      m.transparent = true
      m.opacity = m.userData.plain ?? 0.8
      if (!m.vertexColors && !o.isInstancedMesh) m.color.copy(m.attenuationColor)
    })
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

/** 有 WebGL 就用玻璃的舞台，沒有就用 2D 畫布的（貪吃蛇和 404 有自己的平面版，直接用 createStage） */
export function createStageOrFlat(canvas, opts) {
  try {
    return createStage(canvas, opts)
  } catch (e) {
    console.warn('沒有 WebGL，改用平面塗色', e)
    return createFlatStage(canvas, opts)
  }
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

const spotAt = new Vector3()
/** 場景裡的一個點在螢幕哪裡、寬 w 高 h（場景單位）的東西看起來多大：給頁面上的替身飛過去用（src/eggs/portal.js） */
export function screenSpot(camera, canvas, p, w, h = w) {
  const r = canvas.getBoundingClientRect()
  camera.updateMatrixWorld()
  const px = r.height / (2 * Math.tan((camera.fov * Math.PI) / 360) * spotAt.copy(p).distanceTo(camera.position))
  spotAt.copy(p).project(camera)
  return { x: r.left + ((spotAt.x + 1) / 2) * r.width, y: r.top + ((1 - spotAt.y) / 2) * r.height, w: w * px, h: h * px }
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

/** 圓角的玻璃框（平放，底是 y = 0）：外框 w × d，t 是框多寬，h 多高 */
export function rimGeometry(w, d, t, h, r, bevel = 0.14) {
  const path = (p, w, d, r) => {
    const x = -w / 2
    const y = -d / 2
    p.moveTo(x + r, y)
    p.lineTo(x + w - r, y)
    p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
    p.lineTo(x + w, y + d - r)
    p.absarc(x + w - r, y + d - r, r, 0, Math.PI / 2, false)
    p.lineTo(x + r, y + d)
    p.absarc(x + r, y + d - r, r, Math.PI / 2, Math.PI, false)
    p.lineTo(x, y + r)
    p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
    return p
  }
  const s = path(new Shape(), w, d, r)
  s.holes.push(path(new Path(), w - t * 2, d - t * 2, Math.max(0.05, r - t)))
  const g = new ExtrudeGeometry(s, { depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments: 14 })
  g.rotateX(-Math.PI / 2)
  g.translate(0, bevel, 0)
  return g
}

// 圓角長方形繞一圈：每個點記圓角的圓心和朝外的方向，直的邊就是兩個圓角之間那一格
function loop(w, d, r, seg) {
  const out = []
  for (const [x, z, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]])
    for (let i = 0; i <= seg; i++) {
      const a = (a0 + i / seg) * (Math.PI / 2)
      out.push([x * (w / 2 - r), z * (d / 2 - r), Math.cos(a), Math.sin(a)])
    }
  return out
}
// 剖面 [往外多少, 高度, 法線往外, 法線往上] 沿著 loop 掃一圈，法線直接算，轉角和倒角都是順的
function sweep(path, r, profile, cap) {
  const pos = []
  const nor = []
  const idx = []
  const P = profile.length
  for (const [cx, cz, nx, nz] of path)
    for (const [o, y, no, ny] of profile) {
      pos.push(cx + nx * (r + o), y, cz + nz * (r + o))
      nor.push(nx * no, ny, nz * no)
    }
  const N = path.length
  for (let i = 0; i < N; i++)
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j
      const b = ((i + 1) % N) * P + j
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  if (cap != null) {
    pos.push(0, cap, 0)
    nor.push(0, 1, 0)
    for (let i = 0; i < N; i++) idx.push(N * P, ((i + 1) % N) * P, i * P)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}
const arc = (o, y, b, a0, a1, n = 6) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n
    return [o + Math.cos(a) * b, y + Math.sin(a) * b, Math.cos(a), Math.sin(a)]
  })
/** 跟 slabGeometry 一樣的圓角板子（上面是 y = 0），側面和倒角是順的，沒有一格一格的面 */
export function softSlab(w, d, h, r, b = 0.18, seg = 14) {
  const q = Math.PI / 2
  return sweep(loop(w, d, r, seg), r, [...arc(-b, -b, b, q, 0), ...arc(-b, -h + b, b, 0, -q)], 0)
}
/** 跟 rimGeometry 一樣的玻璃框（底是 y = 0），轉角是順的、沒有接縫 */
export function softRim(w, d, t, h, r, b = 0.14, seg = 14) {
  const q = Math.PI / 2
  const p = [...arc(-b, b, b, -q, 0), ...arc(-b, h - b, b, 0, q), ...arc(-t + b, h - b, b, q, q * 2), ...arc(-t + b, b, b, q * 2, q * 3)]
  return sweep(loop(w, d, r, seg), r, [...p, p[0]].reverse())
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
