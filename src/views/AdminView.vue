<script setup>
import { ref, computed } from 'vue'
import { useAuth } from '@/stores/auth'

const { isAdmin } = useAuth()
const tab = ref('announcements')
const tabs = computed(() => [
  { key: 'announcements', label: '公告' },
  { key: 'events', label: '行事曆' },
  { key: 'officers', label: '科幹資料' },
  ...(isAdmin.value ? [{ key: 'roles', label: '權限' }] : [])
])
</script>

<template>
  <main class="page">
    <h1 class="page-title">後台</h1>
    <div class="segmented" role="tablist" aria-label="後台分頁">
      <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" @click="tab = t.key">
        {{ t.label }}
      </button>
    </div>
    <p class="card empty section">第四階段實作</p>
  </main>
</template>
