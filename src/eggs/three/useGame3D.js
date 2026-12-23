// 3D 小遊戲共用的骨架：打開才下載 3D、每一格更新、切換黑白底換顏色、關掉時收乾淨。
// load() 回傳 { render(dt, now), setColors, dispose }；frame(dt, now, view) 每一格叫一次。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { arrive, cancel } from '@/eggs/portal'

// actor = false：不是從頁面跳進來的畫面（例如拿起來看的蛋），不要碰正在飛的替身。
export function useGame3D(load, frame, { actor = true } = {}) {
  const mode = ref('loading') // loading | on | failed（下載失敗：斷線，或網站剛更新；沒有 WebGL 的話 stage3d 會改用平面版）
  let view = null
  let raf = 0
  let last = 0
  let gone = false
  let mo = null
  function loop() {
    if (gone) return
    const now = performance.now()
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60
    last = now
    try {
      frame(dt, now, view)
    } catch (e) {
      console.warn('3D 畫面出錯', e)
      mode.value = 'failed'
      return
    }
    raf = requestAnimationFrame(loop)
  }
  onMounted(async () => {
    try {
      const v = await load()
      if (gone) return v.dispose()
      view = v
      mode.value = 'on'
      mo = new MutationObserver(() => view.setColors())
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
      loop()
      // 從頁面跳過來的替身：告訴它真的那個東西在哪裡（view.spot 沒有的話直接換）
      if (actor) arrive(() => view?.spot?.())
    } catch (e) {
      console.warn('3D 畫面開不起來', e)
      if (actor) cancel()
      if (!gone) mode.value = 'failed'
    }
  })
  onBeforeUnmount(() => {
    gone = true
    if (actor) cancel()
    cancelAnimationFrame(raf)
    mo?.disconnect()
    // 關掉時畫面還會縮回去半秒，等它縮完再收
    setTimeout(() => view?.dispose(), 600)
  })
  return { mode, view: () => view }
}
