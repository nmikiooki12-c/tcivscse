// 找到彩蛋時，玻璃蛋裡面那個小東西（EggToast.vue）。只畫小東西，底是透明的；玻璃殼是疊在上面的圖，
// 鏡頭、燈光跟畫蛋圖的時候一樣，所以從圖換成 3D 看不出來。沒有 WebGL 就會丟錯，呼叫的人留著圖就好。
import { charmMaterials, eggCamera, makeCharm, paintCharms } from './charms'
import { createStage, cssColor } from './stage3d'

const TURN = Math.PI * 2

export function createEgg3D(canvas, id) {
  const stage = createStage(canvas, { shadow: 3, env: 0.75 })
  const { scene, camera, sun } = stage
  sun.position.set(-3, 6, 6)
  eggCamera(camera)
  const paints = charmMaterials()
  paintCharms(paints, cssColor('--brand'), cssColor('--egg-b', '#e3a53a'))
  const charm = makeCharm(id, paints)
  const rest = charm.position.y
  scene.add(charm)

  let turn = 0 // 轉到哪裡
  let speed = 0
  let y = 0 // 上下晃（彈簧）
  let vy = 0
  let lean = 0
  let vl = 0
  let face = false
  return {
    /** 推一下轉起來；快停的時候會自己轉回正面 */
    spin: (v) => ((speed += v), (face = false)),
    /** 蛋撞到東西：裡面的跟著震一下 */
    jolt: (v, side = 0) => ((vy -= v), (vl += side)),
    render(dt) {
      const h = Math.min(dt, 1 / 30)
      if (!face) {
        speed *= Math.exp(-1.5 * h)
        turn += speed * h
        if (Math.abs(speed) < 3.2) face = true
      } else {
        // 彈簧拉到最近的正面
        const goal = Math.ceil((turn - 0.6) / TURN) * TURN
        speed += ((goal - turn) * 26 - speed * 7.5) * h
        turn += speed * h
      }
      vy += (-y * 210 - vy * 9) * h
      y += vy * h
      vl += (-lean * 160 - vl * 7) * h
      lean += vl * h
      charm.rotation.y = turn
      charm.rotation.z = lean
      charm.position.y = rest + Math.max(-0.16, Math.min(0.16, y))
      stage.resize()
      stage.render()
    },
    dispose: stage.dispose
  }
}
