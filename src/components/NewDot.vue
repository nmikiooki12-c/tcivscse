<script setup>
// 還沒看過的公告：標題前面一個小點，打開那則就消失。
// 已讀和鈴鐺共用（src/stores/notifications.js）：登入的人記在帳號，沒登入記在這台裝置；太久以前的公告不標
import { computed } from 'vue'
import { useNotifications } from '@/stores/notifications'

const props = defineProps({ item: { type: Object, required: true } })
const { isUnread, readReady } = useNotifications()
const show = computed(() => readReady.value && !!props.item.createdAt && isUnread({ id: `a:${props.item.id}`, at: props.item.createdAt }))
</script>

<template>
  <span v-if="show" class="new-dot"><span class="sr-only">還沒看過：</span></span>
</template>

<style scoped>
/* 放在標題左邊的空白裡，看過消失時字不會跟著移動 */
.new-dot {
  position: absolute;
  top: 0.725em;
  left: -13px;
  width: 7px;
  height: 7px;
  margin-top: -3.5px;
  border-radius: 50%;
  background: var(--brand);
}
</style>
