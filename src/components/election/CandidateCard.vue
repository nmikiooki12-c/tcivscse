<script setup>
// 一組候選人，照選舉公報的樣子：號次、兩個人的照片和名字、政見。公布的名單、登記時的預覽、後台審核都用這一個。
import { computed, ref } from 'vue'
import { className } from '@/election/logic'
import StampMark from './StampMark.vue'

const props = defineProps({
  no: { type: Number, default: 0 },
  lead: { type: Object, required: true }, // { name, cls, photo }
  vice: { type: Object, required: true },
  platform: { type: String, default: '' },
  elected: { type: Boolean, default: false },
  full: { type: Boolean, default: false } // 政見不收起來
})
const people = computed(() => [{ role: '正總幹候選人', ...props.lead }, { role: '副總幹候選人', ...props.vice }])
const long = computed(() => !props.full && (props.platform.length > 260 || props.platform.split('\n').length > 9))
const open = ref(false)
</script>

<template>
  <article class="cand" :class="{ 'has-no': no }">
    <p v-if="no" class="no num" :aria-label="elected ? `${no} 號，當選` : `${no} 號`">{{ no }}<StampMark v-if="elected" class="no-stamp" /></p>
    <figure v-for="p in people" :key="p.role" class="who">
      <img v-if="p.photo" :src="p.photo" :alt="p.name ? `${p.name}的照片` : ''" class="face" />
      <span v-else class="face face--none">{{ p.name ? p.name.slice(0, 1) : '照片' }}</span>
      <figcaption>
        <span class="role">{{ p.role }}</span>
        <b class="name" :class="{ 'is-none': !p.name }">{{ p.name || '還沒填' }}</b>
        <span v-if="p.cls" class="cls">{{ className(p.cls) }}</span>
      </figcaption>
    </figure>
    <div class="plat">
      <h4>政見</h4>
      <p class="plat-text" :class="{ 'is-cut': long && !open }">{{ platform || '還沒寫' }}</p>
      <button v-if="long" type="button" class="btn btn--plain btn--sm" @click="open = !open">{{ open ? '收起政見' : '看完整政見' }}</button>
    </div>
  </article>
</template>

<style scoped>
.cand {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 14px;
  align-content: start;
}
.cand.has-no {
  grid-template-columns: auto repeat(2, minmax(0, 1fr));
}
.no {
  align-self: start;
  min-width: 0.9em;
  font-size: clamp(3.25rem, 7vw, 5rem);
  font-weight: 700;
  line-height: 0.86;
  letter-spacing: -0.04em;
}
.no-stamp {
  display: block;
  width: 0.9em;
  margin: 0.3em 0 0 -0.08em;
}
.who {
  display: grid;
  gap: 10px;
  align-content: start;
  margin: 0;
}
.face {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: 22px;
  object-fit: cover;
  background: var(--clear);
}
.face--none {
  font-weight: 700;
  color: var(--ink-3);
}
figcaption {
  display: grid;
  gap: 1px;
}
.role,
.cls {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.name {
  font-size: clamp(1.25rem, 2.2vw, 1.625rem);
  font-weight: 800;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.name.is-none {
  color: var(--ink-3);
}
.plat {
  grid-column: 1 / -1;
  margin-top: 4px;
}
.plat h4 {
  margin: 0 0 4px;
  font-size: 1rem;
  font-weight: 700;
}
.plat-text {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.75;
}
.plat-text.is-cut {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 9;
  overflow: hidden;
}
.plat .btn {
  margin-top: 10px;
}
</style>
