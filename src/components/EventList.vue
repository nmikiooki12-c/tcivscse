<script setup>
import { EVENT_TYPES } from '@/constants/types'
import { eventCountdown, formatRange } from '@/utils/date'

defineProps({
  events: { type: Array, required: true }
})
</script>

<template>
  <ul class="rows">
    <li v-for="e in events" :key="e.id" class="event" :class="`event--${EVENT_TYPES[e.type].tone}`">
      <span class="dot" :class="`dot--${EVENT_TYPES[e.type].tone}`" aria-hidden="true"></span>
      <div class="body">
        <p class="title">{{ e.title }}</p>
        <p class="sub num">
          {{ EVENT_TYPES[e.type].label }}・{{ formatRange(e.start, e.end) }}<template v-if="e.note">・{{ e.note }}</template>
        </p>
      </div>
      <!-- 顏色是類型，文字是還剩幾天 -->
      <strong class="count num">{{ eventCountdown(e).text }}</strong>
    </li>
  </ul>
</template>

<style scoped>
.event {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 0;
}
.event--exam { --tone: var(--exam); }
.event--activity { --tone: var(--activity); }
.event--holiday { --tone: var(--holiday); }

.body {
  flex: 1;
  min-width: 0;
}
.title {
  font-weight: 700;
  line-height: 1.4;
}
.sub {
  margin-top: 1px;
  font-size: 0.8125rem;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.count {
  flex: none;
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--tone);
}
@media (min-width: 900px) {
  .event {
    padding: 16px 0;
  }
  .title {
    font-size: 1.0625rem;
  }
  .count {
    font-size: 1.0625rem;
  }
}
</style>
