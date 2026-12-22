<script setup>
// 聖誕版的雪（12/23–12/25）：
// - 平常：十幾片淡淡的雪在原地附近慢慢往下飄，不擋點擊
// - 每天第一次打開（記在這台裝置 localStorage cse-xmas-settle；預覽網址每次重新整理都播）：「雪落定」
//   一陣雪從畫面上方落下（約 1.6 秒），卡片上的雪蓋從下往上長出來，首頁的程式碼聖誕樹一行一行長出來，
//   最後 logo 上的聖誕帽掉下來彈一下。播的時候 <html> 加 xmas-settle，各元件的動畫寫在 xmas-settle 底下。
// - 喜歡少一點動畫的人（prefers-reduced-motion）：直接看到積好雪的樣子，不會有落雪。
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { xmasDayKey, xmasPreview } from '@/constants/xmas'
import { reducedMotion } from '@/utils/motion'
import { splashDone } from '@/utils/splash'

const KEY = 'cse-xmas-settle'
const SETTLE_OFF = true
const rnd = (i, n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
const drift = Array.from({ length: 14 }, (_, i) => {
  const s = 3 + Math.round(rnd(i, 1) * 3)
  return {
    left: `${(rnd(i, 2) * 100).toFixed(1)}%`,
    top: `${(rnd(i, 3) * 100).toFixed(1)}%`,
    width: `${s}px`,
    height: `${s}px`,
    animationDuration: `${(9 + rnd(i, 5) * 7).toFixed(1)}s`,
    animationDelay: `-${(rnd(i, 6) * 9).toFixed(1)}s`
  }
})
const fall = Array.from({ length: 44 }, (_, i) => {
  const s = 3 + Math.round(rnd(i + 90, 1) * 4)
  const d = 1.1 + rnd(i + 90, 5) * 0.7
  return {
    left: `${(2 + rnd(i + 90, 2) * 96).toFixed(1)}%`,
    width: `${s}px`,
    height: `${s}px`,
    '--to': `${Math.round(22 + rnd(i + 90, 3) * 50)}vh`,
    animationDuration: `${d.toFixed(2)}s`,
    animationDelay: `${(rnd(i + 90, 6) * 0.7).toFixed(2)}s`
  }
})
const settling = ref(false)
let timer = 0

onMounted(async () => {
  // 2026-12-22：使用者覺得載入後的「雪落定」進場太突兀，先關掉，進場和平常一樣（只留背景飄雪）
  if (SETTLE_OFF) return
  let seen = ''
  try {
    seen = localStorage.getItem(KEY) || ''
  } catch {}
  const day = String(xmasDayKey())
  if (!xmasPreview && seen === day) return
  try {
    localStorage.setItem(KEY, day)
  } catch {}
  await splashDone()
  document.documentElement.classList.add('xmas-settle')
  settling.value = !reducedMotion()
  timer = setTimeout(() => {
    settling.value = false
    document.documentElement.classList.remove('xmas-settle')
  }, 4200)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  document.documentElement.classList.remove('xmas-settle')
})
</script>

<template>
  <div class="xmas-snow" aria-hidden="true">
    <span v-for="(f, i) in drift" :key="i" class="flake" :style="f"></span>
    <template v-if="settling">
      <span v-for="(f, i) in fall" :key="'f' + i" class="flake falling" :style="f"></span>
    </template>
  </div>
</template>

<style scoped>
.xmas-snow {
  position: fixed;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}
.flake {
  position: absolute;
  border-radius: 50%;
  background: var(--xmas-flake);
  animation: xmas-drift linear infinite;
}
@keyframes xmas-drift {
  from {
    transform: translateY(-60px);
  }
  to {
    transform: translateY(60px);
  }
}
/* 雪落定：從畫面上方落到中間附近停住、淡掉 */
.flake.falling {
  top: 0;
  background: var(--xmas-snow);
  box-shadow: 0 0 0 0.5px var(--xmas-snow-edge);
  animation-name: xmas-fall, xmas-land;
  animation-timing-function: cubic-bezier(0.33, 0, 0.25, 1), linear;
  animation-iteration-count: 1;
  animation-fill-mode: both;
}
@keyframes xmas-fall {
  from {
    transform: translateY(-20px);
  }
  to {
    transform: translateY(var(--to));
  }
}
@keyframes xmas-land {
  0% {
    opacity: 0;
  }
  8%,
  85% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .flake {
    animation: none;
  }
}
</style>
