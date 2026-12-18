<script setup>
// 聖誕節期間的飄雪（src/constants/seasons.js 決定什麼時候出現）。
// 雪是小圓點，只放在深色底（頁尾），淺色底上會像灰塵；不發光；顏色是 currentColor，放在哪裡就跟著那裡的字色。
// 只用 CSS 動畫（容器查詢單位 cqh 讓每片雪都從最上面飄到最下面），不跟著滑鼠、不擋點擊。
// 「減少動態效果」開著時整個不出現。
import { onMounted, ref } from 'vue'
import { reducedMotion } from '@/utils/motion'

const props = defineProps({
  count: { type: Number, default: 28 },
  // 雪片的不透明度上限（淺色底上要淡一點才不像灰塵）
  strength: { type: Number, default: 0.5 }
})

const flakes = ref([])
onMounted(() => {
  if (reducedMotion()) return
  // 位置平均分散一點，不要擠在一起：每片在自己那一段裡隨機
  flakes.value = Array.from({ length: props.count }, (_, i) => {
    const size = Math.random() < 0.7 ? 2 : Math.random() < 0.7 ? 3 : 4
    return {
      left: ((i + Math.random()) / props.count) * 100,
      size,
      dur: 11 + Math.random() * 9 - size,
      delay: -Math.random() * 20,
      sway: (Math.random() - 0.5) * 36,
      op: props.strength * (0.45 + Math.random() * 0.55)
    }
  })
})
</script>

<template>
  <div v-if="flakes.length" class="snow" aria-hidden="true">
    <i
      v-for="(f, i) in flakes"
      :key="i"
      :style="{
        left: `${f.left}%`,
        width: `${f.size}px`,
        height: `${f.size}px`,
        opacity: f.op,
        animationDuration: `${f.dur}s`,
        animationDelay: `${f.delay}s`,
        '--sway': `${f.sway}px`
      }"
    ></i>
  </div>
</template>

<style scoped>
.snow {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  container-type: size;
  pointer-events: none;
}
.snow i {
  position: absolute;
  top: 0;
  background: currentColor;
  border-radius: 50%;
  animation: fall linear infinite;
  will-change: transform;
}
@keyframes fall {
  from {
    transform: translate(0, -8px);
  }
  50% {
    transform: translate(var(--sway), 50cqh);
  }
  to {
    transform: translate(0, calc(100cqh + 8px));
  }
}
:root[data-motion='reduce'] .snow {
  display: none;
}
@media (prefers-reduced-motion: reduce) {
  .snow {
    display: none;
  }
}
</style>
