<script setup>
import SiteHeader from './components/SiteHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import BottomNav from './components/BottomNav.vue'
import CursorFollower from './components/CursorFollower.vue'
import SelectionToolbar from './components/SelectionToolbar.vue'
import { supportsViewTransition } from './router'
</script>

<template>
  <SiteHeader />
  <RouterView v-slot="{ Component, route }">
    <!-- 支援 View Transitions 時由瀏覽器做換頁動畫，這裡就不用 Vue 的動畫 -->
    <Transition name="page" mode="out-in" :css="!supportsViewTransition">
      <component :is="Component" :key="route.path" />
    </Transition>
  </RouterView>
  <SiteFooter />
  <BottomNav />
  <CursorFollower />
  <SelectionToolbar />
</template>
