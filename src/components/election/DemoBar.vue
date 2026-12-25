<script setup>
// 預覽網址最上面的操作列：換日期、換身分，把整場選舉走一遍。正式網站沒有。
import { useRouter } from 'vue-router'
import { DEMO_ROLES, DEMO_STAGES, demoAs, demoStage, isDemo } from '@/election/store'

const router = useRouter()
function become(r) {
  demoAs.value = r.key
  router.push(r.to)
}
</script>

<template>
  <aside v-if="isDemo" class="demo" aria-label="預覽操作列" data-no-i18n>
    <p class="demo-note">預覽用：人名、照片、票數都是假的，怎麼按都不會動到正式資料。換日期會重新開始。</p>
    <div class="segmented" role="group" aria-label="日期">
      <button v-for="s in DEMO_STAGES" :key="s.key" type="button" class="num" :aria-pressed="demoStage === s.key" @click="demoStage = s.key">{{ s.label }}</button>
    </div>
    <div class="segmented" role="group" aria-label="身分">
      <button v-for="r in DEMO_ROLES" :key="r.key" type="button" :aria-pressed="demoAs === r.key" @click="become(r)">{{ r.label }}</button>
    </div>
  </aside>
</template>

<style scoped>
.demo {
  display: grid;
  gap: 8px;
  justify-items: start;
  margin: 16px 0 28px;
}
.demo > * {
  max-width: 100%;
}
@media (max-width: 899.98px) {
  .demo .segmented {
    flex-wrap: wrap;
    border-radius: 26px;
  }
  .demo .segmented button {
    flex: 0 0 auto;
    min-height: 36px;
  }
}
.demo-note {
  font-size: 0.8125rem;
  color: var(--ink-2);
}
</style>
