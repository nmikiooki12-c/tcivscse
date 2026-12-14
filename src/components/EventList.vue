<script setup>
// 行事曆用的事項清單（共用 base.css 的 .entries / .entry）：
// 左邊類型和日期，中間名稱和備註，右邊「剩幾天」用類型的顏色
import { EVENT_TYPES } from '@/constants/types'
import { eventCountdown, formatRange } from '@/utils/date'
import { splitNote } from '@/utils/note'
import AppIcon from '@/components/AppIcon.vue'

defineProps({
  events: { type: Array, required: true }
})
</script>

<template>
  <ul class="entries">
    <li v-for="e in events" :key="e.id">
      <div class="entry" :class="`tone-${EVENT_TYPES[e.type].tone}`">
        <span class="entry-meta num">
          <span class="entry-type"><span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`"></span>{{ EVENT_TYPES[e.type].label }}</span>
          <span>{{ formatRange(e.start, e.end) }}</span>
        </span>
        <span class="entry-title">{{ e.title }}</span>
        <span v-if="e.note" class="entry-sub"
          ><template v-for="(p, i) in splitNote(e.note)" :key="i"
            ><a v-if="p.url" :href="p.url" target="_blank" rel="noopener noreferrer" class="note-link">{{ p.text }}<AppIcon name="external" :size="12" class="go-ico go-ico--ext" /></a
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
</style>
