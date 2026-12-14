<script setup>
// 滾輪數字：每一位數是一條 0～9 的直條，轉到目標數字停下來（像里程表）。
// 高位數轉比較多圈、比較晚停，看起來是一位一位「卡」到位。
// 等載入畫面收起來才開始轉；「減少動態效果」打開時直接顯示。
import { reducedMotion } from '@/utils/motion'
import { computed, onMounted, ref, watch } from 'vue'
import { splashDone } from '@/utils/splash'

const props = defineProps({
  value: { type: Number, required: true }
})

const digits = computed(() => String(Math.max(0, props.value)).split('').map(Number))
const started = ref(false)
const reduced = typeof window !== 'undefined' && reducedMotion()

onMounted(async () => {
  await splashDone()
  requestAnimationFrame(() => (started.value = true))
})
// 數字改變（例如資料晚到）時重新轉一次
watch(digits, () => {
  if (!started.value) return
  started.value = false
  requestAnimationFrame(() => requestAnimationFrame(() => (started.value = true)))
})

// 每一條多轉兩圈（20 格）再停到目標；越左邊（高位）越晚停
const COLUMN = [...Array(30).keys()].map((n) => n % 10)
function columnStyle(d, i) {
  const n = digits.value.length
  const target = started.value || reduced ? 20 + d : 0
  return {
    transform: `translateY(${-target}em)`,
    transitionDuration: reduced ? '0s' : `${1.4 + (n - 1 - i) * 0.25}s`
  }
}
</script>

<template>
  <span class="rolling" :aria-label="String(value)">
    <span v-for="(d, i) in digits" :key="`${digits.length}-${i}`" class="window" aria-hidden="true">
      <span class="column" :style="columnStyle(d, i)">
        <span v-for="(n, k) in COLUMN" :key="k" class="digit">{{ n }}</span>
      </span>
    </span>
  </span>
</template>

<style scoped>
.rolling {
  display: inline-flex;
}
.window {
  display: inline-block;
  height: 1em;
  overflow: hidden;
  /* 上下邊緣淡出，看起來像圓筒在轉 */
  -webkit-mask-image: linear-gradient(transparent, #000 12%, #000 88%, transparent);
  mask-image: linear-gradient(transparent, #000 12%, #000 88%, transparent);
}
.column {
  display: flex;
  flex-direction: column;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
}
.digit {
  display: block;
  height: 1em;
  line-height: 1;
  text-align: center;
  background: inherit;
  -webkit-background-clip: text;
  background-clip: text;
}
</style>
