// 互動動畫用的 Vue 指令。全部都只改 CSS 變數或 transform，不會觸發重新排版。
//   v-reveal="延遲毫秒"  捲到畫面裡才淡入
//   v-spotlight        把游標位置寫進 --mx / --my（光暈、發光邊框用）
//   v-tilt             滑鼠移動時卡片微微傾斜（3D）
//   v-magnetic         按鈕被游標「吸」過去一點

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
// 只有滑鼠（不是觸控）才做跟著游標的效果
const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches

let observer
function getObserver() {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in')
            observer.unobserve(entry.target)
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
    )
  }
  return observer
}

export const reveal = {
  mounted(el, binding) {
    if (reducedMotion() || !('IntersectionObserver' in window)) return
    if (binding.value) el.style.setProperty('--d', `${binding.value}ms`)
    el.classList.add('reveal')
    getObserver().observe(el)
  },
  unmounted(el) {
    observer?.unobserve(el)
  }
}

// 用 requestAnimationFrame 合併 pointermove，一個畫格最多更新一次
function onPointer(el, handler) {
  let frame = 0
  let last
  const move = (e) => {
    last = e
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0
        handler(last, el.getBoundingClientRect())
      })
    }
  }
  el.addEventListener('pointermove', move)
  return () => {
    cancelAnimationFrame(frame)
    el.removeEventListener('pointermove', move)
  }
}

export const spotlight = {
  mounted(el) {
    if (!finePointer()) return
    el._offSpot = onPointer(el, (e, r) => {
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    })
  },
  unmounted(el) {
    el._offSpot?.()
  }
}

export const tilt = {
  mounted(el, binding) {
    if (!finePointer() || reducedMotion()) return
    const max = binding.value ?? 7
    el.style.transformStyle = 'preserve-3d'
    el.style.willChange = 'transform'
    const off = onPointer(el, (e, r) => {
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      el.style.transition = 'transform 0.12s ease-out'
      el.style.transform = `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`
    })
    const leave = () => {
      el.style.transition = 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)'
      el.style.transform = ''
    }
    el.addEventListener('pointerleave', leave)
    el._offTilt = () => {
      off()
      el.removeEventListener('pointerleave', leave)
    }
  },
  unmounted(el) {
    el._offTilt?.()
  }
}

export const magnetic = {
  mounted(el, binding) {
    if (!finePointer() || reducedMotion()) return
    const strength = binding.value ?? 0.3
    const off = onPointer(el, (e, r) => {
      const x = e.clientX - (r.left + r.width / 2)
      const y = e.clientY - (r.top + r.height / 2)
      el.style.transition = 'transform 0.15s ease-out'
      el.style.transform = `translate(${x * strength}px, ${y * strength}px)`
    })
    const leave = () => {
      el.style.transition = 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)'
      el.style.transform = ''
    }
    el.addEventListener('pointerleave', leave)
    el._offMag = () => {
      off()
      el.removeEventListener('pointerleave', leave)
    }
  },
  unmounted(el) {
    el._offMag?.()
  }
}

export default {
  install(app) {
    app.directive('reveal', reveal)
    app.directive('spotlight', spotlight)
    app.directive('tilt', tilt)
    app.directive('magnetic', magnetic)
  }
}
