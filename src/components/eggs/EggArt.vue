<script setup>
// 一顆玻璃蛋：平塗的殼、上面的花紋（src/eggs/shells.js）、左上一道反光。沒找到的（got = false）只有淡淡的輪廓。
// gold：十二顆都找到之後合成的那顆金蛋。
import { PATTERNS, SHELL } from '@/eggs/shells'
import { useId } from 'vue'

const props = defineProps({
  id: { type: String, default: '' },
  got: { type: Boolean, default: true },
  gold: Boolean
})
const clip = useId()
const paint = ({ c, w, ...rest }) => ({ ...rest, class: w ? `s-${c}` : `f-${c}`, 'stroke-width': w })
const marks = PATTERNS[props.id] ?? []
</script>

<template>
  <svg class="egg-art" :class="{ blank: !got, gold }" viewBox="0 0 100 128" aria-hidden="true">
    <path class="shell" :d="SHELL" />
    <template v-if="got">
      <clipPath :id="clip"><path :d="SHELL" /></clipPath>
      <g :clip-path="`url(#${clip})`">
        <component :is="tag" v-for="([tag, a], i) in marks" :key="i" v-bind="paint(a)" />
        <!-- 蛋的右下比較厚，顏色深一點 -->
        <path class="deep" d="M95 60C102 110 66 134 24 116C64 122 92 100 95 60Z" />
      </g>
      <path class="shine" d="M22 52C26 34 34 22 43 17" />
      <path class="edge" :d="SHELL" />
    </template>
    <text v-else x="50" y="90" text-anchor="middle">?</text>
  </svg>
</template>

<style scoped>
.egg-art {
  --a: var(--brand);
  --b: var(--egg-b);
  --c: var(--egg-c);
  display: block;
  width: 100%;
  overflow: visible;
}
.shell {
  fill: var(--egg-shell);
}
.blank .shell {
  fill: var(--clear);
}
.blank text {
  font-size: 44px;
  font-weight: 700;
  fill: var(--ink-3);
  opacity: 0.55;
}
.gold {
  --egg-shell: var(--egg-gold);
}
.f-a { fill: var(--a); }
.f-b { fill: var(--b); }
.f-c { fill: var(--c); }
.s-a,
.s-b,
.s-c {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.s-a { stroke: var(--a); }
.s-b { stroke: var(--b); }
.s-c { stroke: var(--c); }
.deep {
  fill: var(--a);
  opacity: 0.14;
}
.shine {
  fill: none;
  stroke: #fff;
  stroke-width: 7;
  stroke-linecap: round;
  opacity: 0.85;
}
.edge {
  fill: none;
  stroke: var(--egg-edge);
  stroke-width: 1.5;
}
</style>
