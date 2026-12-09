<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/stores/auth'
import PageHero from '@/components/PageHero.vue'

const router = useRouter()
const { isAdmin, isOfficer } = useAuth()

// 在後台時登出或被降級，就離開後台
watch(isOfficer, (ok) => {
  if (!ok) router.replace({ name: 'more', query: { denied: '1' } })
})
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
    <PageHero title="後台" />
    <div class="sheet">
      <div class="segmented" role="tablist" aria-label="後台分頁">
        <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" @click="tab = t.key">
          {{ t.label }}
        </button>
      </div>
      <p class="empty">第四階段實作</p>
    </div>
  </main>
</template>
