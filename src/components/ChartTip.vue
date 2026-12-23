<script setup>
// 圖表共用的說明小卡（v-tip，見 src/directives/tip.js）：深色實心，跟玻璃卡片分得開，數字最大
import { nextTick, ref, watch } from 'vue'
import { tip } from '@/directives/tip'

const box = ref(null)
const pos = ref({ x: 0, y: 0 })
// 第一次出現直接到位，之後換格才用滑的
const placed = ref(false)
watch(() => tip.on, (v) => v || (placed.value = false))
// 放在滑鼠右上方；快超出畫面就換到左邊、下面
function fit() {
  const el = box.value
  if (!el) return
  const w = el.offsetWidth
  const h = el.offsetHeight
  const gap = tip.touch ? 10 : 14
  let x = tip.touch ? tip.x - w / 2 : tip.x + gap
  if (x + w > innerWidth - 8) x = tip.touch ? innerWidth - w - 8 : tip.x - gap - w
  let y = tip.y - h - gap
  if (y < 8) y = tip.y + gap + 8
  pos.value = { x: Math.max(8, x), y }
  if (!placed.value) requestAnimationFrame(() => (placed.value = tip.on))
}
watch(() => [tip.on, tip.x, tip.y, tip.data], () => tip.on && nextTick(fit), { flush: 'post' })
</script>

<template>
  <Teleport to="body">
    <Transition name="ctip">
      <div v-if="tip.on && tip.data" ref="box" class="ctip" :class="{ 'is-touch': tip.touch && placed }" role="tooltip" :style="{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` }">
        <div class="ctip-in">
          <p class="ctip-title">{{ tip.data.title }}</p>
          <dl v-if="tip.data.rows?.length" class="ctip-rows">
            <div v-for="r in tip.data.rows" :key="r[0]">
              <dt><i v-if="r[2]" class="ctip-key" :class="r[2]"></i>{{ r[0] }}</dt>
              <dd class="num">{{ r[1] }}</dd>
            </div>
          </dl>
          <p v-if="tip.data.note" class="ctip-note">{{ tip.data.note }}</p>
          <p v-if="tip.link" class="ctip-go">再點一次打開</p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style>
/* 手指按住圖表時不要選到字 */
[data-tip] {
  -webkit-user-select: none;
  user-select: none;
}
.ctip {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 400;
  max-width: min(280px, calc(100vw - 16px));
  pointer-events: none;
}
.ctip.is-touch {
  transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
}
@media (prefers-reduced-motion: reduce) {
  .ctip.is-touch {
    transition: none;
  }
}
.ctip-in {
  padding: 11px 14px 12px;
  border-radius: 14px;
  background: #1a1822;
  color: #fff;
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.24), inset 0 0 0 1px rgb(255 255 255 / 0.1);
}
.ctip-title {
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.4;
}
.ctip-rows {
  display: grid;
  gap: 3px;
  margin: 6px 0 0;
}
.ctip-rows > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 22px;
  font-size: 0.8125rem;
}
.ctip-rows dt {
  color: rgb(255 255 255 / 0.68);
}
.ctip-rows dd {
  margin: 0;
  font-weight: 700;
  white-space: nowrap;
}
.ctip-note {
  margin-top: 6px;
  font-size: 0.75rem;
  line-height: 1.5;
  color: rgb(255 255 255 / 0.68);
}
.ctip-go {
  margin-top: 6px;
  font-size: 0.75rem;
  font-weight: 700;
}
.ctip-enter-active .ctip-in {
  transition: opacity 120ms ease, transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.ctip-leave-active .ctip-in {
  transition: opacity 90ms ease;
}
.ctip-enter-active,
.ctip-leave-active {
  transition: opacity 160ms;
}
.ctip-enter-from .ctip-in {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
}
.ctip-leave-to .ctip-in {
  opacity: 0;
}
</style>
