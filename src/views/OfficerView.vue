<script setup>
// 科幹個人頁（/council/:id）：照片、職位、負責的事、幹介貼文連結，下面是同一屆的其他人
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/PageHero.vue'
import AppIcon from '@/components/AppIcon.vue'
import { useOfficers } from '@/stores/content'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const { all, status } = useOfficers()

const officer = computed(() => all.value.find((o) => o.id === props.id) ?? null)
const sameTerm = computed(() =>
  officer.value ? all.value.filter((o) => o.term === officer.value.term).sort((a, b) => a.order - b.order) : []
)
const index = computed(() => sameTerm.value.findIndex((o) => o.id === props.id))
const prev = computed(() => sameTerm.value[index.value - 1] ?? null)
const next = computed(() => sameTerm.value[index.value + 1] ?? null)
const others = computed(() => sameTerm.value.filter((o) => o.id !== props.id))

function back() {
  if (window.history.state?.back) router.back()
  else router.push('/council')
}
</script>

<template>
  <main class="page">
    <PageHero :title="officer ? officer.name : status === 'loading' ? '科學會' : '找不到這位科幹'">
      <template #top>
        <button class="hero-btn" data-cursor="返回" @click="back"><AppIcon name="chevron-left" :size="18" />科學會</button>
        <span v-if="sameTerm.length > 1" class="hero-eyebrow num">{{ index + 1 }} / {{ sameTerm.length }}</span>
      </template>
      <p v-if="officer" class="hero-lead">
        第 <strong class="num">{{ officer.term }}</strong> 屆・<strong>{{ officer.position }}</strong>
      </p>
      <p v-else-if="status !== 'loading'" class="hero-lead">網址可能打錯了，或資料已經刪除。</p>
    </PageHero>

    <div v-if="officer" class="sheet">
      <div class="profile">
        <figure v-reveal class="portrait" :class="{ 'portrait--cut': officer.portrait }">
          <template v-if="officer.portrait">
            <!-- 去背照站在淺灰底上，後面壓一個很大的職位字 -->
            <span class="portrait-word" aria-hidden="true">{{ officer.position }}</span>
            <img :key="officer.portrait" :src="officer.portrait" :alt="officer.name" class="portrait-cut" />
          </template>
          <img v-else-if="officer.photo" :src="officer.photo" :alt="officer.name" />
          <span v-else class="portrait-initial" aria-hidden="true">{{ officer.name.slice(-2) }}</span>
          <figcaption class="num">{{ officer.position }}・第 {{ officer.term }} 屆</figcaption>
        </figure>

        <div class="about">
          <section v-reveal="80" class="section">
            <div class="section-head"><h2 class="section-title">負責的事</h2></div>
            <p class="duty">{{ officer.duty || '還沒有填寫' }}</p>
          </section>

          <section v-reveal="160" class="section">
            <div class="section-head"><h2 class="section-title">幹介貼文</h2></div>
            <a
              v-if="officer.postUrl"
              v-magnetic
              :href="officer.postUrl"
              target="_blank"
              rel="noopener"
              class="btn post-btn"
              data-cursor="開啟 ↗"
            >
              <span class="roll"><span>看 {{ officer.name }} 的幹介</span></span>
              <AppIcon name="external" :size="16" />
            </a>
            <p v-else class="empty">幹介貼文還沒發，之後會放在這裡</p>
          </section>

          <nav v-if="prev || next" class="pager" aria-label="同屆的上一位、下一位">
            <RouterLink v-if="prev" :to="`/council/${prev.id}`" class="pager-link" data-cursor="上一位">
              <span class="pager-dir">← 上一位</span>
              <span class="pager-name">{{ prev.position }} {{ prev.name }}</span>
            </RouterLink>
            <span v-else></span>
            <RouterLink v-if="next" :to="`/council/${next.id}`" class="pager-link pager-link--next" data-cursor="下一位">
              <span class="pager-dir">下一位 →</span>
              <span class="pager-name">{{ next.position }} {{ next.name }}</span>
            </RouterLink>
          </nav>
        </div>
      </div>

      <section v-if="others.length" v-reveal class="section">
        <div class="section-head"><h2 class="section-title">同屆的其他科幹</h2></div>
        <ul class="link-list link-list--2">
          <li v-for="o in others" :key="o.id">
            <RouterLink :to="`/council/${o.id}`" class="link-row" data-cursor="認識">
              <span><span class="other-pos">{{ o.position }}</span>{{ o.name }}</span>
              <AppIcon name="chevron-right" :size="18" class="link-go" />
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>
  </main>
</template>

<style scoped>
.profile {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 32px;
}
@media (min-width: 900px) {
  .profile {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 72px;
    align-items: start;
  }
  .portrait {
    position: sticky;
    top: calc(var(--topnav-h) + 32px);
  }
}
.about > .section:first-child {
  margin-top: 0;
}

/* 照片：直接放，不加框；沒有照片就用名字後兩個字排成大字 */
.portrait {
  margin: 0;
}
.portrait img,
.portrait-initial {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
}
.portrait-initial {
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--bg);
  font-size: clamp(4rem, 12vw, 8rem);
  font-weight: 800;
  letter-spacing: -0.04em;
}
.portrait--cut {
  position: relative;
  overflow: hidden;
  aspect-ratio: 1 / 1;
  background: var(--surface-2);
}
.portrait-word {
  position: absolute;
  top: 4%;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: clamp(6rem, 16vw, 11rem);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.04em;
  color: var(--bg);
  user-select: none;
}
.portrait .portrait-cut {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 94%;
  aspect-ratio: auto;
  object-fit: contain;
  object-position: 50% 100%;
  /* 去背照兩側、底部淡出，裁切的邊才不會硬生生切掉 */
  -webkit-mask-image: linear-gradient(to right, transparent, var(--night) 9%, var(--night) 91%, transparent), linear-gradient(to top, transparent, var(--night) 14%);
  -webkit-mask-composite: source-in;
  mask-image: linear-gradient(to right, transparent, var(--night) 9%, var(--night) 91%, transparent), linear-gradient(to top, transparent, var(--night) 14%);
  mask-composite: intersect;
  animation: cut-in var(--dur-3) var(--ease-out) both;
}
.portrait--cut figcaption {
  position: absolute;
  left: 14px;
  bottom: 12px;
  margin: 0;
}
@keyframes cut-in {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .portrait .portrait-cut {
    animation: none;
  }
}
.portrait figcaption {
  margin-top: 10px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
}

.duty {
  margin-top: 14px;
  font-size: clamp(1.25rem, 2.2vw, 1.75rem);
  font-weight: 700;
  line-height: 1.5;
}
.post-btn {
  margin-top: 16px;
}

.pager {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 48px;
  border-top: 1px solid var(--line-strong);
}
.pager-link {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 16px 0;
}
.pager-link--next {
  text-align: right;
}
.pager-dir {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-3);
  transition: transform var(--dur-2) var(--ease-out), color var(--dur-1);
}
.pager-name {
  font-weight: 700;
}
@media (hover: hover) {
  .pager-link:hover .pager-dir {
    color: var(--ink);
    transform: translateX(-6px);
  }
  .pager-link--next:hover .pager-dir {
    transform: translateX(6px);
  }
}
.other-pos {
  margin-right: 12px;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--ink-3);
}
</style>
