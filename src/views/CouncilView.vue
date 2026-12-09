<script setup>
import { ref, computed } from 'vue'
import PageHero from '@/components/PageHero.vue'
import { councilActivities } from '@/data/mock'
import { useOfficers } from '@/stores/content'
import { formatFullDate } from '@/utils/date'

const tab = ref('officers')
const tabs = [
  { key: 'officers', label: '科幹介紹' },
  { key: 'activities', label: '活動紀錄' },
  { key: 'election', label: '選舉專區' }
]

// 科幹讀 Firestore（最新一屆）；活動紀錄的資料結構第五階段再定，先用示範資料
const { officers: currentOfficers, term: currentTerm, status: officersStatus } = useOfficers()
const activities = computed(() => [...councilActivities].sort((a, b) => b.date - a.date))
</script>

<template>
  <main class="page">
    <PageHero title="科學會">
      <p v-if="currentOfficers.length" class="hero-lead">
        第 <strong class="num">{{ currentTerm }}</strong> 屆，共 <strong>{{ currentOfficers.length }} 位科幹</strong>為大家服務
      </p>
      <p v-else-if="officersStatus === 'loading'" class="hero-lead">讀取科幹資料中…</p>
      <p v-else class="hero-lead">科幹資料還沒建立</p>
    </PageHero>

    <div class="sheet">
    <div class="segmented" role="tablist" aria-label="科學會分頁">
      <button v-for="t in tabs" :key="t.key" role="tab" :aria-selected="tab === t.key" @click="tab = t.key">
        {{ t.label }}
      </button>
    </div>

    <section v-if="tab === 'officers'">
      <ul class="card-grid officers">
        <li v-for="(o, i) in currentOfficers" :key="o.id" v-reveal="i * 70">
          <div v-tilt v-spotlight class="officer glow">
            <img v-if="o.photo" :src="o.photo" :alt="o.name" class="avatar" loading="lazy" />
            <span v-else class="avatar avatar--initial" aria-hidden="true">{{ o.name.slice(-2) }}</span>
            <p class="position">{{ o.position }}</p>
            <p class="name">{{ o.name }}</p>
            <p class="duty">{{ o.duty }}</p>
          </div>
        </li>
      </ul>
    </section>

    <section v-else-if="tab === 'activities'">
      <ul class="rows acts">
        <li v-for="(a, i) in activities" :key="a.id" v-reveal="i * 70" class="act">
          <p class="act-date num">{{ formatFullDate(a.date) }}</p>
          <h2 class="act-title">{{ a.title }}</h2>
          <p class="act-summary">{{ a.summary }}</p>
        </li>
      </ul>
    </section>

    <section v-else class="election">
      <p class="status-main">目前沒有進行中的選舉</p>
      <p class="muted">選舉公告後，這裡會列出時程、候選人和投票方式。</p>
      <ul class="rows placeholders">
        <li v-for="block in ['選舉時程', '候選人', '投票方式', '開票結果']" :key="block">
          <span>{{ block }}</span><span class="muted">尚未公布</span>
        </li>
      </ul>
    </section>
    </div>
  </main>
</template>

<style scoped>
.officers {
  margin-top: 24px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr));
}
.officer {
  height: 100%;
  padding: 24px;
}
.avatar {
  display: block;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
}
.avatar--initial {
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #5a3bf0, #241070);
  color: #fff;
  font-size: 1.0625rem;
  font-weight: 800;
}
.position {
  margin-top: 18px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--brand);
}
.name {
  font-size: 1.375rem;
  font-weight: 800;
}
.duty {
  margin-top: 4px;
  font-size: 0.875rem;
  color: var(--ink-2);
}
.acts {
  max-width: 760px;
}

.act {
  padding: 14px 0;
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
  padding-top: 20px;
}
.status-main {
  font-size: 1.25rem;
  font-weight: 700;
}
.placeholders {
  margin-top: 16px;
  border-top: 1px solid var(--line);
}
.placeholders li {
  display: flex;
  justify-content: space-between;
  padding: 14px 0;
}
</style>
