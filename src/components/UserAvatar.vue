<script setup>
// 圓形頭像：自己換的頭像 → Google 頭像 → 名字的第一個字；沒登入、或自己選「不要頭像」是一個人形線條。
// 圖片讀不到（Google 頭像過期之類）就退回名字的第一個字。
import { computed, ref, watch } from 'vue'

const props = defineProps({
  photo: { type: String, default: '' }, // 自己換的（data:image）；'none' = 不要頭像
  googlePhoto: { type: String, default: '' }, // Google 帳號的大頭貼（https）
  name: { type: String, default: '' }, // 沒有圖時顯示第一個字；空的 = 沒登入
  size: { type: Number, default: 36 }
})

const broken = ref(false)
const src = computed(() => {
  if (props.photo === 'none') return '' // 自己選「不要頭像」：顯示空的頭像圖示
  if (props.photo && /^data:image\/(jpeg|png|webp);base64,/.test(props.photo)) return props.photo
  if (props.googlePhoto && /^https:\/\//.test(props.googlePhoto)) return props.googlePhoto
  return ''
})
watch(src, () => (broken.value = false))

// 名字的第一個字（中文名字取第一個字；英文、學號取第一個字母）
const initial = computed(() => (props.photo === 'none' ? '' : [...(props.name || '').trim()][0]?.toUpperCase() ?? ''))
</script>

<template>
  <span class="avatar" :style="{ '--s': `${size}px` }" aria-hidden="true">
    <img v-if="src && !broken" :src="src" alt="" referrerpolicy="no-referrer" @error="broken = true" />
    <span v-else-if="initial" class="initial">{{ initial }}</span>
    <svg v-else width="60%" height="60%" viewBox="0 0 24 24" class="guest">
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  </span>
</template>

<style scoped>
.avatar {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: var(--s);
  height: var(--s);
  border-radius: 50%;
  overflow: hidden;
  background: var(--surface-2);
  box-shadow: inset 0 0 0 1px var(--line-strong);
  color: var(--ink);
}
.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.initial {
  font-size: calc(var(--s) * 0.44);
  font-weight: 700;
  line-height: 1;
}
.guest {
  fill: none;
  stroke: var(--ink-2);
  stroke-width: 1.75;
  stroke-linecap: round;
}
</style>
