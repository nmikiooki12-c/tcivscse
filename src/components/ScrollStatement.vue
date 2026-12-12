<script setup>
// 釘住畫面的一段大字：往下捲時，字一個一個從淺灰「亮」成黑色（Apple 官網常見的寫法）。
// 段落本身不動，捲動只是在推進度；捲完這段才繼續往下。
// segments：[{ text, tone? }]，tone 是 exam / activity / holiday 的時候，那段字亮起來是類型的顏色（只用在天數）
import { computed, ref } from 'vue'
import { useScrollScene } from '@/composables/useScrollScene'

const props = defineProps({
  segments: { type: Array, required: true },
  kicker: { type: String, default: '' }
})

const root = ref(null)
const { reduced } = useScrollScene(root)

// 拆成一個一個字（連續的數字算一個），每個字記下自己在整段裡的位置 t（0–1）
const tokens = computed(() => {
  const out = []
  props.segments.forEach((seg, si) => {
    if (seg.br) return out.push({ br: true, key: `br${si}` })
    const parts = seg.text.match(/\d+|./gsu) ?? []
    parts.forEach((ch, ci) => out.push({ ch, tone: seg.tone, key: `${si}-${ci}` }))
  })
  const n = out.filter((t) => !t.br).length
  let i = 0
  for (const t of out) if (!t.br) t.t = i++ / Math.max(1, n)
  return out
})
const plain = computed(() => props.segments.map((s) => s.text ?? '').join(''))
</script>

<template>
  <section ref="root" class="statement" :class="{ 'is-static': reduced }" :aria-label="plain">
    <div class="stage">
      <div class="container">
        <p v-if="kicker" class="kicker">{{ kicker }}</p>
        <p class="words" aria-hidden="true">
          <template v-for="tk in tokens" :key="tk.key">
            <br v-if="tk.br" />
            <span v-else class="w" :class="tk.tone && `tone-${tk.tone}`" :style="{ '--t': tk.t }">{{ tk.ch }}</span>
          </template>
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* 外層很高，舞台釘在畫面上；捲完 2.2 個畫面高才放開 */
.statement {
  --p: 0;
  height: 260vh;
}
.stage {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  display: grid;
  align-items: center;
  overflow: hidden;
}
.words {
  margin-top: 20px;
  max-width: 18em;
  font-size: clamp(2rem, 5.2vw, 4.75rem);
  font-weight: 800;
  line-height: 1.22;
  letter-spacing: -0.02em;
}
/* 每個字：進度還沒到它之前是淺灰，經過它的那一小段時間內漸漸變黑。
 * 進度範圍只用 0.05–0.9，開頭留一點停頓，結尾讓整段全亮之後再放開 */
.w {
  --on: clamp(0, (var(--p) - 0.05 - var(--t) * 0.82) * 14, 1);
  color: color-mix(in srgb, var(--ink) calc(var(--on) * 100%), var(--line-strong));
  display: inline-block;
  white-space: pre; /* 字和數字之間的空格不要被吃掉 */
  transform: translateY(calc((1 - var(--on)) * 0.08em));
}
.w.tone-exam,
.w.tone-activity,
.w.tone-holiday {
  color: color-mix(in srgb, var(--tone) calc(var(--on) * 100%), var(--line-strong));
}
.is-static {
  height: auto;
}
.is-static .stage {
  position: static;
  height: auto;
  padding: 96px 0;
}
@media (max-width: 899.98px) {
  .statement {
    height: 220vh;
  }
}
</style>
