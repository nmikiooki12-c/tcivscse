<script setup>
// 導覽列的 icon（手機底部導覽列和電腦側邊欄共用同一套）：24×24、線寬 1.9、圓角端點，
// 平常是線框；外層加上 aria-current="page"（或 .is-on）時變實心，.line 挖空、.ring 維持線條。
defineProps({ name: { type: String, required: true }, size: { type: [Number, String], default: 24 } })
</script>

<template>
  <svg class="nav-ico" :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <template v-if="name === 'home'">
      <path d="M4 10.4 12 4l8 6.4v8.1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
      <path class="line" d="M10 20.5v-4.5h4v4.5" />
    </template>
    <template v-else-if="name === 'calendar'">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path class="line" d="M3.5 10h17" />
      <path class="ring" d="M8 3v4M16 3v4" />
    </template>
    <template v-else-if="name === 'news'">
      <path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v8a2.5 2.5 0 0 1-2.5 2.5h-7l-4.5 3.5v-3.5H6A2.5 2.5 0 0 1 3.5 15V7A2.5 2.5 0 0 1 6 4.5z" />
      <path class="line" d="M8 9.5h8M8 13h5" />
    </template>
    <template v-else-if="name === 'council'">
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0z" />
      <path class="ring" d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 14.2a6.4 6.4 0 0 1 3.5 5.8" />
    </template>
    <path v-else-if="name === 'sig'" class="ring" d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13" />
    <template v-else-if="name === 'admin'">
      <path d="M12 3.5 19.5 6.5v5c0 4.4-3.2 8-7.5 9-4.3-1-7.5-4.6-7.5-9v-5z" />
      <path class="line" d="m9 12 2.2 2.2L15.2 10" />
    </template>
    <template v-else-if="name === 'bell'">
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
      <path class="ring" d="M10 21.2h4" />
    </template>
    <template v-else-if="name === 'oj'">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3.5" />
      <path class="line" d="m7.5 9.5 2.5 2.5-2.5 2.5M12.5 14.5h4" />
    </template>
  </svg>
</template>

<style scoped>
.nav-ico {
  flex: none;
  overflow: visible;
}
.nav-ico :is(path, rect, circle) {
  fill: transparent;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: fill var(--dur-1) var(--ease-out), stroke var(--dur-1) var(--ease-out);
}
:is([aria-current='page'], .is-on) > .nav-ico :is(path, rect, circle) {
  fill: currentColor;
}
:is([aria-current='page'], .is-on) > .nav-ico .line {
  stroke: var(--nav-cut, var(--bg));
}
.nav-ico :is(.line, .ring) {
  fill: none !important;
}
</style>
