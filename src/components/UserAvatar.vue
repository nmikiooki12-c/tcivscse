<script setup>
// 圓形頭像：自己換的頭像 → Google 頭像；都沒有（沒登入、自己選「不要頭像」、沒有 Google 頭像）是一個人形線條。
// 圖片讀不到（Google 頭像過期之類）也退回人形線條。不顯示文字。
import { computed, ref, watch } from 'vue'

const props = defineProps({
  photo: { type: String, default: '' }, // 自己換的（data:image）；'none' = 不要頭像
  googlePhoto: { type: String, default: '' }, // Google 帳號的大頭貼（https）
  name: { type: String, default: '' }, // 目前沒用到，留著相容呼叫的地方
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
</script>

<template>
  <span class="avatar" :style="{ '--s': `${size}px` }" aria-hidden="true">
    <img v-if="src && !broken" :src="src" alt="" referrerpolicy="no-referrer" @error="broken = true" />
    <svg v-else width="60%" height="60%" viewBox="0 0 24 24" class="guest">
      <circle class="ico-dot" cx="12" cy="7.6" r="3.4" />
      <path d="M5 20c0-3.9 3-6.4 7-6.4s7 2.5 7 6.4" />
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
.guest {
  fill: none;
  stroke: var(--ink-2);
  stroke-width: 1.75;
  stroke-linecap: round;
}
.guest .ico-dot {
  fill: var(--ink-2);
}
</style>
