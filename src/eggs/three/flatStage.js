// 沒有 WebGL 的裝置（有些學校電腦、省電的瀏覽器）用的舞台：同一個場景，改用 2D 畫布一面一面塗。
// 沒有折射和影子，玻璃變成實心的顏色，但形狀、鏡頭和玩法都一樣，還是玩得到。
// 前後順序：先看 mesh.userData.layer（小的先畫），同一層再照遠近。
// 材質可以寫 userData.flat = 0–1（在這裡要多透明，杯子才看得到裡面）；userData.flatHide = true 不畫。
import { Color, DirectionalLight, DoubleSide, HemisphereLight, Matrix4, PerspectiveCamera, Scene, SRGBColorSpace, Vector3 } from 'three'

export function createFlatStage(canvas, { fov = 30 } = {}) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('沒有畫布可以用')
  const scene = new Scene()
  const camera = new PerspectiveCamera(fov, 1, 0.1, 4000)
  const hemi = new HemisphereLight(0xffffff, 0x9a98a8, 0.7)
  const sun = new DirectionalLight(0xffffff, 2.1)
  scene.add(sun, sun.target)
  const ratio = Math.min(devicePixelRatio || 1, 1.5)
  let w = 0
  let h = 0
  function resize() {
    const cw = canvas.clientWidth || 1
    const ch = canvas.clientHeight || 1
    if (cw === w && ch === h) return false
    w = cw
    h = ch
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    return true
  }

  const mvp = new Matrix4()
  const world = new Matrix4()
  const inst = new Matrix4()
  const light = new Vector3()
  const tmp = new Color()
  const rgb = {}
  let sx = new Float32Array(3000)
  let sy = new Float32Array(3000)
  let sz = new Float32Array(3000)
  let wx = new Float32Array(3000)
  let wy = new Float32Array(3000)
  let wz = new Float32Array(3000)
  const faces = []
  let used = 0

  function push(o, m, geo) {
    const pos = geo.attributes.position
    const n = pos.count
    if (n > sx.length) [sx, sy, sz, wx, wy, wz] = [sx, sy, sz, wx, wy, wz].map(() => new Float32Array(n * 2))
    const e = world.elements
    mvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world)
    const p = mvp.elements
    const a = pos.array
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const x = a[j]
      const y = a[j + 1]
      const z = a[j + 2]
      const q = p[3] * x + p[7] * y + p[11] * z + p[15]
      sx[i] = ((p[0] * x + p[4] * y + p[8] * z + p[12]) / q + 1) * 0.5 * canvas.width
      sy[i] = (1 - (p[1] * x + p[5] * y + p[9] * z + p[13]) / q) * 0.5 * canvas.height
      sz[i] = q
      wx[i] = e[0] * x + e[4] * y + e[8] * z + e[12]
      wy[i] = e[1] * x + e[5] * y + e[9] * z + e[13]
      wz[i] = e[2] * x + e[6] * y + e[10] * z + e[14]
    }
    const idx = geo.index?.array
    const count = Math.min(idx ? idx.length : n, geo.drawRange.count)
    const two = m.side === DoubleSide
    const layer = o.userData.layer ?? 5
    const alpha = m.userData.flat ?? (m.transparent ? m.opacity : 1)
    tmp.copy(m.color)
    if (m.transmission && m.userData.flat == null) tmp.lerp(m.attenuationColor, 0.5)
    tmp.getRGB(rgb, SRGBColorSpace)
    const glow = m.isMeshBasicMaterial ? 1 : 0
    const { r, g, b } = rgb
    for (let i = 0; i < count; i += 3) {
      const i0 = idx ? idx[i] : i
      const i1 = idx ? idx[i + 1] : i + 1
      const i2 = idx ? idx[i + 2] : i + 2
      if (sz[i0] < 0.1 || sz[i1] < 0.1 || sz[i2] < 0.1) continue
      const area = (sx[i1] - sx[i0]) * (sy[i2] - sy[i0]) - (sx[i2] - sx[i0]) * (sy[i1] - sy[i0])
      if (area > -0.02 && (!two || area < 0.02)) continue
      // 面的方向 → 亮度
      const ax = wx[i1] - wx[i0]
      const ay = wy[i1] - wy[i0]
      const az = wz[i1] - wz[i0]
      const bx = wx[i2] - wx[i0]
      const by = wy[i2] - wy[i0]
      const bz = wz[i2] - wz[i0]
      let nx = ay * bz - az * by
      let ny = az * bx - ax * bz
      let nz = ax * by - ay * bx
      const l = (Math.hypot(nx, ny, nz) || 1) * (area > 0 ? -1 : 1)
      nx /= l
      ny /= l
      nz /= l
      const s = glow || 0.66 + 0.1 * ny + 0.3 * Math.max(0, nx * light.x + ny * light.y + nz * light.z)
      const shine = glow ? 0 : Math.max(0, nx * light.x + ny * light.y + nz * light.z - 0.93) * 2.5
      const f = (faces[used] ??= { p: new Float32Array(6) })
      used++
      f.p[0] = sx[i0]
      f.p[1] = sy[i0]
      f.p[2] = sx[i1]
      f.p[3] = sy[i1]
      f.p[4] = sx[i2]
      f.p[5] = sy[i2]
      f.k = layer * 1e5 - (sz[i0] + sz[i1] + sz[i2]) / 3
      f.a = alpha
      f.c = `rgb(${shade(r, s, shine)} ${shade(g, s, shine)} ${shade(b, s, shine)})`
      f.map = null
    }
  }
  const shade = (v, s, shine) => Math.round(Math.min(1, v * s + shine) * 255)

  // 有貼圖的平面（桌面的線、地上的影子）：切成小格子，一格一格貼
  function pushMap(o, m) {
    const { width, height } = o.geometry.parameters
    const n = m.userData.cells ?? 1
    mvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world)
    const v = new Vector3()
    const at = (i, j) => {
      v.set((i / n - 0.5) * width, (0.5 - j / n) * height, 0).applyMatrix4(mvp)
      return [((v.x + 1) / 2) * canvas.width, ((1 - v.y) / 2) * canvas.height]
    }
    const grid = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => at(i, j)))
    faces[used] ??= { p: new Float32Array(6) }
    Object.assign(faces[used++], { k: (o.userData.layer ?? 5) * 1e5, a: m.opacity, map: m.map.image, grid, n, bleed: m.userData.bleed ?? 0.06 })
  }
  function paintMap(f) {
    const { map, grid, n, bleed } = f
    const s = map.width / n
    const t = map.height / n // 貼圖不一定是正方形（獎座底座的字）
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const [a, b, c, d] = [grid[j][i], grid[j][i + 1], grid[j + 1][i], grid[j + 1][i + 1]]
        // 用左上三個角算變形，再剪成四邊形
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(a[0], a[1])
        ctx.lineTo(b[0], b[1])
        ctx.lineTo(d[0], d[1])
        ctx.lineTo(c[0], c[1])
        ctx.clip()
        ctx.transform((b[0] - a[0]) / s, (b[1] - a[1]) / s, (c[0] - a[0]) / t, (c[1] - a[1]) / t, a[0], a[1])
        ctx.drawImage(map, i * s, j * t, s, t, -0.5, -0.5, s * (1 + bleed) + 1, t * (1 + bleed) + 1)
        ctx.restore()
      }
  }

  function render() {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    light.copy(sun.position).sub(sun.target.position).normalize()
    used = 0
    scene.traverseVisible((o) => {
      const m = o.material
      if (!o.isMesh || !m || m.userData.flatHide || m.isShadowMaterial) return
      world.copy(o.matrixWorld)
      if (m.map) return pushMap(o, m)
      if (!o.isInstancedMesh) return push(o, m, o.geometry)
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, inst)
        if (inst.elements[0] < 0.02) continue
        world.multiplyMatrices(o.matrixWorld, inst)
        push(o, m, o.geometry)
      }
    })
    const list = faces.slice(0, used).sort((a, b) => a.k - b.k)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.lineWidth = 0.9
    ctx.lineJoin = 'round'
    for (const f of list) {
      ctx.globalAlpha = f.a
      if (f.map) {
        paintMap(f)
        continue
      }
      const { p } = f
      ctx.fillStyle = f.c
      ctx.beginPath()
      ctx.moveTo(p[0], p[1])
      ctx.lineTo(p[2], p[3])
      ctx.lineTo(p[4], p[5])
      ctx.closePath()
      ctx.fill()
      if (f.a === 1) {
        // 相鄰的面之間會有一條細縫，用同色的線補起來
        ctx.strokeStyle = f.c
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }

  return { lite: true, renderer: null, scene, camera, sun, hemi, resize, pace() {}, dispose() {}, render, size: () => ({ w, h }) }
}
