<script setup>
// 彩蛋：科主任的人形立牌 3D 版（可以轉、可以放大縮小）。
// 立牌的輪廓（standee-points.json，單位是公尺，腳底 y = 0）擠出成有厚度的板子，正面貼照片（public/images/eggs/standee.webp），
// 側面、背面是白色珍珠板，後面有一支撐腳。three.js 只在打開這個彩蛋時才下載。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useEggStage } from '@/eggs/stage'
import { arrive, cancel, flying } from '@/eggs/portal'
import POINTS from '@/eggs/standee-points.json'
import { unlock } from '@/eggs'

useEggStage()
const emit = defineEmits(['close'])
const host = ref(null)
const spinning = ref(true)
const ready = ref(false)
const failed = ref(false)

const DEPTH = 0.035 // 板子厚度
let cleanup = () => {}
let api = null

onMounted(async () => {
  unlock('standee')
  window.addEventListener('keydown', onKey)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  spinning.value = !reduce
  try {
    const THREE = await import('three')
    const { screenSpot } = await import('@/eggs/three/stage3d')
    const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
    if (!host.value) return
    const el = host.value
    const size = () => [el.clientWidth || 1, el.clientHeight || 1]

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }) // 背景透明，底色跟著網站黑底／白底
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(...size())
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const [w, h] = size()
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100)
    // 從教師卡片跳過來：先從正面看，接上之後鏡頭再繞到旁邊
    const side = new THREE.Vector3(1.7, 1.25, 3.4)
    let swing = flying.value ? 0 : 1
    camera.position.set(...(flying.value ? [0, 0.9, 3.8] : side))

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.target.set(0, 0.9, 0)
    controls.minDistance = 1.6
    controls.maxDistance = 7
    controls.maxPolarAngle = Math.PI * 0.52
    controls.autoRotate = spinning.value
    controls.autoRotateSpeed = 0.9

    // 燈光
    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.1))
    const key = new THREE.DirectionalLight(0xffffff, 2.2)
    key.position.set(-3, 4.2, 3)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    Object.assign(key.shadow.camera, { near: 0.5, far: 18, left: -3, right: 3, top: 4, bottom: -1 })
    key.shadow.bias = -0.0003
    key.shadow.radius = 4
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xffffff, 0.8)
    rim.position.set(1.5, 3, -3.2)
    scene.add(rim)

    // 地板：只畫影子
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.32 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    // 立牌：輪廓擠出成板子，正面貼照片
    const shape = new THREE.Shape(POINTS.map(([x, y]) => new THREE.Vector2(x, y)))
    let geo = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 2 })
    geo = geo.toNonIndexed()
    geo.computeVertexNormals()
    geo.computeBoundingBox()
    const bb = geo.boundingBox
    const sx = bb.max.x - bb.min.x
    const sy = bb.max.y - bb.min.y
    const zmid = (bb.max.z + bb.min.z) / 2
    const pos = geo.attributes.position
    const nor = geo.attributes.normal
    const uv = geo.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / sx, (pos.getY(i) - bb.min.y) / sy)
    // 每個三角形分材質：0 正面照片、1 側面、2 背面
    geo.clearGroups()
    for (let i = 0; i < pos.count; i += 3) {
      const nz = (nor.getZ(i) + nor.getZ(i + 1) + nor.getZ(i + 2)) / 3
      const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3
      geo.addGroup(i, 3, nz > 0.6 && cz > zmid ? 0 : nz < -0.6 && cz < zmid ? 2 : 1)
    }
    const tex = await new THREE.TextureLoader().loadAsync('/images/eggs/standee.webp')
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const photo = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 })
    const board = new THREE.MeshStandardMaterial({ color: new THREE.Color().setScalar(0.92), roughness: 0.78 }) // 白色珍珠板
    const standee = new THREE.Mesh(geo, [photo, board, board])
    standee.castShadow = true
    standee.position.z = -DEPTH / 2
    scene.add(standee)

    // 背後的撐腳
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.95, 0.012), board)
    strut.position.set(0, 0.43, -0.33)
    strut.rotation.x = -0.52
    strut.castShadow = true
    scene.add(strut)

    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      standee.visible = strut.visible = !flying.value
      if (!flying.value && swing < 1) {
        swing = Math.min(1, swing + 1 / 60)
        const e = swing * swing * (3 - 2 * swing)
        const a = Math.atan2(side.x, side.z) * e
        const far = 3.8 + (Math.hypot(side.x, side.z) - 3.8) * e
        camera.position.set(Math.sin(a) * far, 0.9 + (side.y - 0.9) * e, Math.cos(a) * far)
      }
      controls.enabled = swing >= 1
      controls.autoRotate = spinning.value && swing >= 1
      controls.update()
      renderer.render(scene, camera)
    }
    loop()
    const onResize = () => {
      const [cw, ch] = size()
      camera.aspect = cw / ch
      camera.updateProjectionMatrix()
      renderer.setSize(cw, ch)
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(el)

    api = {
      spin(on) {
        controls.autoRotate = on
      },
      front() {
        controls.autoRotate = false
        camera.position.set(0, 1.1, 3.3)
        controls.target.set(0, 0.9, 0)
      }
    }
    ready.value = true
    arrive(() => screenSpot(camera, el, new THREE.Vector3(0, sy / 2, DEPTH / 2), sx, sy))
    cleanup = () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      controls.dispose()
      geo.dispose()
      tex.dispose()
      photo.dispose()
      board.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  } catch (err) {
    console.error(err)
    cancel()
    failed.value = true
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  cancel()
  setTimeout(cleanup, 600) // 畫面縮回去之後再收
})

function onKey(e) {
  if (e.key === 'Escape') emit('close')
}
function toggleSpin() {
  spinning.value = !spinning.value
  api?.spin(spinning.value)
}
function front() {
  spinning.value = false
  api?.front()
}
</script>

<template>
  <div class="egg" role="dialog" aria-modal="true" aria-label="主任立牌">
    <header class="egg-top">
      <span class="egg-tag">TCIVS / CSE <b>—</b> STANDEE.3D</span>
      <button class="egg-close" aria-label="關閉" @click="emit('close')"><span class="key">ESC</span>×</button>
    </header>
    <div ref="host" class="stage" data-cursor="拖曳旋轉">
      <p v-if="failed" class="stage-msg">這台裝置顯示不了 3D</p>
      <p v-else-if="!ready" class="stage-msg num">載入中…</p>
    </div>
    <footer class="egg-foot">
      <span class="hint">拖曳旋轉・滾輪或兩指縮放</span>
      <span class="ctrl">
        <button type="button" class="btn btn--sm" :class="{ 'btn--plain': !spinning }" :aria-pressed="spinning" :disabled="!ready" @click="toggleSpin">自動旋轉</button>
        <button type="button" class="btn btn--sm btn--plain" :disabled="!ready" @click="front">正面</button>
      </span>
    </footer>
  </div>
</template>

<style scoped>
.egg {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  padding: calc(env(safe-area-inset-top) + 16px) var(--gutter) calc(env(safe-area-inset-bottom) + 16px);
  background: var(--bg);
  color: var(--ink);
  animation: egg-in var(--dur-3) var(--ease-out);
}
@keyframes egg-in {
  from {
    clip-path: circle(0 at var(--egg-x, 50%) var(--egg-y, 50%));
  }
  to {
    clip-path: circle(var(--egg-r, 150%) at var(--egg-x, 50%) var(--egg-y, 50%));
  }
}
.egg-top,
.egg-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.egg-top {
  padding-bottom: 14px;
  border-bottom: 2px solid var(--ink);
}
.egg-foot {
  flex-wrap: wrap;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.egg-tag {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  color: var(--ink-3);
}
.egg-tag b {
  color: var(--ink);
}
.egg-close {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: var(--clear);
  box-shadow: var(--clear-edge);
  color: inherit;
  font-size: 1.25rem;
  line-height: 1;
}
.egg-close:hover {
  border-color: var(--ink);
}
.key {
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  color: var(--ink-3);
}
.stage {
  position: relative;
  flex: 1;
  min-height: 0;
  touch-action: none; /* 手指拖曳是轉立牌，不是捲動頁面 */
}
.stage :deep(canvas) {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
.stage-msg {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--ink-3);
  font-size: 0.875rem;
}
.hint {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.ctrl {
  display: flex;
  gap: 8px;
}
@media (prefers-reduced-motion: reduce) {
  .egg {
    animation: none;
  }
}
</style>
