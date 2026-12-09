// 互動動畫用的 Vue 指令。全部都只改 CSS 變數或 transform，不會觸發重新排版。
//   v-reveal="延遲毫秒"  捲到畫面裡才往上浮＋淡入（動畫在 base.css 的 .reveal）
//   v-spotlight        把游標位置寫進 --mx / --my（深色區塊的光暈和網格用）
//   v-magnetic         按鈕被游標輕輕「吸」過去一點
//   v-scramble         標題進場時「解碼」：先顯示亂碼，再從左到右一個字一個字變成真正的字
// 跟著游標的效果只在有滑鼠的電腦上做；「減少動態效果」打開時全部不做。

import { splashDone } from '@/utils/splash'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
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
      { rootMargin: '0px 0px -10% 0px', threshold: 0.01 }
    )
  }
  return observer
}

export const reveal = {
  mounted(el, binding) {
    if (reducedMotion() || !('IntersectionObserver' in window)) return
    // 延遲最多 400ms：清單很長時，後面的不會等太久
    if (binding.value) el.style.setProperty('--d', `${Math.min(binding.value, 400)}ms`)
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

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'

export const magnetic = {
  mounted(el, binding) {
    if (!finePointer() || reducedMotion()) return
    const strength = binding.value ?? 0.25
    const off = onPointer(el, (e, r) => {
      const x = e.clientX - (r.left + r.width / 2)
      const y = e.clientY - (r.top + r.height / 2)
      el.style.transition = `transform 0.3s ${EASE_OUT}`
      el.style.transform = `translate(${x * strength}px, ${y * strength}px)`
    })
    // 放開時慢慢回到原位（不回彈），比較像真的東西
    const leave = () => {
      el.style.transition = `transform 0.7s ${EASE_OUT}`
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

// 亂碼字元：中文字用全形的，寬度才不會跳來跳去
const GLYPHS_WIDE = '０１＜＞／＃＊＋＝％＄＆｛｝▓▒░'
const GLYPHS_NARROW = '01<>/#*+=%$&{}'
const isWide = (c) => c.charCodeAt(0) > 0x2e80
const pick = (set) => set[Math.floor(Math.random() * set.length)]

let scrambleObserver
function onVisible(el, fn) {
  if (!scrambleObserver) {
    scrambleObserver = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          scrambleObserver.unobserve(e.target)
          e.target._onVisible?.()
        }
      }
    })
  }
  el._onVisible = fn
  scrambleObserver.observe(el)
}

export const scramble = {
  mounted(el) {
    if (reducedMotion() || !('IntersectionObserver' in window)) return
    // 只處理純文字的元素：直接改同一個文字節點，Vue 之後要更新文字也不會衝突
    const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.data.trim())
    if (!node) return
    const final = node.data
    const chars = [...final]
    const garble = () => chars.map((c) => (c.trim() ? pick(isWide(c) ? GLYPHS_WIDE : GLYPHS_NARROW) : c)).join('')
    node.data = garble()
    let written = node.data

    onVisible(el, async () => {
      await splashDone()
      const start = performance.now()
      const STEP = 55 // 每個字晚多久解開
      const HOLD = 260 // 一開始全部亂碼的時間
      let lastSwap = 0
      const tick = (now) => {
        if (node.data !== written) return // Vue 已經換了文字，就交給 Vue
        const t = now - start
        if (now - lastSwap < 50) return requestAnimationFrame(tick) // 亂碼每 50ms 換一次，不要閃太快
        lastSwap = now
        let done = true
        const out = chars
          .map((c, i) => {
            if (!c.trim() || t >= HOLD + i * STEP) return c
            done = false
            return pick(isWide(c) ? GLYPHS_WIDE : GLYPHS_NARROW)
          })
          .join('')
        node.data = written = out
        if (!done) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
  },
  unmounted(el) {
    scrambleObserver?.unobserve(el)
  }
}

export default {
  install(app) {
    app.directive('reveal', reveal)
    app.directive('spotlight', spotlight)
    app.directive('magnetic', magnetic)
    app.directive('scramble', scramble)
  }
}
