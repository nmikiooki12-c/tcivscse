<script setup>
// 訂閱到手機行事曆：行事曆頁的按鈕＋面板。
// 檔案是建置時產生的 /calendar.ics（scripts/make-ics.mjs），手機訂閱後會自己定期回來抓，學校改了也會跟著變。
// 三種手機各一組步驟（打開時自動選你的手機），一個主要按鈕直接帶過去，最多三步。
import { computed, ref } from 'vue'
import AppSheet from '@/components/AppSheet.vue'
import AppIcon from '@/components/AppIcon.vue'

const open = ref(false)
const copied = ref(false)

const host = typeof location !== 'undefined' ? location.host : 'tcivs-cse.web.app'
const httpsUrl = `https://${host}/calendar.ics`
const webcalUrl = `webcal://${host}/calendar.ics`
const googleUrl = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const guess = /iPhone|iPad|Macintosh/.test(ua) ? 'apple' : /Android/.test(ua) ? 'google' : 'google'
const pick = ref(guess)

const PLATFORMS = [
  { key: 'apple', label: 'iPhone' },
  { key: 'google', label: 'Google 日曆' },
  { key: 'other', label: '其他' }
]

const guide = computed(() => {
  if (pick.value === 'apple')
    return {
      href: webcalUrl,
      button: '加到 iPhone 行事曆',
      steps: ['按下面的按鈕', '跳出「訂閱行事曆」，按「訂閱」', '按「加入」，完成']
    }
  if (pick.value === 'google')
    return {
      href: googleUrl,
      button: '加到 Google 日曆',
      external: true,
      steps: ['按下面的按鈕，會打開 Google 日曆', '確認是自己的帳號，按「新增」', '手機的 Google 日曆過幾分鐘就會出現']
    }
  return {
    copy: true,
    button: copied.value ? '已複製網址' : '複製網址',
    steps: ['按下面的按鈕複製網址', '在行事曆 app 找「新增行事曆」或「從網址訂閱」', '貼上網址，完成']
  }
})

async function copy() {
  try {
    await navigator.clipboard.writeText(httpsUrl)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    window.prompt('複製這個網址', httpsUrl)
  }
}
</script>

<template>
  <button type="button" class="sub-btn glass" @click="open = true">
    <AppIcon name="calendar" :size="16" />
    <span>訂閱到手機</span>
  </button>

  <AppSheet :open="open" kicker="行事曆" title="訂閱到手機行事曆" @close="open = false">
    <p class="sub-lead">考試、活動、放假會出現在手機的行事曆裡，學校改了也會自己更新。</p>

    <div class="pill-seg sub-seg" role="group" aria-label="你的手機">
      <button
        v-for="p in PLATFORMS"
        :key="p.key"
        type="button"
        :aria-pressed="pick === p.key"
        @click="pick = p.key"
      >
        {{ p.label }}
      </button>
    </div>

    <Transition name="sub-swap" mode="out-in">
      <ol :key="pick" class="sub-steps">
        <li v-for="(s, i) in guide.steps" :key="i">
          <span class="sub-n num">{{ i + 1 }}</span>
          <span>{{ s }}</span>
        </li>
      </ol>
    </Transition>

    <p v-if="guide.copy" class="sub-url num">{{ httpsUrl }}</p>
    <p class="sub-note">只會讀取，不會改到你手機裡的東西。不想要了，在行事曆 app 刪掉「台中高工行事曆」就好。</p>

    <template #actions>
      <button v-if="guide.copy" type="button" class="btn" @click="copy">{{ guide.button }}</button>
      <a
        v-else
        class="btn"
        :href="guide.href"
        :target="guide.external ? '_blank' : null"
        :rel="guide.external ? 'noopener' : null"
        >{{ guide.button }}</a
      >
    </template>
  </AppSheet>
</template>

<style scoped>
.sub-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 999px;
  color: var(--ink);
  font-size: 0.875rem;
  font-weight: 600;
  transition: transform var(--dur-1) var(--ease-out), background var(--dur-1);
}
.sub-btn:active {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  .sub-btn:hover {
    background: var(--brand-soft);
    color: var(--brand);
  }
}
.sub-lead {
  margin: 0 0 16px;
  color: var(--ink-2);
  line-height: 1.6;
}
.sub-seg {
  margin-bottom: 18px;
}
.sub-steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 14px;
}
.sub-steps li {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 600;
  line-height: 1.45;
}
.sub-n {
  flex: none;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--bg);
  font-size: 0.875rem;
  font-weight: 700;
}
.sub-steps li:first-child .sub-n {
  background: var(--brand);
  color: var(--on-brand);
}
.sub-url {
  margin: 16px 0 0;
  padding: 10px 14px;
  border-radius: 20px;
  background: var(--well);
  box-shadow: var(--well-edge);
  font-size: 0.8125rem;
  word-break: break-all;
}
.sub-note {
  margin: 18px 0 0;
  font-size: 0.8125rem;
  color: var(--ink-3);
  line-height: 1.6;
}
.sub-swap-enter-active,
.sub-swap-leave-active {
  transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out);
}
.sub-swap-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.sub-swap-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .sub-swap-enter-from {
    transform: none;
  }
}
</style>
