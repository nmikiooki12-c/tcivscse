<script setup>
// 一場活動的報名卡：左邊是日期，右邊是內容。有人數上限時，一顆玻璃珠是一個位子，
// 報名後最後一顆變成自己的，一眼看得出還剩多少。
import { computed, ref } from 'vue'
import { canCancel, setJoined, stateOf } from '@/stores/signups'
import { WEEKDAYS, daysUntil } from '@/utils/date'
import { tapFeel } from '@/utils/haptics'

const props = defineProps({ item: { type: Object, required: true } })
const pad = (n) => String(n).padStart(2, '0')
const time = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const st = computed(() => stateOf(props.item))
const left = computed(() => Math.max(0, props.item.limit - props.item.count))
const days = computed(() => daysUntil(props.item.start))
const dayText = computed(() => (days.value <= 0 ? '今天' : days.value === 1 ? '明天' : `還有 ${days.value} 天`))
const closeText = computed(() => {
  const d = props.item.closeAt
  return `${d.getMonth() + 1}/${d.getDate()} ${time(d)} 截止`
})
const seatText = computed(() => {
  const s = props.item
  if (!s.limit) return `已經有 ${s.count} 人報名`
  return left.value ? `剩 ${left.value} 個位子，共 ${s.limit} 個` : `${s.limit} 個位子都滿了`
})
const seats = computed(() => (props.item.limit && props.item.limit <= 80 ? props.item.limit : 0))

const busy = ref(false)
const error = ref('')
async function set(want) {
  if (!want && !confirm(`要取消「${props.item.title}」的報名嗎？位子會讓給別人。`)) return
  busy.value = true
  error.value = await setJoined(props.item, want)
  busy.value = false
  if (!error.value && want) tapFeel()
}
</script>

<template>
  <article class="signup glass" :class="`is-${st}`">
    <p class="when num">
      <span class="when-month">{{ item.start.getMonth() + 1 }} 月</span>
      <b class="when-day">{{ item.start.getDate() }}</b>
      <span class="when-week">週{{ WEEKDAYS[item.start.getDay()] }} {{ time(item.start) }}</span>
    </p>
    <div class="what">
      <h2 class="title">{{ item.title }}</h2>
      <p class="facts"><span>{{ dayText }}</span><span v-if="item.place">{{ item.place }}</span></p>
      <p v-if="item.note" class="note">{{ item.note }}</p>

      <div v-if="seats" class="room">
        <div class="seats" aria-hidden="true">
          <i v-for="n in seats" :key="n" :class="{ 'is-taken': n <= item.count, 'is-mine': st === 'joined' && n === item.count }"></i>
        </div>
        <p class="count num"><b>{{ left }}</b><span>{{ left ? '個空位' : '都滿了' }}</span></p>
      </div>
      <div class="foot">
        <p class="left num">
          <b v-if="st === 'joined'">你報名了</b>
          <b v-else-if="!seats">{{ seatText }}</b>
          <span>{{ st === 'closed' ? '報名已經截止' : closeText }}</span>
        </p>
        <button v-if="st === 'open'" type="button" class="btn" :disabled="busy" :aria-busy="busy" @click="set(true)">{{ busy ? '報名中…' : '我要報名' }}</button>
        <button v-else-if="st === 'joined' && canCancel(item)" type="button" class="btn btn--plain" :disabled="busy" :aria-busy="busy" @click="set(false)">取消報名</button>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    </div>
  </article>
</template>

<style scoped>
.signup {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 24px;
  padding: 24px;
  border-radius: 28px;
}
.when {
  display: grid;
  align-content: start;
  justify-items: center;
  margin: 0;
  font-size: 0.8125rem;
  color: var(--ink-2);
  text-align: center;
}
.when-month {
  font-weight: 700;
}
.when-day {
  font-size: 3.25rem;
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.04em;
  color: var(--ink);
}
.when-week {
  white-space: nowrap;
}
.title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.4;
}
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  margin: 4px 0 0;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.facts span:first-child {
  font-weight: 700;
  color: var(--ink);
}
.note {
  margin: 10px 0 0;
  line-height: 1.7;
  color: var(--ink-2);
  white-space: pre-line;
}
/* 座位：坐了人的是深色玻璃珠，空的是透明的，自己的是主題色 */
.room {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-top: 18px;
}
/* 一排 10 個，好數 */
.seats {
  display: grid;
  grid-template-columns: repeat(10, 16px);
  gap: 7px;
}
.seats i {
  height: 16px;
  border-radius: 50%;
  background: rgb(var(--brand-rgb) / 0.16);
  transition: background-color 0.3s ease;
}
.seats .is-taken {
  background: var(--pick);
}
.count {
  display: grid;
  margin: 0;
  font-size: 0.8125rem;
  color: var(--ink-2);
  white-space: nowrap;
}
.count b {
  font-size: 2.5rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--ink);
}
.seats .is-mine {
  background: var(--brand);
  animation: sit 460ms var(--ease-glass);
}
@keyframes sit {
  from {
    transform: translateY(-14px) scale(1.5);
    opacity: 0;
  }
}
.is-closed .room,
.is-full .room {
  opacity: 0.55;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  margin-top: 16px;
}
.left {
  display: grid;
  gap: 1px;
  margin: 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.left b {
  font-size: 0.9375rem;
  color: var(--ink);
}
.is-joined .left b {
  color: var(--brand);
}
@media (min-width: 900px) {
  .seats {
    grid-template-columns: repeat(20, 16px);
  }
}
@media (max-width: 359.98px) {
  .seats {
    grid-template-columns: repeat(10, 13px);
    gap: 5px;
  }
  .seats i {
    height: 13px;
  }
}
@media (max-width: 560px) {
  .signup {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    padding: 20px;
  }
  .when {
    display: flex;
    align-items: baseline;
    gap: 8px;
    justify-self: start;
  }
  .when-day {
    font-size: 2.25rem;
  }
  .foot .btn {
    width: 100%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .seats .is-mine {
    animation: none;
  }
}
</style>
