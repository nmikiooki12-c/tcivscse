<script setup>
// 首頁：現在可以報名的活動。沒登入、或沒有開放中的活動時整塊不出現。
import { computed } from 'vue'
import { isDemo, stateOf, useSignups } from '@/stores/signups'
import { formatDate } from '@/utils/date'
import AppIcon from '@/components/AppIcon.vue'

const { upcoming } = useSignups()
// 預覽網址要加 ?signup=1 首頁才放假的活動，不然看其他改動時會多一塊
const show = computed(() => !isDemo.value || new URLSearchParams(location.search).get('signup') === '1')
const items = computed(() => (show.value ? upcoming.value.filter((s) => ['open', 'joined'].includes(stateOf(s))).slice(0, 3) : []))
const tail = (s) => (stateOf(s) === 'joined' ? '你報名了' : s.limit ? `剩 ${s.limit - s.count} 個位子` : '還可以報名')
</script>

<template>
  <section v-if="items.length" class="band signup-now" aria-labelledby="signup-title">
    <div class="container">
      <h2 id="signup-title" class="head">可以報名的活動</h2>
      <ul>
        <li v-for="s in items" :key="s.id">
          <RouterLink :to="`/signup/${s.id}`" class="row" :class="{ 'is-mine': stateOf(s) === 'joined' }">
            <span class="day num">{{ formatDate(s.start) }}</span>
            <span class="name">{{ s.title }}</span>
            <span class="tail num">{{ tail(s) }}</span>
            <AppIcon name="chevron-right" :size="18" />
          </RouterLink>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.head {
  margin: 0 0 6px;
  font-size: 1.125rem;
  font-weight: 800;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
li + li {
  border-top: 1px solid var(--line);
}
.row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) auto 18px;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  color: var(--ink);
  text-decoration: none;
}
.day,
.tail {
  font-size: 0.875rem;
  color: var(--ink-2);
}
.name {
  font-weight: 700;
}
.tail {
  font-weight: 700;
}
.is-mine .tail {
  color: var(--brand);
}
.row svg {
  color: var(--ink-3);
}
@media (max-width: 560px) {
  .row {
    grid-template-columns: minmax(0, 1fr) auto 18px;
    gap: 0 10px;
    padding: 10px 0;
  }
  .day {
    grid-column: 1;
    grid-row: 2;
    font-size: 0.8125rem;
  }
  .name {
    grid-column: 1;
    grid-row: 1;
  }
  .tail,
  .row svg {
    grid-row: 1 / span 2;
  }
}
</style>
