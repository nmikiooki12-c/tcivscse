<script setup>
// 候選人照片：選一張，在瀏覽器裁成 3:4、壓小
import { ref } from 'vue'
import { demoAs, fakePhoto, isDemo } from '@/election/store'
import { compressImage } from '@/utils/compressImage'

const photo = defineModel({ type: String, default: '' })
const input = ref(null)
const busy = ref(false)
const error = ref('')
async function onPick(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  busy.value = true
  error.value = ''
  try {
    photo.value = await compressImage(file, { width: 480, height: 640, maxChars: 90000 })
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="pick">
    <button type="button" class="pick-face" :aria-label="photo ? '換一張照片' : '選照片'" :disabled="busy" @click="input.click()">
      <img v-if="photo" :src="photo" alt="你選的照片" />
      <span v-else>照片</span>
    </button>
    <div class="pick-text">
      <button type="button" class="btn btn--ghost btn--sm" :aria-busy="busy" :disabled="busy" @click="input.click()">{{ busy ? '處理中…' : photo ? '換一張' : '選照片' }}</button>
      <button v-if="isDemo && !photo" type="button" class="btn btn--plain btn--sm" @click="fakePhoto(demoAs).then((p) => (photo = p))">預覽：用假照片</button>
      <p class="field-hint">會從正中間裁成直的。用自己的照片，臉在中間、看得清楚。</p>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    </div>
    <input ref="input" type="file" accept="image/*" hidden @change="onPick" />
  </div>
</template>

<style scoped>
.pick {
  display: flex;
  align-items: center;
  gap: 16px;
}
.pick-face {
  flex: none;
  display: grid;
  place-items: center;
  width: 90px;
  height: 120px;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 20px;
  background: var(--clear);
  color: var(--ink-3);
  font: inherit;
  transition: transform 160ms var(--ease-out);
}
.pick-face:active {
  transform: scale(0.97);
}
.pick-face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pick-text {
  display: grid;
  gap: 8px;
  justify-items: start;
}
</style>
