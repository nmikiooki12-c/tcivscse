<script setup>
// 行事曆點一個事項打開的面板：看詳細，並直接決定要不要放在首頁上方倒數（跟首頁「調整倒數」存在同一個地方）。
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AppSheet from '@/components/AppSheet.vue'
import AppIcon from '@/components/AppIcon.vue'
import { EVENT_TYPES } from '@/constants/types'
import { usePrefs } from '@/stores/prefs'
import { COUNTDOWN_KEY_MAX, COUNTDOWN_MAX, DEFAULT_COUNTDOWNS } from '@/utils/countdowns'
import { eventCountdown, formatRange } from '@/utils/date'
import { splitNote } from '@/utils/note'

const props = defineProps({
  open: { type: Boolean, default: false },
  event: { type: Object, default: null }
})
const emit = defineEmits(['close'])

const { prefs, synced, savePrefs } = usePrefs()
const busy = ref(false)
const error = ref('')
watch(
  () => props.open,
  (o) => {
    if (o) error.value = ''
  }
)

// 首頁現在顯示的倒數（沒選過＝只有統測）
const current = computed(() => (prefs.value.countdowns.length ? prefs.value.countdowns : [...DEFAULT_COUNTDOWNS]))
// 統測用固定的 'exam'（日期以後台設定為準），其他事項用標題記
const key = computed(() => (!props.event ? '' : /統一入學測驗/.test(props.event.title) ? 'exam' : `ev:${props.event.title}`))
const pinned = computed(() => current.value.includes(key.value))
const isFirst = computed(() => current.value[0] === key.value)
const countdown = computed(() => (props.event ? eventCountdown(props.event) : null))
const isPast = computed(() => countdown.value?.state === 'past')
const tooLong = computed(() => key.value.length > COUNTDOWN_KEY_MAX)
const full = computed(() => !pinned.value && current.value.length >= COUNTDOWN_MAX)
const canToggle = computed(() => !!props.event && !busy.value && (pinned.value || (!isPast.value && !tooLong.value && !full.value)))

const reason = computed(() => {
  if (pinned.value) return isFirst.value ? '現在是首頁最大的那個倒數' : `首頁倒數 ${current.value.length} / ${COUNTDOWN_MAX}`
  if (isPast.value) return '已經結束了，不能倒數'
  if (tooLong.value) return '名字太長，沒辦法放到首頁'
  if (full.value) return `首頁已經有 ${COUNTDOWN_MAX} 個倒數，先拿掉一個再放`
  return `首頁倒數 ${current.value.length} / ${COUNTDOWN_MAX}・${synced.value ? '存在你的帳號' : '只存在這台裝置'}`
})

async function save(list) {
  busy.value = true
  error.value = ''
  try {
    await savePrefs({ countdowns: list })
  } catch {
    error.value = '存不起來，請檢查網路再試一次。這台裝置上已經先換好了。'
  } finally {
    busy.value = false
  }
}
function toggle() {
  if (!canToggle.value) return
  save(pinned.value ? current.value.filter((k) => k !== key.value) : [...current.value, key.value])
}
function makeFirst() {
  if (!pinned.value || isFirst.value || busy.value) return
  save([key.value, ...current.value.filter((k) => k !== key.value)])
}
</script>

<template>
  <AppSheet :open="open && !!event" :kicker="event ? EVENT_TYPES[event.type].label : ''" :title="event?.title ?? ''" :busy="busy" @close="emit('close')">
    <template v-if="event">
      <p class="pin-when num">
        <span>{{ formatRange(event.start, event.end) }}</span>
        <strong :class="`tone-${EVENT_TYPES[event.type].tone}`">{{ countdown.text }}</strong>
      </p>
      <p v-if="event.note" class="pin-note">
        <template v-for="(p, i) in splitNote(event.note)" :key="i"
          ><a v-if="p.url" :href="p.url" target="_blank" rel="noopener noreferrer" class="note-link">{{ p.text }} ↗</a
          ><template v-else>{{ p.text }}</template></template
        >
      </p>

      <label class="pin-row" :class="{ 'is-off': !canToggle && !pinned }">
        <span class="pin-text">
          <span class="pin-title"><AppIcon name="pin" :size="16" />放在首頁上方倒數</span>
          <span class="pin-sub">{{ reason }}</span>
        </span>
        <input type="checkbox" class="switch" :checked="pinned" :disabled="!canToggle" @change="toggle" />
      </label>
      <button v-if="pinned && !isFirst" type="button" class="btn btn--plain btn--sm pin-first" :disabled="busy" @click="makeFirst">改成首頁最大的倒數</button>
      <p v-if="error" class="pin-error" role="alert">{{ error }}</p>
      <p v-if="full" class="pin-more">
        <RouterLink to="/" class="section-link" @click="emit('close')">到首頁調整倒數</RouterLink>
      </p>
    </template>
  </AppSheet>
</template>

<style scoped>
.pin-when {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  color: var(--ink-2);
}
.pin-when strong {
  color: var(--tone, var(--ink));
}
.pin-note {
  margin: 10px 0 0;
  white-space: pre-line; /* 考程一行一科 */
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.note-link {
  color: var(--brand);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.pin-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 20px;
  padding: 16px 0;
  border-block: 1px solid var(--line);
  cursor: pointer;
}
.pin-row.is-off {
  cursor: default;
}
.pin-text {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.pin-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  color: var(--ink);
}
.pin-sub {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
.pin-first {
  margin-top: 14px;
}
.pin-error {
  margin: 12px 0 0;
  color: var(--ink);
  font-weight: 700;
  font-size: 0.875rem;
}
.pin-more {
  margin: 14px 0 0;
}
</style>
