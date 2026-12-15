<script setup>
// 競賽成績 /awards：資訊科選手在全國工科技藝競賽、全國技能競賽（依職類整理）、臺灣國際科展的成績。
// 資料在 src/constants/competitions.js（整理自資訊科官網），新的成績出來時加在那裡。
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import AwardList from '@/components/AwardList.vue'
import AwardStats from '@/components/AwardStats.vue'
import {
  craftResults,
  CRAFT_CATEGORIES,
  skillResults,
  SKILL_CATEGORIES,
  TEAM_CATEGORIES,
  scienceFairResults,
  COMPETITION_SOURCES
} from '@/constants/competitions'

const route = useRoute()
const router = useRouter()

const tabs = [
  { key: 'craft', label: '工科技藝競賽' },
  { key: 'skills', label: '全國技能競賽' },
  { key: 'science', label: '臺灣國際科展' }
]
const tab = computed(() => (tabs.some((t) => t.key === route.query.tab) ? route.query.tab : 'craft'))
function setTab(key) {
  router.replace({ query: { ...route.query, tab: key === 'craft' ? undefined : key, cat: undefined } })
}

const isTop = (r) => typeof r === 'number' && r <= 3

// ---------- 最新成績（最上面先講結論） ----------
const latest = craftResults[0]
const latestRows = latest.entries.map((e) => ({
  key: e.name,
  lead: e.category.replace('電腦', ''),
  name: e.name,
  teacher: e.teacher,
  rank: e.rank,
  top: isTop(e.rank)
}))
// 十年以前的成績收起來，點「更早的 N 筆」才展開
const newestYear = Math.max(...craftResults.map((y) => y.year), ...skillResults.map((r) => r.year))
const FOLD_BEFORE = newestYear - 10

// ---------- 工科技藝競賽：兩個職類各一欄 ----------
const craftByCat = computed(() =>
  CRAFT_CATEGORIES.map((cat) => {
    const rows = craftResults.flatMap((y) =>
      y.entries.filter((e) => e.category === cat).map((e) => ({ ...e, year: y.year, venue: y.venue }))
    )
    const firsts = rows.filter((r) => r.rank === 1).length
    const top3 = rows.filter((r) => isTop(r.rank)).length
    const list = rows.map((r) => ({
      key: `${r.year}-${r.name}`,
      lead: r.year,
      year: r.year,
      name: r.name,
      teacher: r.teacher,
      place: r.venue,
      rank: r.rank,
      top: isTop(r.rank)
    }))
    return { cat, rows, list, firsts, top3 }
  })
)

// 工科技藝競賽最上面的統計
const craftAll = craftResults.flatMap((y) => y.entries)
const craftStats = {
  numbers: [
    { label: '冠軍', value: craftAll.filter((e) => e.rank === 1).length, unit: '次' },
    { label: '前三名', value: craftAll.filter((e) => isTop(e.rank)).length, unit: '次' },
    { label: '出賽', value: craftAll.length, unit: '人次' }
  ],
  bars: CRAFT_CATEGORIES.map((c) => {
    const rows = craftAll.filter((e) => e.category === c)
    return {
      label: c,
      segs: [
        { kind: 'gold', n: rows.filter((e) => e.rank === 1).length },
        { kind: 'top', n: rows.filter((e) => e.rank === 2 || e.rank === 3).length },
        { kind: 'rest', n: rows.filter((e) => !isTop(e.rank)).length }
      ]
    }
  }),
  legend: [
    { kind: 'gold', label: '冠軍' },
    { kind: 'top', label: '第 2、3 名' },
    { kind: 'rest', label: '其他名次' }
  ],
  caption: `${Math.min(...craftResults.map((y) => y.year))}～${Math.max(...craftResults.map((y) => y.year))} 學年度，長度是出賽人次`
}

// ---------- 臺灣國際科展 ----------
const scienceRows = scienceFairResults.map((r) => ({
  key: `sf-${r.year}`,
  lead: r.year,
  work: r.title,
  name: r.names || '資訊科同學',
  teacher: r.teacher,
  place: r.group,
  rank: r.rank,
  top: false
}))
const scienceWins = scienceFairResults.filter((r) => r.rank && r.rank !== '即將參展').length
// ---------- 全國技能競賽：職類篩選 ----------
const cat = computed(() => (SKILL_CATEGORIES.some((c) => c.id === route.query.cat) ? route.query.cat : 'all'))
function setCat(id) {
  router.replace({ query: { ...route.query, cat: id === 'all' ? undefined : id } })
}
// 全國技能競賽最上面的統計（以人次算，兩人一組算兩次）
const skillAll = skillResults.flatMap((r) => r.entries.map((e) => ({ ...e, stage: r.stage })))
const natTop = (e) => e.stage === 'national' && isTop(e.rank)
const regTop = (e) => e.stage !== 'national' && isTop(e.rank)
const skillStats = {
  numbers: [
    { label: '全國賽前三名', value: skillAll.filter(natTop).length, unit: '人次' },
    { label: '全國賽得獎', value: skillAll.filter((e) => e.stage === 'national').length, unit: '人次' },
    { label: '分區賽前三名', value: skillAll.filter(regTop).length, unit: '人次' }
  ],
  bars: SKILL_CATEGORIES.map((c) => {
    const rows = skillAll.filter((e) => e.category === c.id)
    return {
      label: c.name,
      segs: [
        { kind: 'top', n: rows.filter(natTop).length },
        { kind: 'soft', n: rows.filter((e) => e.stage === 'national' && !isTop(e.rank)).length },
        { kind: 'near', n: rows.filter(regTop).length },
        { kind: 'rest', n: rows.filter((e) => e.stage !== 'national' && !isTop(e.rank)).length }
      ]
    }
  }).filter((b) => b.segs.some((s) => s.n)),
  legend: [
    { kind: 'top', label: '全國賽前三名' },
    { kind: 'soft', label: '全國賽其他得獎' },
    { kind: 'near', label: '分區賽前三名' },
    { kind: 'rest', label: '分區賽其他得獎' }
  ],
  caption: '長度是得獎人次，兩人一組算兩次'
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
      // 兩人一組的職類：同一屆、同一賽別、同一個成績合成一列
      const teams = []
      for (const r of rows) {
        const same = TEAM_CATEGORIES.includes(c.id)
          ? teams.find((t) => t.edition === r.edition && t.stage === r.stage && t.rank === r.rank)
          : null
        if (same) {
          same.names.push(r.name)
          if (!same.teacher) same.teacher = r.teacher
        } else teams.push({ ...r, names: [r.name] })
      }
      const list = teams.map((r, i) => ({
        key: `${r.edition}-${r.stage}-${r.name}-${i}`,
        lead: r.year,
        year: r.year,
        name: r.names.join('、'),
        teacher: r.teacher,
        place: `第 ${r.edition} 屆・${r.stage === 'national' ? '全國賽' : '分區賽'}`,
        rank: r.rank,
        // 前三名：全國賽紫色、分區賽黑色
        top: isTop(r.rank) && r.stage === 'national',
        near: isTop(r.rank) && r.stage !== 'national'
      }))
      return { ...c, rows, list, national }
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
      <p class="hero-lead">資訊科選手在全國工科技藝競賽、全國技能競賽和臺灣國際科展的成績。</p>
    </PageHero>

    <div class="sheet">
    <!-- 最新 -->
    <section v-reveal class="section latest">
      <div class="section-head">
        <h2 class="section-title">{{ latest.year }} 學年度工科技藝競賽</h2>
        <span class="head-note">最新</span>
      </div>
      <AwardList :rows="latestRows" big />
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
        <AwardStats v-bind="craftStats" />
        <div class="split">
          <section v-for="c in craftByCat" :key="c.cat" class="section">
            <div class="section-head">
              <h2 class="section-title">{{ c.cat }}</h2>
              <span class="head-note num">冠軍 {{ c.firsts }} 次・前三名 {{ c.top3 }} 次</span>
            </div>
            <AwardList :rows="c.list" :fold-before="FOLD_BEFORE" />
          </section>
        </div>
        <p class="source">
          資料整理自
          <a :href="COMPETITION_SOURCES.craft" target="_blank" rel="noopener" data-cursor="開啟 ↗">資訊科官網・工科技藝競賽</a>
          ，有錯誤請告訴科學會。
        </p>
      </div>

      <!-- 臺灣國際科展 -->
      <div v-else-if="tab === 'science'" key="science" class="panel">
        <p class="panel-lead">
          國立臺灣科學教育館主辦，全國高中職的科展。<b>2026 年</b>資訊科第一次得獎，拿下工程 B 組<b>四等獎</b>；2027 年也即將參展。
        </p>
        <section class="section">
          <div class="section-head">
            <h2 class="section-title">臺灣國際科學展覽會</h2>
            <span class="head-note num">得獎 {{ scienceWins }} 次</span>
          </div>
          <AwardList :rows="scienceRows" />
        </section>
        <p class="source">
          資料整理自
          <a :href="COMPETITION_SOURCES.scienceFair" target="_blank" rel="noopener" data-cursor="開啟 ↗">臺中高工・榮譽紅榜</a>
          ，有錯誤或缺漏請告訴科學會。
        </p>
      </div>

      <!-- 全國技能競賽 -->
      <div v-else key="skills" class="panel">
        <p class="panel-lead">
          勞動部主辦。每年四月先比<b>分區賽</b>，各職類前五名晉級八月的<b>全國賽</b>，全國賽前三名可以參加國手選拔。
        </p>
        <AwardStats v-bind="skillStats" />
        <p class="rank-key">
          <span class="key key--top">紫色</span>全國賽前三名
          <span class="key key--near">黑色</span>分區賽前三名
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
          <AwardList :rows="c.list" :fold-before="FOLD_BEFORE" />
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
.aka {
  margin-left: 10px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-3);
}
.chips {
  margin-top: 20px;
}
.rank-key {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 6px;
  margin-top: 10px;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.key {
  font-weight: 800;
}
.key--near {
  margin-left: 12px;
}
.key--top {
  color: var(--brand);
}
.key--near {
  color: var(--ink);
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
