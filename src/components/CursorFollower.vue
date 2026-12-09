<script setup>
// 跟著滑鼠、稍微延遲的圓圈。移到可以點的東西上會變大。
// 只在有滑鼠的電腦上出現；手機、觸控和「減少動態效果」都不顯示。
import { onMounted, onBeforeUnmount, ref } from 'vue'

const ring = ref(null)
const enabled = ref(false)

let x = -100
let y = -100
let rx = -100
let ry = -100
let frame = 0
let hovering = false
let pressed = false
let visible = false

function loop() {
  rx += (x - rx) * 0.2
  ry += (y - ry) * 0.2
  const scale = (hovering ? 1.9 : 1) * (pressed ? 0.8 : 1)
  if (ring.value) {
    ring.value.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scale})`
    ring.value.style.opacity = visible ? 1 : 0
  }
  frame = requestAnimationFrame(loop)
}

const CLICKABLE = 'a, button, [role="tab"], label, select, input, textarea, .glow'
const move = (e) => {
  x = e.clientX
  y = e.clientY
  visible = true
}
const over = (e) => {
  hovering = !!e.target.closest?.(CLICKABLE)
  ring.value?.classList.toggle('is-hover', hovering)
}
const down = () => (pressed = true)
const up = () => (pressed = false)
const leave = () => (visible = false)

onMounted(() => {
  const ok =
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!ok) return
  enabled.value = true
  window.addEventListener('pointermove', move, { passive: true })
  window.addEventListener('pointerover', over, { passive: true })
  window.addEventListener('pointerdown', down)
  window.addEventListener('pointerup', up)
  document.documentElement.addEventListener('pointerleave', leave)
  frame = requestAnimationFrame(loop)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerover', over)
  window.removeEventListener('pointerdown', down)
  window.removeEventListener('pointerup', up)
  document.documentElement.removeEventListener('pointerleave', leave)
})
</script>

<template>
  <div v-if="enabled" ref="ring" class="cursor-ring" aria-hidden="true"></div>
</template>

<style scoped>
.cursor-ring {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 100;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  /* 淡紫色：在紫色頁首和白色內容上都看得到，也維持「紫色＝可以點／現在」的意思 */
  border: 1.5px solid var(--brand-light);
  background: rgb(139 108 255 / 0.08);
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.3s, background-color 0.25s, border-color 0.25s;
}
.cursor-ring.is-hover {
  background: rgb(139 108 255 / 0.18);
  border-color: rgb(139 108 255 / 0.5);
}
</style>
