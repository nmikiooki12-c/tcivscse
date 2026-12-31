<script setup>
// 競賽成績 /awards：資訊科選手在全國工科技藝競賽、全國技能競賽（依職類整理）、臺灣國際科展的成績。
// 資料在後台「競賽成績」分頁改（content/awards）；沒改過就用 src/constants/competitions.js（整理自資訊科官網）。
import { computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import AwardList from '@/components/AwardList.vue'
import AwardStats from '@/components/AwardStats.vue'
import TrophyView from '@/trophies/TrophyView.vue'
import { trophiesOf } from '@/trophies/data'
import { useAwards } from '@/stores/content'
import { launch } from '@/eggs/portal'
import { combo } from '@/eggs/combo'
import { CRAFT_CATEGORIES, SKILL_CATEGORIES, TEAM_CATEGORIES, COMPETITION_SOURCES } from '@/constants/competitions'

const route = useRoute()
const router = useRouter()
const { craftResults, skillResults, scienceFairResults } = useAwards()

const tabs = [
  { key: 'craft', label: '工科技藝競賽' },
  { key: 'skills', label: '全國技能競賽' },
  { key: 'science', label: '臺灣國際科展' }
]
const tab = computed(() => (tabs.some((t) => t.key === route.query.tab) ? route.query.tab : 'craft'))
const rally = combo(6, 5000, () => launch('hockey', document.querySelector('.awards-tabs [aria-selected="true"]'), 'puck'))
async function setTab(key) {
  const moved = key !== tab.value
  await router.replace({ query: { ...route.query, tab: key === 'craft' ? undefined : key, cat: undefined } })
  if (!moved) return
  await nextTick() // 等選到的那格換好，彩蛋才是從它跳出來
  rally()
}

// 全國賽前三名的那幾列點進去是玻璃獎座（?trophy=）：從那一列展開，上一頁或關閉就縮回去
const trophies = computed(() => trophiesOf({ craftResults: craftResults.value, skillResults: skillResults.value }))
const trophyId = (year, cat, name) => trophies.value.find((t) => t.year === year && t.cat === cat && t.name === name)?.id
const trophy = computed(() => trophies.value.find((t) => t.id === route.query.trophy))
let row = null
let pushed = false
function openTrophy(id, el) {
  row = el
  pushed = true
  router.push({ query: { ...route.query, trophy: id } })
}
function closeTrophy() {
  if (pushed) return router.back()
  router.replace({ query: { ...route.query, trophy: undefined } })
}
function fromRow(el) {
  const r = row?.isConnected && row.getBoundingClientRect()
  const seen = r && r.width && r.bottom > 0 && r.top < innerHeight
  el.style.setProperty('--from', seen ? [r.top, innerWidth - r.right - 10, innerHeight - r.bottom, r.left - 10].map((v) => `${Math.max(0, v)}px`).join(' ') : '0 0 0 0')
}
function backToRow(el) {
  fromRow(el)
  pushed = false
  row?.querySelector('button')?.focus({ preventScroll: true })
}

const isTop = (r) => typeof r === 'number' && r <= 3
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const median = (list) => {
  const n = [...list].sort((a, b) => a - b)
  if (!n.length) return 0
  const m = Math.floor(n.length / 2)
  return n.length % 2 ? n[m] : Math.round((n[m - 1] + n[m]) / 2)
}

// ---------- 最新成績（最上面先講結論） ----------
const latest = computed(() => craftResults.value[0] ?? { year: '', entries: [] })
const latestRows = computed(() =>
  latest.value.entries.map((e) => ({
    key: e.name,
    lead: e.category, // 職類全名（電腦修護、電腦軟體設計），不要省略
    name: e.name,
    teacher: e.teacher,
    rank: e.rank,
    top: isTop(e.rank),
    trophy: trophyId(latest.value.year, e.category, e.name)
  }))
)
// 十年以前的成績收起來，點「更早的 N 筆」才展開
const FOLD_BEFORE = computed(
  () => Math.max(0, ...craftResults.value.map((y) => y.year), ...skillResults.value.map((r) => r.year)) - 10
)

// ---------- 工科技藝競賽：兩個職類各一欄 ----------
const craftAll = computed(() => craftResults.value.flatMap((y) => y.entries.map((e) => ({ ...e, year: y.year, venue: y.venue }))))
const craftByCat = computed(() =>
  CRAFT_CATEGORIES.map((cat) => {
    const rows = craftAll.value.filter((e) => e.category === cat)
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
      top: isTop(r.rank),
      trophy: trophyId(r.year, cat, r.name)
    }))
    return { cat, rows, list, firsts, top3 }
  })
)

// 一段名次裡有誰：「114 王小明」，新的在前
const seg = (kind, rows, test) => {
  const list = rows.filter(test)
  return { kind, n: list.length, who: list.map((r) => `${r.year} ${r.name}`) }
}

// 工科技藝競賽最上面的統計：前三名率、冠軍、名次中位數，下面是各職類的名次分布（百分比）
const craftStats = computed(() => {
  const all = craftAll.value
  const top3 = all.filter((e) => isTop(e.rank)).length
  const ranked = all.map((e) => e.rank).filter((r) => typeof r === 'number')
  const best = craftByCat.value.slice().sort((a, b) => b.firsts - a.firsts)[0]
  const years = all.map((e) => e.year)
  return {
    lead: [{ t: '出賽 ' }, { t: all.length, n: true }, { t: ' 人次，' }, { t: top3, n: true }, { t: ' 次進前三名，其中 ' }, { t: all.filter((e) => e.rank === 1).length, n: true }, { t: ' 次是冠軍' }],
    sub: `前三名率 ${pct(top3, all.length)}%，名次中位數是第 ${median(ranked)} 名。${best?.firsts ? `${best.cat}拿過最多冠軍（${best.firsts} 次）。` : ''}`,
    title: '各職類的名次分布',
    dist: craftByCat.value.map((c) => ({
      label: c.cat,
      total: c.rows.length,
      side: `前三名 ${pct(c.top3, c.rows.length)}%`,
      segs: [
        seg('first', c.rows, (r) => r.rank === 1),
        seg('top', c.rows, (r) => isTop(r.rank) && r.rank > 1),
        seg('mid', c.rows, (r) => typeof r.rank === 'number' && r.rank > 3 && r.rank <= 10),
        seg('low', c.rows, (r) => typeof r.rank === 'number' && r.rank > 10),
        seg('other', c.rows, (r) => typeof r.rank !== 'number')
      ]
    })),
    legend: [
      { kind: 'first', label: '冠軍' },
      { kind: 'top', label: '第 2、3 名' },
      { kind: 'mid', label: '第 4～10 名' },
      { kind: 'low', label: '第 11 名以後' },
      { kind: 'other', label: '優勝或沒寫名次' }
    ],
    caption: years.length ? `${Math.min(...years)}～${Math.max(...years)} 學年度，百分比是占該職類出賽人次的比例` : ''
  }
})

// ---------- 臺灣國際科展 ----------
const scienceRows = computed(() =>
  scienceFairResults.value.map((r) => ({
    key: `sf-${r.year}`,
    lead: r.year,
    work: r.title,
    name: r.names || '資訊科同學',
    teacher: r.teacher,
    place: r.group,
    rank: r.rank,
    top: false
  }))
)
const scienceWins = computed(() => scienceFairResults.value.filter((r) => r.rank && r.rank !== '即將參展').length)

// ---------- 全國技能競賽：職類篩選 ----------
const cat = computed(() => (SKILL_CATEGORIES.some((c) => c.id === route.query.cat) ? route.query.cat : 'all'))
function setCat(id) {
  router.replace({ query: { ...route.query, cat: id === 'all' ? undefined : id } })
}
// 賽別：全部／全國賽／分區賽（記在網址 ?stage=）
const STAGES = [
  { id: 'all', label: '全部' },
  { id: 'national', label: '全國賽' },
  { id: 'regional', label: '分區賽' }
]
const stage = computed(() => (STAGES.some((x) => x.id === route.query.stage) ? route.query.stage : 'all'))
function setStage(id) {
  router.replace({ query: { ...route.query, stage: id === 'all' ? undefined : id } })
}
const inStage = (e) => stage.value === 'all' || e.stage === stage.value
const skillAll = computed(() =>
  skillResults.value.flatMap((r) => r.entries.map((e) => ({ ...e, edition: r.edition, year: r.year, stage: r.stage })))
)
const editions = computed(() => [...new Set(skillAll.value.map((e) => e.edition))].sort((a, b) => a - b))
// 「第 46～52、56 屆」：連續的屆數合在一起
const editionText = computed(() => {
  const out = []
  for (const e of editions.value) {
    const last = out[out.length - 1]
    if (last && last[1] === e - 1) last[1] = e
    else out.push([e, e])
  }
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}～${b}`)).join('、')
})

// 全國技能競賽最上面的統計（以人次算，兩人一組算兩次）：全國賽前三名、分區賽前三名率、平均每屆得獎，下面是每屆的得獎人次
const skillStats = computed(() => {
  const all = skillAll.value
  const nat = all.filter((e) => e.stage === 'national')
  const reg = all.filter((e) => e.stage !== 'national')
  const regTop = reg.filter((e) => isTop(e.rank)).length
  const eds = editions.value
  const avg = eds.length ? Math.round((all.length / eds.length) * 10) / 10 : 0
  const missing = []
  for (let e = eds[0]; e < eds[eds.length - 1]; e++) if (!eds.includes(e)) missing.push(e)
  return {
    lead: [{ t: eds.length, n: true }, { t: ' 屆得獎 ' }, { t: all.length, n: true }, { t: ' 人次，全國賽前三名 ' }, { t: nat.filter((e) => isTop(e.rank)).length, n: true }, { t: ' 人次' }],
    sub: `分區賽得獎的有 ${pct(regTop, reg.length)}% 是前三名，平均每屆 ${avg} 人次得獎。`,
    title: '每一屆的得獎人次',
    columns: eds.map((ed) => {
      const rows = all.filter((e) => e.edition === ed)
      return {
        label: `${ed}`,
        sub: `${rows[0]?.year ?? ''}`,
        values: [rows.filter((e) => e.stage !== 'national').length, rows.filter((e) => e.stage === 'national').length],
        who: `前三名 ${rows.filter((e) => isTop(e.rank)).length} 人次`
      }
    }),
    legend: [
      { kind: 'regional', label: '分區賽得獎' },
      { kind: 'national', label: '全國賽得獎' }
    ],
    axis: '屆（下面是學年度）',
    caption: `以人次計算，兩人一組算兩次${missing.length ? `；第 ${missing.join('、')} 屆還沒有資料` : ''}`
  }
})

const skillByCat = computed(() =>
  SKILL_CATEGORIES.filter((c) => cat.value === 'all' || c.id === cat.value)
    .map((c) => {
      const rows = skillAll.value.filter((e) => e.category === c.id && inStage(e))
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
        near: isTop(r.rank) && r.stage !== 'national',
        trophy: r.stage === 'national' ? trophyId(r.year, c.name, r.names.join('、')) : undefined
      }))
      return { ...c, rows, list, national }
    })
    .filter((c) => c.rows.length)
)
const skillCounts = computed(() => {
  const m = {}
  for (const e of skillAll.value) if (inStage(e)) m[e.category] = (m[e.category] ?? 0) + 1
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
      <AwardList :rows="latestRows" big @trophy="openTrophy" />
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
          教育部主辦，每年一次，各校每個職類派一位選手。資訊科參加<b>電腦軟體設計</b>和<b>電腦修護</b>，也和其他科兩人一組參加<b>機器手臂技術</b>。
        </p>
        <AwardStats v-bind="craftStats" />
        <div class="split">
          <section v-for="c in craftByCat" :key="c.cat" class="section">
            <div class="section-head">
              <h2 class="section-title">{{ c.cat }}</h2>
              <span class="head-note num">冠軍 {{ c.firsts }} 次・前三名 {{ c.top3 }} 次</span>
            </div>
            <AwardList :rows="c.list" :fold-before="FOLD_BEFORE" @trophy="openTrophy" />
          </section>
        </div>
        <p class="source">
          資料整理自
          <a :href="COMPETITION_SOURCES.craft" target="_blank" rel="noopener">資訊科官網・工科技藝競賽</a>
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
          <a :href="COMPETITION_SOURCES.scienceFair" target="_blank" rel="noopener">臺中高工・榮譽紅榜</a>
          ，有錯誤或缺漏請告訴科學會。
        </p>
      </div>

      <!-- 全國技能競賽 -->
      <div v-else key="skills" class="panel">
        <p class="panel-lead">
          勞動部主辦。每年四月先比<b>分區賽</b>，各職類前五名晉級八月的<b>全國賽</b>，全國賽前三名可以參加國手選拔。
        </p>
        <AwardStats v-bind="skillStats" />
        <div class="filters">
        <div class="pill-seg" role="group" aria-label="賽別">
          <button v-for="x in STAGES" :key="x.id" type="button" :aria-pressed="stage === x.id" @click="setStage(x.id)">{{ x.label }}</button>
        </div>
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
        </div>
        <p v-if="!skillByCat.length" class="empty">這個職類沒有{{ stage === 'national' ? '全國賽' : '分區賽' }}的成績。</p>

        <section v-for="c in skillByCat" :key="c.id" class="section">
          <div class="section-head">
            <h2 class="section-title">{{ c.name }}<span v-if="c.aka" class="aka">舊稱{{ c.aka }}</span></h2>
            <span class="head-note num">{{ stage === 'regional' ? `分區賽得獎 ${c.rows.length} 人次` : `全國賽得獎 ${c.national} 人次` }}</span>
          </div>
          <AwardList :rows="c.list" :fold-before="FOLD_BEFORE" @trophy="openTrophy" />
        </section>
        <p class="source">
          資料整理自
          <a :href="COMPETITION_SOURCES.skills" target="_blank" rel="noopener">資訊科官網・全國技能競賽</a>
          （第 {{ editionText }} 屆），有錯誤或缺漏請告訴科學會。
        </p>
      </div>
    </Transition>
    </div>
    <Teleport to="body">
      <Transition name="trophy" @before-enter="fromRow" @before-leave="backToRow">
        <TrophyView v-if="trophy" :key="trophy.id" :item="trophy" @close="closeTrophy" />
      </Transition>
    </Teleport>
  </main>
</template>

<style scoped>
.head-note {
  font-variant-numeric: tabular-nums;
  font-size: 0.8125rem;
  color: var(--ink-3);
}
.latest {
  margin-top: 0;
  padding: 20px 24px;
  border-radius: 28px;
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow);
  backdrop-filter: blur(24px) saturate(1.6);
  -webkit-backdrop-filter: blur(24px) saturate(1.6);
}
.latest .section-head::before {
  display: none;
}
.latest :deep(.award-list),
.latest :deep(.ar-rows) {
  border-top: 0;
}
.latest .head-note {
  color: var(--brand);
  font-weight: 600;
}
@media (min-width: 900px) {
  :root:not(.m-app) .latest {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: 24px;
    align-items: center;
  }
  :root:not(.m-app) .latest .section-head {
    margin: 0;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  :root:not(.m-app) .latest :deep(.ar-rows) {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 clamp(32px, 5vw, 72px);
  }
  /* 每個職類一樣寬 */
  .panel .split {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  :root:not(.m-app) .latest :deep(.ar) {
    border-bottom: 0;
  }
}
.awards-tabs {
  position: sticky;
  top: var(--topnav-h);
  z-index: 5;
  margin: 32px 0 14px;
}
@media (max-width: 899.98px) and (hover: none) {
  .awards-tabs {
    top: 0;
  }
}
.panel {
  margin-top: 0;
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
.filters {
  display: grid;
  gap: 12px;
  margin-top: 20px;
}
.filters .pill-seg {
  justify-self: start;
}
.chip-n {
  font-variant-numeric: tabular-nums;
  font-size: 0.75rem;
  opacity: 0.85;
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
