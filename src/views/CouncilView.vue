<script setup>
import { ref, computed } from 'vue'
import { officers, councilActivities } from '@/data/mock'
import { formatFullDate } from '@/utils/date'

const tab = ref('officers')
const tabs = [
  { key: 'officers', label: '科幹介紹' },
  { key: 'activities', label: '活動紀錄' },
  { key: 'election', label: '選舉專區' }
]

const currentTerm = computed(() => officers.reduce((max, o) => (Number(o.term) > Number(max) ? o.term : max), '0'))
const currentOfficers = computed(() =>
  officers.filter((o) => o.term === currentTerm.value).sort((a, b) => a.order - b.order)
)
const activities = computed(() => [...councilActivities].sort((a, b) => b.date - a.date))
</script>

<template>
  <main class="page">
    <h1 class="page-title">科學會</h1>
    <p class="page-lead">第 <span class="num">{{ currentTerm }}</span> 屆，共 {{ currentOfficers.length }} 位科幹為大家服務</p>

    <div class="segmented" role="tablist" aria-label="科學會分頁">
      <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" @click="tab = t.key">
        {{ t.label }}
      </button>
    </div>

    <section v-if="tab === 'officers'" class="section">
      <ul class="list officers">
        <li v-for="o in currentOfficers" :key="o.id" class="officer card">
          <img v-if="o.photo" :src="o.photo" :alt="o.name" class="avatar" loading="lazy" />
          <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
          <div>
            <p class="position">{{ o.position }}</p>
            <p class="name">{{ o.name }}</p>
            <p class="duty">{{ o.duty }}</p>
          </div>
        </li>
      </ul>
    </section>

    <section v-else-if="tab === 'activities'" class="section">
      <ol class="list timeline">
        <li v-for="a in activities" :key="a.id" class="card act">
          <p class="act-date num">{{ formatFullDate(a.date) }}</p>
          <h2 class="act-title">{{ a.title }}</h2>
          <p class="act-summary">{{ a.summary }}</p>
        </li>
      </ol>
    </section>

    <section v-else class="section election">
      <div class="card status">
        <p class="status-main">目前沒有進行中的選舉</p>
        <p class="muted">選舉公告後，這裡會列出時程、候選人和投票方式。</p>
      </div>
      <div v-for="block in ['選舉時程', '候選人', '投票方式', '開票結果']" :key="block" class="card placeholder">
        <h2 class="section-title">{{ block }}</h2>
        <p class="muted">尚未公布</p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.officers {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}
.officer {
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 14px;
}
.avatar {
  flex: none;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  object-fit: cover;
}
.avatar--initial {
  display: grid;
  place-items: center;
  background: var(--surface-2);
  color: var(--ink-2);
  font-weight: 700;
}
.position {
  font-size: 0.8125rem;
  color: var(--ink-2);
  font-weight: 600;
}
.name {
  font-size: 1.0625rem;
  font-weight: 700;
}
.duty {
  font-size: 0.8125rem;
  color: var(--ink-3);
}

.timeline {
  display: grid;
  gap: 10px;
}
.act {
  padding: 14px 16px;
}
.act-date {
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.act-title {
  font-size: 1.0625rem;
  font-weight: 700;
}
.act-summary {
  font-size: 0.875rem;
  color: var(--ink-2);
}

.election {
  display: grid;
  gap: 10px;
}
.status {
  padding: 18px 16px;
}
.status-main {
  font-size: 1.125rem;
  font-weight: 700;
}
.placeholder {
  padding: 14px 16px;
  border: 1px dashed var(--line);
  box-shadow: none;
}
</style>
