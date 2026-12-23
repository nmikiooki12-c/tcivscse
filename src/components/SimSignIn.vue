<script setup>
// 上線完整模擬（預覽站 ?launch）按「用學校帳號登入」時打開：假的「選擇帳號」。
// 預覽站不能用 Google 登入，也不能動到正式資料，所以用一個假的新帳號走完第一次登入。正式站沒有這個畫面。
import AppSheet from '@/components/AppSheet.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import { useAuth, simSignIn, SIM_USER } from '@/stores/auth'

const { state } = useAuth()
</script>

<template>
  <AppSheet :open="state.simPick" kicker="上線模擬" title="選擇學校帳號" @close="state.simPick = false" @submit="simSignIn">
    <p class="sheet-hint">這是模擬：用假的新帳號走一次第一次登入，不會連到 Google，也不會建立真的帳號。</p>
    <button type="button" class="acct" @click="simSignIn">
      <UserAvatar :size="48" />
      <span class="acct-text">
        <span class="acct-name">{{ SIM_USER.displayName }}</span>
        <span class="acct-mail">{{ SIM_USER.email }}</span>
      </span>
      <span class="acct-go" aria-hidden="true">→</span>
    </button>
  </AppSheet>
</template>

<style scoped>
.acct {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  margin-top: 16px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  text-align: left;
}
.acct-text {
  display: grid;
  flex: 1;
  min-width: 0;
}
.acct-name {
  font-size: 1.0625rem;
  font-weight: 800;
}
.acct-mail {
  font-variant-numeric: tabular-nums;
  font-size: 0.8125rem;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}
.acct-go {
  font-size: 1.25rem;
  color: var(--brand);
}
</style>
