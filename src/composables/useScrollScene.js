// Apple 官網那種「畫面釘住、捲動推動畫」的段落用的。
//   外層是一段很高的區塊（例如 250vh），裡面的舞台 position: sticky 釘在畫面上；
//   捲過這段區塊的進度（0 → 1）寫進外層的 CSS 變數 --p，動畫直接用 calc(var(--p) ...) 寫在 CSS 裡，
//   不用每一格都讓 Vue 重新渲染。
// 「減少動態效果」打開時不釘住、--p 固定是 1（直接顯示最後的樣子），reduced 會是 true。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { reducedMotion } from '@/utils/motion'

export function useScrollScene(elRef, { onProgress } = {}) {
  const reduced = ref(false)
  let frame = 0

  function update() {
    frame = 0
    const el = elRef.value
    if (!el) return
    const r = el.getBoundingClientRect()
    const total = el.offsetHeight - window.innerHeight
    const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : r.top < window.innerHeight ? 1 : 0
    el.style.setProperty('--p', p.toFixed(4))
    onProgress?.(p)
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update)
  }

  onMounted(() => {
    reduced.value = reducedMotion()
    if (reduced.value) {
      elRef.value?.style.setProperty('--p', '1')
      return
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', schedule)
    window.removeEventListener('resize', schedule)
  })

  return { reduced, refresh: schedule }
}
