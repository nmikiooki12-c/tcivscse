<script setup>
// 鈴鐺打開的通知面板（手機從底部升起、電腦從右邊滑出來，跟其他面板一樣）。
// 點一則：標成已讀，有連結就過去。
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import AppSheet from '@/components/AppSheet.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useNotifications } from '@/stores/notifications'
import { KIND_LABEL } from '@/constants/notifications'

defineProps({ open: Boolean })
const emit = defineEmits(['close'])
const router = useRouter()
const { items, unreadCount, isUnread, markRead, markAll } = useNotifications()

const title = computed(() => (unreadCount.value ? `${unreadCount.value} 則還沒讀` : '都讀過了'))

function ago(d) {
  const m = Math.round((Date.now() - d.getTime()) / 60000)
  if (m < 1) return '剛剛'
  if (m < 60) return `${m} 分鐘前`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} 小時前`
  const days = Math.round(h / 24)
  if (days < 7) return `${days} 天前`
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function go(n) {
  markRead(n)
  // 只走站內路徑（/ 開頭、不是 // 開頭），規則也擋；多一層保險
  if (typeof n.link === 'string' && /^\/(?![/\\])/.test(n.link)) {
    emit('close')
    router.push(n.link)
  }
}
</script>

<template>
  <AppSheet :open="open" kicker="通知" :title="title" @close="emit('close')">
    <ul v-if="items.length" class="notifs">
      <li v-for="n in items" :key="n.id">
        <button type="button" class="notif" :class="{ 'is-unread': isUnread(n) }" @click="go(n)">
          <span class="notif-meta">
            <span class="notif-kind">{{ KIND_LABEL[n.kind] ?? '通知' }}</span>
            <span class="notif-time num">{{ ago(n.at) }}</span>
          </span>
          <span class="notif-title">{{ n.title }}</span>
          <span v-if="n.body" class="notif-body">{{ n.body }}</span>
          <AppIcon v-if="n.link" name="chevron-right" :size="18" class="notif-go" />
        </button>
      </li>
    </ul>
    <p v-else class="empty">最近沒有通知。科學會發的通知和新公告會出現在這裡。</p>

    <template v-if="unreadCount" #actions>
      <span class="spacer"></span>
      <button type="button" class="btn btn--plain btn--sm" @click="markAll">全部標為已讀</button>
    </template>
  </AppSheet>
</template>

<style scoped>
.notifs {
  list-style: none;
  margin: 0;
  padding: 0;
}
.notifs > li {
  border-bottom: 1px solid var(--line);
}
.notif {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'meta go' 'title go' 'body go';
  gap: 3px 12px;
  align-items: center;
  width: 100%;
  padding: 14px 0 14px 14px;
  border: 0;
  background: none;
  color: var(--ink-3);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
/* 還沒讀的：左邊一條粗線、標題變黑變粗（不用圓點） */
.notif::before {
  content: '';
  position: absolute;
  left: 0;
  top: 14px;
  bottom: 14px;
  width: 3px;
  background: var(--ink);
  transform: scaleY(0);
  transform-origin: top;
  transition: transform var(--dur-2) var(--ease-out);
}
.notif.is-unread::before {
  transform: scaleY(1);
}
.notif-meta {
  grid-area: meta;
  display: flex;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
}
.notif-title {
  grid-area: title;
  font-weight: 600;
  color: var(--ink-2);
  transition: transform var(--dur-2) var(--ease-out);
}
.notif.is-unread .notif-title {
  font-weight: 800;
  color: var(--ink);
}
.notif-body {
  grid-area: body;
  font-size: 0.875rem;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.notif.is-unread .notif-body {
  color: var(--ink-2);
}
.notif-go {
  grid-area: go;
  color: var(--ink-3);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
@media (hover: hover) {
  .notif:hover .notif-title {
    transform: translateX(6px);
  }
  .notif:hover .notif-go {
    color: var(--ink);
    transform: translateX(3px);
  }
}
.notif:active {
  opacity: 0.6;
}
.empty {
  margin: 0;
  padding: 24px 0;
  color: var(--ink-3);
}
</style>
