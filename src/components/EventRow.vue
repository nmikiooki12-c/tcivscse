<script setup>
import { computed } from 'vue'
import { EVENT_TYPES } from '@/constants/types'
import { eventCountdown, formatRange } from '@/utils/date'

const props = defineProps({
  event: { type: Object, required: true },
  showCountdown: { type: Boolean, default: true }
})

const type = computed(() => EVENT_TYPES[props.event.type])
const countdown = computed(() => eventCountdown(props.event))
</script>

<template>
  <div class="event-row" :class="`event-row--${type.tone}`">
    <div v-if="showCountdown" class="count" :class="`count--${countdown.state}`">
      <template v-if="countdown.state === 'future'">
        <span class="count-label">剩</span>
        <strong class="count-num num">{{ countdown.days }}</strong>
        <span class="count-label">天</span>
      </template>
      <strong v-else class="count-word">{{ countdown.text }}</strong>
    </div>
    <div class="body">
      <p class="title">{{ event.title }}</p>
      <p class="meta">
        <span class="tag" :class="`tag--${type.tone}`">{{ type.label }}</span>
        <span class="num">{{ formatRange(event.start, event.end) }}</span>
      </p>
      <p v-if="event.note" class="note">{{ event.note }}</p>
    </div>
  </div>
</template>

<style scoped>
.event-row {
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 12px 14px 12px 12px;
  border-left: 4px solid var(--tone);
}
.event-row--exam { --tone: var(--exam); }
.event-row--activity { --tone: var(--activity); }
.event-row--holiday { --tone: var(--holiday); }

.count {
  flex: none;
  width: 64px;
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 2px;
  color: var(--ink);
}
.count-num {
  font-size: 1.75rem;
  font-weight: 800;
  line-height: 1;
}
.count-label {
  font-size: 0.75rem;
  color: var(--ink-2);
}
.count-word {
  font-size: 1rem;
  font-weight: 800;
}

.body {
  min-width: 0;
  flex: 1;
}
.title {
  font-weight: 700;
  line-height: 1.4;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.note {
  margin-top: 2px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
</style>
