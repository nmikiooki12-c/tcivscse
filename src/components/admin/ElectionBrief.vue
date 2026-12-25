<script setup>
// 選舉後台：簡章。先存草稿，公布之後大家在選舉專區看得到
import { computed, reactive, watch } from 'vue'

const props = defineProps({ d: Object, busy: Boolean, act: Function })
const e = computed(() => props.d.e)
const form = reactive({ text: '', link: '' })
watch(() => props.d.brief, (b) => Object.assign(form, { text: b?.text ?? '', link: b?.link ?? '' }), { immediate: true })
const badLink = computed(() => !!form.link.trim() && !/^https:\/\/\S+$/.test(form.link.trim()))
const empty = computed(() => !form.text.trim() && !form.link.trim())
const save = (out, ok) => props.act((a) => a.saveBrief(e.value, form, out), ok)
function publish() {
  if (confirm('公布選舉簡章？沒登入的人也看得到。')) save(true, '簡章公布了')
}
</script>

<template>
  <form class="brief" @submit.prevent="save(e.briefOut, e.briefOut ? '簡章改好了' : '草稿存好了')">
    <p>{{ e.briefOut ? '簡章已經公布，改了會馬上更新。' : '簡章還沒公布，只有後台看得到。' }}</p>
    <label class="field"><span class="field-label">簡章內容</span><textarea v-model="form.text" class="textarea" rows="14" maxlength="20000"></textarea></label>
    <label class="field">
      <span class="field-label">檔案連結（可以不填）</span>
      <input v-model="form.link" class="input" type="url" placeholder="https://" />
      <span class="field-hint">{{ badLink ? '要是 https:// 開頭的網址。' : '有 PDF 的話放雲端硬碟，權限開給知道連結的人。' }}</span>
    </label>
    <div class="admin-actions">
      <template v-if="e.briefOut">
        <button type="submit" class="btn" :disabled="busy || badLink || empty">更新簡章</button>
        <button type="button" class="btn btn--plain" :disabled="busy" @click="save(false, '簡章收回了')">收回簡章</button>
      </template>
      <template v-else>
        <button type="button" class="btn" :disabled="busy || badLink || empty" @click="publish">公布簡章</button>
        <button type="submit" class="btn btn--plain" :disabled="busy || badLink">存草稿</button>
      </template>
    </div>
  </form>
</template>

<style scoped>
.brief {
  display: grid;
  gap: 18px;
}
</style>
