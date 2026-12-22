<script setup>
// 課表桌布：把自己班的課表存成鎖定畫面。從「我的帳號」→ 課表打開（src/views/LoginView.vue）。
// 手機用系統的分享選單存到照片；不支援的瀏覽器直接下載 PNG。圖在自己的裝置上畫，不會上傳。
import { computed, nextTick, ref, watch } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import { useSiteContent } from '@/stores/content'
import { theme } from '@/stores/theme'
import { xmasOn } from '@/constants/xmas'
import { WALL_STYLES, WALL_XMAS, drawWallpaper } from '@/utils/timetableWallpaper'

const props = defineProps({
  open: { type: Boolean, default: false },
  days: { type: Object, default: () => ({}) },
  title: { type: String, default: '' },
  term: { type: String, default: '' }
})
const emit = defineEmits(['close'])
const { content } = useSiteContent()

const canvas = ref(null)
const styles = computed(() => (xmasOn.value ? [WALL_XMAS, ...WALL_STYLES] : WALL_STYLES))
const pick = ref('')
const style = computed(() => styles.value.find((s) => s.id === pick.value) ?? styles.value[0])
const busy = ref(false)
const msg = ref('')
const ready = ref(false)

// 每一節的開始時間（後台改過作息就照後台的）
const times = computed(() => {
  const out = {}
  for (const s of content.value.bell.items) {
    const n = Number(/第\s*(\d+)\s*節/.exec(s.label)?.[1])
    if (n) out[n] = s.start
  }
  return out
})

let turn = 0
async function paint() {
  if (!canvas.value) return
  const mine = ++turn
  // 先畫在看不到的畫布，畫好再換上去，換顏色時才不會閃一下
  const c = document.createElement('canvas')
  await drawWallpaper(c, { days: props.days, times: times.value, title: props.title, note: props.term, style: style.value })
  if (mine !== turn || !canvas.value) return
  canvas.value.width = c.width
  canvas.value.height = c.height
  canvas.value.getContext('2d').drawImage(c, 0, 0)
  ready.value = true
}
watch(
  () => props.open,
  async (v) => {
    msg.value = ''
    if (!v) return (ready.value = false)
    if (!pick.value) pick.value = xmasOn.value ? 'xmas' : theme.value === 'dark' ? 'dark' : 'light'
    await nextTick()
    paint()
  },
  { immediate: true }
)
watch(style, paint)

async function save() {
  if (busy.value || !ready.value) return
  busy.value = true
  msg.value = ''
  try {
    const blob = await new Promise((r) => canvas.value.toBlob(r, 'image/png'))
    const file = new File([blob], `課表桌布-${props.title || '資訊科'}.png`, { type: 'image/png' })
    const touch = matchMedia('(pointer: coarse)').matches
    if (touch && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      msg.value = '已經下載了，到手機的設定換成鎖定畫面就好。'
    }
  } catch (e) {
    if (e?.name !== 'AbortError') msg.value = '存不起來，長按上面的圖也可以儲存。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppSheet :open="open" title="課表桌布" @close="emit('close')" @submit="save">
    <div class="wall">
      <div class="phone" :class="{ 'is-ready': ready }">
        <canvas ref="canvas" role="img" :aria-label="`${title}的課表桌布`"></canvas>
        <!-- 只在預覽裡顯示：鎖定畫面的時鐘會在哪裡，存下來的圖沒有 -->
        <span class="clock num" :style="{ color: style.ink }" aria-hidden="true">8:00</span>
      </div>
      <div class="picks" role="radiogroup" aria-label="顏色">
        <button
          v-for="s in styles"
          :key="s.id"
          type="button"
          role="radio"
          class="pick"
          :aria-checked="s.id === style.id"
          @click="pick = s.id"
        >
          <span class="swatch" :style="{ background: s.bg }"><i :style="{ background: s.lab }"></i></span>{{ s.label }}
        </button>
      </div>
      <p class="note">{{ msg || '塗滿顏色的是實習課。時鐘只是示意，不會存進圖裡。' }}</p>
    </div>
    <template #actions>
      <button type="submit" class="btn save" :aria-busy="busy" :disabled="busy || !ready">儲存桌布</button>
    </template>
  </AppSheet>
</template>

<style scoped>
.wall {
  display: grid;
  justify-items: center;
  gap: 18px;
}
.phone {
  position: relative;
  height: min(52dvh, 520px);
  overflow: hidden;
  border-radius: 34px;
  box-shadow: 0 0 0 6px var(--ink), 0 0 0 7px var(--line-strong), 0 24px 48px rgb(20 14 40 / 0.22);
  container-type: size;
  aspect-ratio: 1179 / 2556;
  background: var(--surface-2);
}
:root[data-theme='dark'] .phone {
  box-shadow: 0 0 0 6px #2c2b32, 0 0 0 7px var(--line-strong), 0 24px 48px rgb(0 0 0 / 0.5);
}
.phone canvas {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transition: opacity var(--dur-2) var(--ease-out);
}
.phone.is-ready canvas {
  opacity: 1;
}
.clock {
  position: absolute;
  top: 11%;
  left: 0;
  right: 0;
  font-size: 24cqw;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.04em;
  text-align: center;
  opacity: 0.9;
}
.picks {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}
.pick {
  display: grid;
  justify-items: center;
  gap: 6px;
  min-width: 64px;
  padding: 8px 6px;
  border: 0;
  border-radius: 16px;
  background: none;
  color: var(--ink-3);
  font-size: 0.8125rem;
  font-weight: 600;
  transition: transform 160ms var(--ease-out), color 160ms ease;
}
.pick:active {
  transform: scale(0.96);
}
.swatch {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  box-shadow: 0 0 0 1px var(--line-strong);
}
.swatch i {
  width: 12px;
  height: 18px;
  border-radius: 5px;
}
.pick[aria-checked='true'] {
  color: var(--ink);
}
.pick[aria-checked='true'] .swatch {
  box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--brand);
}
.note {
  font-size: 0.875rem;
  color: var(--ink-2);
  text-align: center;
}
.save {
  flex: 1;
}
</style>
