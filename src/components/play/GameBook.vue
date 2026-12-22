<script setup>
// 圖鑑卡片（農場、水溝釣魚共用）：拿過的有圖、點了看說明，沒拿過的是問號
import { computed, ref } from 'vue'
import PixelArt from '@/components/play/PixelArt.vue'

const props = defineProps({
  groups: { type: Array, required: true }, // [{ name, list: [{ id, name, desc }] }]
  book: { type: Object, required: true }, // { id: 幾次 }
  note: { type: String, required: true },
  verb: { type: String, default: '收' }, // 「收過 3 次」「釣過 3 次」
  empty: { type: String, required: true } // 一樣都還沒有的時候
})
const picked = ref('')
const entry = computed(() => props.groups.flatMap((g) => g.list).find((b) => b.id === picked.value && props.book[b.id]) ?? null)
const some = computed(() => Object.keys(props.book).length > 0)
</script>

<template>
  <section class="glass gcard" aria-labelledby="game-book">
    <h2 id="game-book" class="gcard-title">圖鑑</h2>
    <p class="book-note num">{{ note }}</p>
    <template v-for="g in groups" :key="g.name">
      <h3 class="book-group">{{ g.name }}</h3>
      <ul class="book">
        <li v-for="b in g.list" :key="b.id">
          <button type="button" class="leaf" :class="{ 'is-new': !book[b.id] }" :disabled="!book[b.id]" :aria-pressed="picked === b.id" :aria-label="book[b.id] ? b.name : `還沒${verb}過`" @click="picked = b.id">
            <PixelArt v-if="book[b.id]" :name="b.id" />
            <span v-else aria-hidden="true">?</span>
          </button>
        </li>
      </ul>
    </template>
    <div class="book-text" role="status">
      <template v-if="entry">
        <b>{{ entry.name }}</b>
        <span class="num">{{ `${verb}過 ${book[entry.id]} 次` }}</span>
        <p>{{ entry.desc }}</p>
      </template>
      <p v-else>{{ some ? '點一格看說明' : empty }}</p>
    </div>
  </section>
</template>

<style scoped>
.book-note {
  margin: 8px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.book {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.book-group {
  margin: 14px 0 0;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-2);
}
.leaf {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1;
  padding: 10%;
  border: 0;
  border-radius: 10px;
  background: var(--farm-cabinet);
  color: var(--farm-ink-2);
  font: inherit;
  font-weight: 700;
}
.leaf.is-new {
  background: none;
  color: var(--ink-3);
  box-shadow: inset 0 0 0 1px var(--line-strong);
}
.leaf[aria-pressed='true'] {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}
.book-text {
  display: grid;
  grid-template-columns: 1fr auto;
  align-content: start;
  gap: 2px 10px;
  min-height: 76px;
  margin-top: 14px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.book-text b {
  font-size: 1rem;
  color: var(--ink);
}
.book-text p {
  grid-column: 1 / -1;
  margin: 0;
}
</style>
