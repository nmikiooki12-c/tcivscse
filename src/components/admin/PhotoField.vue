<script setup>
// 後台的照片欄位：選照片 → 在瀏覽器裁成正方形、壓縮 → 存成 data 網址（見 src/utils/compressImage.js）。
// 也可以展開「改填檔案路徑」，用放在 public/images/ 裡的照片。
import { ref } from 'vue'
import { compressImage } from '@/utils/compressImage'

const photo = defineModel({ type: String, default: '' })
defineProps({ fallback: { type: String, default: '' } }) // 沒有照片時圓圈裡顯示的字

const input = ref(null)
const busy = ref(false)
const error = ref('')
const showPath = ref(false)

async function onPick(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  busy.value = true
  error.value = ''
  try {
    photo.value = await compressImage(file)
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="photo-field">
    <span class="field-label">照片（選填）</span>
    <div class="photo-row">
      <img v-if="photo" :src="photo" alt="" class="preview" />
      <span v-else class="preview preview--empty" aria-hidden="true">{{ fallback }}</span>
      <div class="photo-actions">
        <button :aria-busy="busy" type="button" class="btn btn--ghost btn--sm" :disabled="busy" @click="input.click()">
          {{ busy ? '處理中…' : photo ? '換一張' : '上傳照片' }}
        </button>
        <button v-if="photo" type="button" class="btn btn--plain btn--sm" :disabled="busy" @click="photo = ''">移除</button>
        <input ref="input" type="file" accept="image/*" hidden @change="onPick" />
      </div>
    </div>
    <span class="field-hint">會自動裁成正方形、縮小到 400×400。建議用人在正中間的照片。</span>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <button type="button" class="path-toggle" @click="showPath = !showPath">{{ showPath ? '收起' : '改填檔案路徑' }}</button>
    <input
      v-if="showPath"
      :value="photo.startsWith('data:') ? '' : photo"
      class="input"
      placeholder="/images/officers/115-wang.jpg"
      @input="photo = $event.target.value"
    />
  </div>
</template>

<style scoped>
.photo-field {
  display: grid;
  gap: 8px;
}
.photo-row {
  display: flex;
  align-items: center;
  gap: 14px;
}
.preview {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
  flex: none;
}
.preview--empty {
  display: grid;
  place-items: center;
  background: var(--surface-2);
  color: var(--ink-3);
  font-weight: 700;
}
.photo-actions {
  display: flex;
  gap: 6px;
}
.path-toggle {
  justify-self: start;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink-3);
  font-size: 13px;
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
