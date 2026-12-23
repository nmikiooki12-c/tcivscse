<script setup>
// 常用連結（分組）：學校（後台可改＋IG）、升學與考試、程式與檢定、科學與競賽
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { linkGroups } from '@/constants/links'
import { learningLinks } from '@/constants/about'
import { useSettings, useSiteContent } from '@/stores/content'
import { safeUrl } from '@/utils/safeUrl'

const { content } = useSiteContent()
const { settings } = useSettings()

const groups = computed(() => [
  {
    id: 'school',
    title: '學校',
    items: [
      ...content.value.links.items.filter((l) => safeUrl(l.url)),
      ...(safeUrl(settings.value.igUrl) ? [{ label: '科學會 Instagram', url: settings.value.igUrl }] : [])
    ]
  },
  { id: 'code', title: '程式與學習', items: learningLinks },
  ...linkGroups
])
</script>

<template>
  <div class="lg-wrap"><div class="link-groups">
    <section v-for="g in groups" :key="g.id" class="lg" :aria-labelledby="`lg-${g.id}`">
      <h3 :id="`lg-${g.id}`" class="lg-title">{{ g.title }}</h3>
      <ul class="lg-list">
        <li v-for="l in g.items" :key="l.url">
          <a :href="safeUrl(l.url)" target="_blank" rel="noopener" class="lg-row" data-cursor="開啟 ↗">
            <span class="lg-text">
              <span class="lg-label">{{ l.label }}</span>
              <span v-if="l.note" class="lg-note">{{ l.note }}</span>
            </span>
            <AppIcon name="external" :size="16" class="lg-go" />
          </a>
        </li>
      </ul>
    </section>
  </div></div>
</template>

<style scoped>
.link-groups {
  display: grid;
  gap: 28px 40px;
}
/* 放得下就兩欄（首頁整排寬、「關於資訊科」裡只有半邊，所以看容器寬度） */
.lg-wrap {
  container-type: inline-size;
}
@container (min-width: 620px) {
  .link-groups {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.lg-title {
  padding-bottom: 8px;
  border-bottom: 2px solid var(--ink);
  font-size: 0.8125rem;
  font-weight: 800;
  letter-spacing: 0.04em;
}
.lg-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.lg-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  transition: padding var(--dur-2) var(--ease-out), color var(--dur-1);
}
.lg-text {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.lg-label {
  font-weight: 700;
}
.lg-note {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.lg-go {
  flex: none;
  color: var(--ink-3);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
@media (hover: hover) {
  .lg-row:hover {
    padding-left: 6px;
    color: var(--brand);
  }
  .lg-row:hover .lg-go {
    color: var(--brand);
    transform: translate(2px, -2px);
  }
}
</style>
