<script setup>
// 競賽成績 /awards：資訊科選手在全國工科技藝競賽、全國技能競賽的成績，依職類整理。
// 資料在 src/constants/competitions.js（整理自資訊科官網），新的成績出來時加在那裡。
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import {
  craftResults,
  CRAFT_CATEGORIES,
  skillResults,
  SKILL_CATEGORIES,
  COMPETITION_SOURCES
} from '@/constants/competitions'

const route = useRoute()
const router = useRouter()

const tabs = [
  { key: 'craft', label: '工科技藝競賽' },
  { key: 'skills', label: '全國技能競賽' }
]
const tab = computed(() => (route.query.tab === 'skills' ? 'skills' : 'craft'))
function setTab(key) {
  router.replace({ query: { ...route.query, tab: key === 'craft' ? undefined : key, cat: undefined } })
}

const rankText = (r) => (typeof r === 'number' ? `第 ${r} 名` : r || '參賽')
const isTop = (r) => typeof r === 'number' && r <= 3

// ---------- 最新成績（最上面先講結論） ----------
const latest = craftResults[0]

// ---------- 工科技藝競賽：兩個職類各一欄 ----------
const craftByCat = computed(() =>
  CRAFT_CATEGORIES.map((cat) => {
    const rows = craftResults.flatMap((y) =>
      y.entries.filter((e) => e.category === cat).map((e) => ({ ...e, year: y.year, venue: y.venue }))
    )
    const firsts = rows.filter((r) => r.rank === 1).length
    const top3 = rows.filter((r) => isTop(r.rank)).length
    return { cat, rows, firsts, top3 }
  })
)

// ---------- 全國技能競賽：職類篩選 ----------
const cat = computed(() => (SKILL_CATEGORIES.some((c) => c.id === route.query.cat) ? route.query.cat : 'all'))
function setCat(id) {
  router.replace({ query: { ...route.query, cat: id === 'all' ? undefined : id } })
}
const skillByCat = computed(() =>
  SKILL_CATEGORIES.filter((c) => cat.value === 'all' || c.id === cat.value)
    .map((c) => {
      const rows = skillResults.flatMap((r) =>
        r.entries
          .filter((e) => e.category === c.id)
          .map((e) => ({ ...e, edition: r.edition, year: r.year, stage: r.stage }))
      )
      const national = rows.filter((r) => r.stage === 'national').length
      return { ...c, rows, national }
    })
    .filter((c) => c.rows.length)
)
const skillCounts = computed(() => {
  const m = {}
  for (const r of skillResults) for (const e of r.entries) m[e.category] = (m[e.category] ?? 0) + 1
  return m
})
</script>

<template>
  <main class="page">
    <PageHero title="競賽成績">
      <p class="hero-lead">資訊科選手在全國工科技藝競賽、全國技能競賽的成績，依職類整理。</p>
    </PageHero>

    <div class="sheet">
    <!-- 最新 -->
    <section v-reveal class="section latest">
      <div class="section-head">
        <h2 class="section-title">{{ latest.year }} 學年度工科技藝競賽</h2>
        <span class="head-note">最新</span>
      </div>
      <ul class="entries">
        <li v-for="e in latest.entries" :key="e.name">
          <div class="entry">
            <span class="entry-meta">{{ e.category }}</span>
            <span class="entry-title">{{ e.name }}</span>
            <span class="entry-sub">指導老師 {{ e.teacher }}</span>
            <span class="entry-aside">
              <template v-if="typeof e.rank === 'number'">第 <b class="num">{{ e.rank }}</b> 名</template>
              <template v-else>{{ rankText(e.rank) }}</template>
            </span>
          </div>
        </li>
      </ul>
    </section>

    <div class="segmented awards-tabs" role="tablist" aria-label="競賽">
      <button
        v-for="t in tabs"
        :key="t.key"
        role="tab"
        :aria-selected="tab === t.key"
        @click="setTab(t.key)"
      >
        {{ t.label }}
      </button>
    </div>

    <Transition name="swap" mode="out-in">
      <!-- 工科技藝競賽 -->
      <div v-if="tab === 'craft'" key="craft" class="panel">
        <p class="panel-lead">
          教育部主辦，每年一次，各校每個職類派一位選手。資訊科參加<b>電腦軟體設計</b>和<b>電腦修護</b>兩個職類。
        </p>
        <div class="split">
          <section v-for="c in craftByCat" :key="c.cat" class="section">
            <div class="section-head">
              <h2 class="section-title">{{ c.cat }}</h2>
              <span class="head-note num">冠軍 {{ c.firsts }} 次・前三名 {{ c.top3 }} 次</span>
            </div>
            <ul class="entries">
              <li v-for="r in c.rows" :key="r.year">
                <div class="entry" :class="{ 'is-top': isTop(r.rank) }">
                  <span class="entry-meta"><span class="num">{{ r.year }} 年</span><span v-if="r.venue">{{ r.venue }}</span></span>
                  <span class="entry-title">{{ r.name }}</span>
                  <span class="entry-sub">指導老師 {{ r.teacher }}</span>
                  <span class="entry-aside">
                    <template v-if="typeof r.rank === 'number'"><b class="num">{{ r.rank }}</b>名</template>
                    <template v-else><span class="rank-word">{{ rankText(r.rank) }}</span></template>
                  </span>
                </div>
              </li>
            </ul>
          </section>
        </div>
        <p class="source">
          資料整理自
          <a :href="COMPETITION_SOURCES.craft" target="_blank" rel="noopener" data-cursor="開啟 ↗">資訊科官網・工科技藝競賽</a>
          ，有錯誤請告訴科學會。
        </p>
      </div>

      <!-- 全國技能競賽 -->
      <div v-else key="skills" class="panel">
        <p class="panel-lead">
          勞動部主辦。每年四月先比<b>分區賽</b>，各職類前五名晉級八月的<b>全國賽</b>，全國賽前三名可以參加國手選拔。
        </p>
        <div class="chips" role="group" aria-label="職類">
          <button type="button" class="chip" :aria-pressed="cat === 'all'" @click="setCat('all')">全部</button>
          <button
            v-for="c in SKILL_CATEGORIES"
            :key="c.id"
            type="button"
            class="chip"
            :aria-pressed="cat === c.id"
            @click="setCat(c.id)"
          >
            {{ c.name }}<span class="chip-n num">{{ skillCounts[c.id] ?? 0 }}</span>
          </button>
        </div>

        <section v-for="c in skillByCat" :key="c.id" class="section">
          <div class="section-head">
            <h2 class="section-title">{{ c.name }}<span v-if="c.aka" class="aka">舊稱{{ c.aka }}</span></h2>
            <span class="head-note num">全國賽得獎 {{ c.national }} 人次</span>
          </div>
          <ul class="entries">
            <li v-for="(r, i) in c.rows" :key="`${r.edition}-${r.stage}-${r.name}-${i}`">
              <div class="entry" :class="{ 'is-top': isTop(r.rank) && r.stage === 'national' }">
                <span class="entry-meta">
                  <span class="num">{{ r.year }} 年・第 {{ r.edition }} 屆</span>
                  <span class="stage" :class="`stage-${r.stage}`">{{ r.stage === 'national' ? '全國賽' : '分區賽' }}</span>
                </span>
                <span class="entry-title">{{ r.name }}</span>
                <span v-if="r.teacher" class="entry-sub">指導老師 {{ r.teacher }}</span>
                <span class="entry-aside">
                  <template v-if="typeof r.rank === 'number'"><b class="num">{{ r.rank }}</b>名</template>
                  <template v-else><span class="rank-word">{{ r.rank }}</span></template>
                </span>
              </div>
            </li>
          </ul>
        </section>
        <p class="source">
          資料整理自
          <a :href="COMPETITION_SOURCES.skills" target="_blank" rel="noopener" data-cursor="開啟 ↗">資訊科官網・全國技能競賽</a>
          （第 46～52、56 屆），有錯誤或缺漏請告訴科學會。
        </p>
      </div>
    </Transition>
    </div>
  </main>
</template>

<style scoped>
.latest .entry-aside b {
  font-size: clamp(2.5rem, 6vw, 4rem);
}
.head-note {
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.awards-tabs {
  position: sticky;
  top: var(--topnav-h);
  z-index: 5;
  margin-top: 48px;
  background: var(--bg);
}
@media (max-width: 899.98px) and (hover: none) {
  .awards-tabs {
    top: 0;
  }
}
.awards-tabs button {
  font-size: 1.0625rem;
}
.panel {
  margin-top: 24px;
}
.panel-lead {
  max-width: 44em;
  font-size: 0.9375rem;
  color: var(--ink-2);
}
.panel-lead b {
  color: var(--ink);
}
.panel .section {
  margin-top: 32px;
}
/* 名次：前三名用最粗的黑，其他用灰，一眼看出好成績 */
.entry-aside b {
  color: var(--ink-3);
}
.is-top .entry-aside b {
  color: var(--ink);
}
.rank-word {
  font-size: 0.9375rem;
  color: var(--ink-3);
}
.stage {
  font-weight: 700;
}
.stage-national {
  color: var(--ink);
}
.aka {
  margin-left: 10px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-3);
}
.chips {
  margin-top: 20px;
}
.chip-n {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  opacity: 0.6;
}
.source {
  margin-top: 32px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.source a {
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
