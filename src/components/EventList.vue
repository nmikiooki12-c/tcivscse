<script setup>
// 行事曆用的事項清單（共用 base.css 的 .entries / .entry）：
// 左邊類型和日期，中間名稱和備註，右邊「剩幾天」用類型的顏色
// pinnable：整列可以點（行事曆頁用），點了交給外面打開面板；已經放在首頁倒數的，小標多一個「首頁倒數」
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { EVENT_TYPES } from '@/constants/types'
import { usePrefs } from '@/stores/prefs'
import { DEFAULT_COUNTDOWNS } from '@/utils/countdowns'
import { eventCountdown, formatRange } from '@/utils/date'
import { splitNote } from '@/utils/note'

const props = defineProps({
  events: { type: Array, required: true },
  pinnable: { type: Boolean, default: false }
})
const emit = defineEmits(['pick'])

const { prefs } = usePrefs()
const pinnedKeys = computed(() => new Set(prefs.value.countdowns.length ? prefs.value.countdowns : DEFAULT_COUNTDOWNS))
const isPinned = (e) => props.pinnable && pinnedKeys.value.has(/統一入學測驗/.test(e.title) ? 'exam' : `ev:${e.title}`)

function pick(e) {
  if (props.pinnable) emit('pick', e)
}
function onKey(ev, e) {
  if (ev.target !== ev.currentTarget) return
  ev.preventDefault()
  pick(e)
}
</script>

<template>
  <ul class="entries">
    <li v-for="e in events" :key="e.id">
      <div
        class="entry"
        :class="[`tone-${EVENT_TYPES[e.type].tone}`, { 'is-pickable': pinnable }]"
        :role="pinnable ? 'button' : undefined"
        :tabindex="pinnable ? 0 : undefined"
        :aria-label="pinnable ? `${e.title}：看詳細、設定首頁倒數` : undefined"
        :data-cursor="pinnable ? '首頁倒數' : undefined"
        @click="pick(e)"
        @keydown.enter="onKey($event, e)"
        @keydown.space="onKey($event, e)"
      >
        <span class="entry-meta num">
          <span class="entry-type"><span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`"></span>{{ EVENT_TYPES[e.type].label }}</span>
          <span>{{ formatRange(e.start, e.end) }}</span>
          <span v-if="isPinned(e)" class="pinned"><AppIcon name="pin" :size="12" />首頁倒數</span>
        </span>
        <span class="entry-title">{{ e.title }}</span>
        <span v-if="e.note" class="entry-sub"
          ><template v-for="(p, i) in splitNote(e.note)" :key="i"
            ><a v-if="p.url" :href="p.url" target="_blank" rel="noopener noreferrer" class="note-link" @click.stop>{{ p.text }} ↗</a
            ><template v-else>{{ p.text }}</template></template
          ></span
        >
        <strong class="entry-aside num">{{ eventCountdown(e).text }}</strong>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.note-link {
  color: var(--brand);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.is-pickable {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.is-pickable:active {
  opacity: 0.7;
}
.is-pickable:focus-visible {
  outline: 2px solid var(--brand);
  outline-offset: 4px;
}
.pinned {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 700;
  color: var(--ink);
}
</style>
