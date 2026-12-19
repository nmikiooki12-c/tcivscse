<script setup>
// 聖誕版首頁最上面的卡片（12/23–12/25）：聖誕倒數＋一棵用程式碼排成的聖誕樹。電腦和手機同一個版型。
// 松綠的玻璃（liquid glass），頂端一層雪。點樹或「來包禮物」打開 GIFTS.EXE。
// 每天第一次打開（<html> 有 xmas-settle，XmasSnow.vue 加的）：雪落定之後樹一行一行長出來，星星最後亮起。
import { xmasDaysLeft, openGifts } from '@/constants/xmas'
import XmasSnowCap from './XmasSnowCap.vue'

const TREE = ['{ }', '<li>', 'const', 'if (true)', 'while (merry)', 'return gifts;']
</script>

<template>
  <section class="xmas-card" aria-labelledby="xmas-title">
    <XmasSnowCap />
    <div class="xc-text">
      <p class="xc-date num">12/25（五）</p>
      <h2 id="xmas-title" class="xc-title">
        <template v-if="xmasDaysLeft">聖誕節<br />還有 <span class="xc-n num">{{ xmasDaysLeft }}</span> 天</template>
        <template v-else>聖誕快樂</template>
      </h2>
      <p class="xc-sub">{{ xmasDaysLeft ? '當天也是行憲紀念日，放假' : '今天行憲紀念日，放假' }}</p>
      <button type="button" class="xc-play" @click="openGifts">來包禮物 <span aria-hidden="true">→</span></button>
    </div>
    <button type="button" class="xc-tree" aria-label="打開包禮物小遊戲" @click="openGifts">
      <span class="star" aria-hidden="true">★</span>
      <span v-for="(t, i) in TREE" :key="i" class="line" :style="{ '--i': i }" aria-hidden="true">{{ t }}</span>
      <span class="line trunk" :style="{ '--i': TREE.length }" aria-hidden="true">||</span>
    </button>
  </section>
</template>

<style scoped>
.xmas-card {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 12px;
  margin-top: 22px;
  padding: 22px 22px 20px;
  border-radius: 30px;
  color: #fff;
  background: var(--xmas-glass);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.28), inset 0 0 0 1px rgb(255 255 255 / 0.12), 0 14px 36px rgb(20 50 38 / 0.22);
}
/* 玻璃的反光：左上亮、右下一點點 */
.xmas-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(150deg, rgb(255 255 255 / 0.22), rgb(255 255 255 / 0) 38%, rgb(255 255 255 / 0) 72%, rgb(255 255 255 / 0.1));
}
.xc-text,
.xc-tree {
  position: relative;
}
.xc-date {
  margin: 0;
  font-size: 0.8125rem;
  color: rgb(255 255 255 / 0.72);
}
.xc-title {
  margin: 4px 0 0;
  font-size: 1.375rem;
  font-weight: 800;
  line-height: 1.25;
}
.xc-n {
  font-size: 2.5rem;
  line-height: 1;
}
.xc-sub {
  margin: 8px 0 0;
  font-size: 0.75rem;
  color: rgb(255 255 255 / 0.72);
}
.xc-play {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  margin-top: 12px;
  padding: 0 16px;
  border: 0;
  border-radius: 20px;
  background: rgb(255 255 255 / 0.16);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.3);
  color: #fff;
  font-weight: 700;
  font-size: 0.875rem;
  transition: transform 160ms var(--ease-out), background 160ms ease;
}
.xc-play:active,
.xc-tree:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  .xc-play:hover {
    background: rgb(255 255 255 / 0.24);
  }
}
/* 程式碼聖誕樹：一行一個 token，越往下越寬，置中排成三角形 */
.xc-tree {
  display: grid;
  justify-items: center;
  padding: 0;
  border: 0;
  background: none;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  line-height: 1.4;
  color: var(--xmas-tree-ink);
  white-space: pre;
  cursor: pointer;
  transition: transform 160ms var(--ease-out);
}
.star {
  font-size: 1rem;
  line-height: 1.2;
  color: var(--xmas-gold);
}
.trunk {
  color: var(--xmas-gold);
}
.xc-play:focus-visible,
.xc-tree:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 3px;
  border-radius: 12px;
}

/* 每天第一次打開：雪落定（約 1.6 秒）之後樹一行一行長出來，星星最後亮起 */
:global(.xmas-settle) .line {
  animation: xc-line 260ms var(--ease-out) calc(1.9s + var(--i) * 90ms) both;
}
:global(.xmas-settle) .star {
  animation: xc-star 700ms cubic-bezier(0.34, 1.4, 0.5, 1) 2.6s both;
}
@keyframes xc-line {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
@keyframes xc-star {
  from {
    opacity: 0;
    transform: scale(0.4) rotate(-40deg);
  }
  60% {
    opacity: 1;
    transform: scale(1.25) rotate(8deg);
  }
}

@media (min-width: 900px) {
  .xmas-card {
    margin-top: 18px;
    padding: 28px 36px 26px;
    border-radius: 32px;
    gap: 32px;
  }
  .xc-title {
    font-size: 1.75rem;
  }
  .xc-title br {
    display: none;
  }
  .xc-n {
    font-size: 3.5rem;
  }
  .xc-sub {
    font-size: 0.875rem;
  }
  .xc-tree {
    font-size: 0.9375rem;
    padding-right: 12px;
  }
  .star {
    font-size: 1.5rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  :global(.xmas-settle) .line,
  :global(.xmas-settle) .star {
    animation: none;
  }
}
</style>
