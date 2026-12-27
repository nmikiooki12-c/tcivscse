<script setup>
// 新手教學的示意圖：照網站實際版面畫成簡單圖形（淺灰圓角底、黑灰色塊、紫色是要看的地方），
// 每張都有一段循環的小動畫。「減少動畫」打開時（calm）停在看得懂的那一格。
// 顏色都用網站的變數，深色模式會跟著換。內容在 src/constants/tour.js。
import LogoMark from '@/components/LogoMark.vue'

defineProps({
  art: { type: String, required: true }, // home | nav | cal | top | me | more | install
  kind: { type: String, default: 'm' }, // m 手機版、d 電腦版
  calm: { type: Boolean, default: false }
})
</script>

<template>
  <div class="art" :class="[`art--${art}`, `is-${kind}`, { calm }]" aria-hidden="true">
    <!-- 電腦版（2026-12-18）：換頁、通知、頭像、其他頁面都在左邊的玻璃側欄，四張圖用同一條側欄，
         各自亮不同的地方：nav 鏡片往下滑、top 鈴鐺和旁邊的通知、me 頭像和旁邊的選單、more 分隔線下面那幾格 -->
    <div v-if="kind === 'd' && ['nav', 'top', 'me', 'more'].includes(art)" class="drail" :class="`drail--${art}`">
      <div class="r-col">
        <span class="r-logo"><LogoMark :size="13" /></span>
        <span class="r-search w"><i class="r-ico l"></i></span>
        <div class="r-card w">
          <span class="r-lens"></span>
          <span v-for="i in 5" :key="'m' + i" class="r-row"><i class="r-ico g"></i></span>
          <span class="r-sep"></span>
          <span v-for="i in 4" :key="'d' + i" class="r-row low" :style="{ '--i': i - 1 }"><i class="r-ico g"></i></span>
        </div>
        <span class="r-grow"></span>
        <div class="r-card w">
          <span class="r-row"><i class="r-ico g"></i></span>
          <span class="r-row bell"><i class="r-ico g"></i><i class="r-badge a"></i></span>
          <span class="r-row av"><i class="r-avatar l"></i></span>
        </div>
      </div>
      <div class="r-page">
        <span class="bar k big"></span>
        <span class="bar l long"></span>
        <span class="bar l mid"></span>
        <div v-if="art === 'top' || art === 'me'" class="r-pop w">
          <div class="row"><span class="dot a"></span><span class="bar k mid"></span></div>
          <div class="row"><span class="dot l"></span><span class="bar g long"></span></div>
          <div class="row"><span class="dot l"></span><span class="bar g mid"></span></div>
        </div>
      </div>
    </div>

    <!-- 首頁：倒數卡（大數字＋這學期進度條）、今天卡、這週 -->
    <div v-else-if="art === 'home'" class="home">
      <div class="card w">
        <span class="bar k big"></span>
        <span class="bar l short"></span>
        <span class="track"><span class="fill a"></span></span>
      </div>
      <div class="card k today">
        <span class="bar w mid"></span>
        <span class="bar g short"></span>
      </div>
      <div class="week">
        <span v-for="i in 7" :key="i" class="day" :class="i === 3 ? 'a' : 'l'"></span>
      </div>
    </div>

    <!-- 換頁：手機是下面的黑色列（中間標誌＝首頁），電腦是上面的選單 -->
    <div v-else-if="art === 'nav'" class="nav">
      <div v-if="kind === 'm'" class="tabbar k">
        <span class="tab" style="--i: 0"><span class="ico g"></span></span>
        <span class="tab" style="--i: 1"><span class="ico g"></span></span>
        <span class="tab" style="--i: 2"><span class="home-btn w"><LogoMark :size="18" /></span></span>
        <span class="tab" style="--i: 3"><span class="ico g"></span></span>
        <span class="tab" style="--i: 4"><span class="ico g"></span></span>
      </div>
      <div v-else class="topbar w">
        <span class="logo k"><LogoMark :size="14" /></span>
        <span class="pill" style="--i: 0"><span class="l"></span></span>
        <span class="pill" style="--i: 1"><span class="l"></span></span>
        <span class="pill" style="--i: 2"><span class="l"></span></span>
        <span class="pill" style="--i: 3"><span class="l"></span></span>
      </div>
    </div>

    <!-- 通知和解題系統：右上的 OJ 和鈴鐺，點鈴鐺掉下通知清單 -->
    <div v-else-if="art === 'top'" class="top">
      <div class="head">
        <span v-if="kind === 'm'" class="avatar l"></span>
        <span v-else class="logo k"><LogoMark :size="14" /></span>
        <span class="spacer"></span>
        <span class="oj w">OJ ↗</span>
        <span class="bell w">
          <svg width="18" height="18" viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></svg>
          <span class="badge a"></span>
        </span>
        <span v-if="kind === 'd'" class="avatar l"></span>
      </div>
      <div class="drop w">
        <div class="row"><span class="dot a"></span><span class="bar k mid"></span></div>
        <div class="row"><span class="dot l"></span><span class="bar g long"></span></div>
        <div class="row"><span class="dot l"></span><span class="bar g mid"></span></div>
      </div>
    </div>

    <!-- 頭像：點了滑出選單，第一行是我的帳號 -->
    <div v-else-if="art === 'me'" class="me">
      <span class="avatar l"><span class="ring"></span></span>
      <div class="menu w">
        <div class="row hi"><span class="sq a"></span><span class="bar k mid"></span></div>
        <div class="row"><span class="sq l"></span><span class="bar g short"></span></div>
        <div class="row"><span class="sq l"></span><span class="bar g mid"></span></div>
        <div class="row"><span class="sq l"></span><span class="bar g short"></span></div>
      </div>
    </div>

    <!-- 行事曆：月曆上有紅綠橘小點，點一天（紫框）下面出現那天的事 -->
    <div v-else-if="art === 'cal'" class="cal">
      <div class="month w">
        <span v-for="i in 21" :key="i" class="cell" :class="{ pick: i === 10 }">
          <i v-if="i === 4" class="dot ex"></i>
          <i v-if="i === 10" class="dot ac"></i>
          <i v-if="i === 17" class="dot ho"></i>
        </span>
      </div>
      <div class="day w"><i class="dot ac"></i><span class="bar k mid"></span><span class="bar g short"></span></div>
    </div>

    <!-- 其他頁面：頭像選單下面「資訊科」那幾行，一行一行亮 -->
    <div v-else-if="art === 'more'" class="more">
      <div class="menu w">
        <div class="row"><span class="bar g mid"></span></div>
        <div class="row"><span class="bar g short"></span></div>
        <div class="sep"></div>
        <span class="bar a tiny"></span>
        <div v-for="i in 5" :key="i" class="row it" :style="{ '--i': i - 1 }"><span class="bar k" :class="i % 2 ? 'mid' : 'short'"></span></div>
      </div>
    </div>

    <!-- 加到主畫面（iPhone Safari）：分享 → 加入主畫面 → 加入 -->
    <div v-else-if="art === 'install'" class="install">
      <div class="step s1">
        <div class="toolbar k">
          <span class="chev"></span>
          <svg class="share" width="20" height="20" viewBox="0 0 24 24"><path d="M12 3v11M8 7l4-4 4 4M7 11H5.5v9.5h13V11H17" /></svg>
          <span class="chev dim"></span>
        </div>
        <p class="cap">分享</p>
      </div>
      <span class="arrow">→</span>
      <div class="step s2">
        <div class="sheet w">
          <span class="bar l long"></span>
          <span class="bar l mid"></span>
          <span class="add"><b>＋</b>加入主畫面</span>
        </div>
        <p class="cap">加入主畫面</p>
      </div>
      <span class="arrow">→</span>
      <div class="step s3">
        <div class="app">
          <span class="icon"><LogoMark :size="26" /></span>
          <span class="name">中工資訊</span>
        </div>
        <p class="cap">加入</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.art {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 16 / 10;
  border-radius: 20px;
  background: var(--surface-2);
  overflow: hidden;
}
/* 色塊 */
.k {
  background: var(--ink);
  color: var(--bg);
}
.g {
  background: var(--ink-3);
}
.l {
  background: var(--line-strong);
}
.w {
  background: var(--surface);
  color: var(--ink);
}
.a {
  background: var(--brand);
}
.bar {
  display: block;
  height: 8px;
  border-radius: 99px;
}
.bar.big {
  width: 46%;
  height: 18px;
  border-radius: 6px;
}
.bar.short {
  width: 30%;
}
.bar.mid {
  width: 52%;
}
.bar.long {
  width: 78%;
}
.spacer {
  flex: 1;
}

/* ---------- 首頁 ---------- */
.home {
  display: grid;
  gap: 8px;
  width: 52%;
}
.card {
  display: grid;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
}
.track {
  height: 6px;
  border-radius: 99px;
  background: var(--line);
  overflow: hidden;
}
.fill {
  display: block;
  height: 100%;
  width: 75%;
  border-radius: inherit;
  animation: fill 3.2s cubic-bezier(0.3, 0.7, 0.3, 1) infinite;
}
@keyframes fill {
  0% {
    width: 8%;
  }
  55%,
  100% {
    width: 75%;
  }
}
.week {
  display: flex;
  justify-content: space-between;
  padding: 0 6px;
}
.day {
  width: 10px;
  height: 10px;
  border-radius: 99px;
}
.day.a {
  animation: beat 1.6s ease-in-out infinite;
}
@keyframes beat {
  50% {
    transform: scale(1.5);
  }
}

/* ---------- 換頁 ---------- */
.nav {
  width: 78%;
}
.tabbar {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  align-items: center;
  justify-items: center;
  height: 56px;
  border-radius: 22px;
}
.tab {
  position: relative;
  display: grid;
  place-items: center;
  height: 100%;
}
.ico {
  width: 16px;
  height: 16px;
  border-radius: 5px;
}
.home-btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
}
/* 紫色小點輪流停在每個分頁下面（每格 1.4 秒） */
.tab::after {
  content: '';
  position: absolute;
  bottom: 5px;
  left: 50%;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  border-radius: 99px;
  background: var(--brand);
  opacity: 0;
  animation: turn 7s infinite;
  animation-delay: calc(var(--i) * 1.4s);
}
.tab:nth-child(3)::after {
  bottom: 1px;
}
@keyframes turn {
  0% { opacity: 0; transform: scale(0.4); }
  3%, 17% { opacity: 1; transform: none; }
  20%, 100% { opacity: 0; transform: none; }
}
.topbar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 46px;
  padding: 0 14px;
  border-radius: 14px;
}
.logo {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  margin-right: 6px;
}
.pill {
  position: relative;
  flex: 1;
  max-width: 18%;
}
.pill > span {
  display: block;
  height: 8px;
  border-radius: 99px;
}
/* 紫色底線輪流在每個選單項目下面 */
.pill::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -9px;
  height: 3px;
  border-radius: 99px;
  background: var(--brand);
  opacity: 0;
  transform-origin: left;
  animation: under 6s infinite;
  animation-delay: calc(var(--i) * 1.5s);
}
@keyframes under {
  0% { opacity: 1; transform: scaleX(0); }
  5%, 22% { opacity: 1; transform: none; }
  25%, 100% { opacity: 0; transform: none; }
}

/* ---------- 通知和解題系統 ---------- */
.top {
  display: grid;
  gap: 10px;
  width: 80%;
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.avatar {
  position: relative;
  display: block;
  width: 34px;
  height: 34px;
  border-radius: 99px;
}
.oj {
  padding: 7px 12px;
  border-radius: 99px;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
}
.bell {
  position: relative;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 99px;
}
.bell svg {
  fill: none;
  stroke: var(--ink);
  stroke-width: 2;
  stroke-linejoin: round;
  transform-origin: 50% 20%;
  animation: ring 3.6s ease-in-out infinite;
}
@keyframes ring {
  0%, 8%, 30%, 100% { transform: rotate(0); }
  12% { transform: rotate(14deg); }
  18% { transform: rotate(-12deg); }
  24% { transform: rotate(6deg); }
}
.badge {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 9px;
  height: 9px;
  border-radius: 99px;
  box-shadow: 0 0 0 2px var(--surface);
}
.drop {
  display: grid;
  gap: 10px;
  width: 64%;
  margin-left: auto;
  padding: 12px;
  border-radius: 14px;
  transform-origin: 85% 0;
  animation: drop 3.6s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
}
.is-d .drop {
  margin-right: 42px;
}
@keyframes drop {
  0%, 28% { opacity: 0; transform: translateY(-8px) scale(0.96); }
  40%, 88% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: none; }
}
.row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 99px;
}

/* ---------- 頭像 ---------- */
.me {
  position: relative;
  width: 80%;
  height: 78%;
}
.me .avatar {
  position: absolute;
  top: 0;
  left: 0;
}
.is-d .me .avatar {
  left: auto;
  right: 0;
}
.ring {
  position: absolute;
  inset: -4px;
  border: 2.5px solid var(--brand);
  border-radius: 99px;
  animation: tap 4s ease-out infinite;
}
@keyframes tap {
  0% { opacity: 0; transform: scale(1.3); }
  8% { opacity: 1; transform: scale(1); }
  25%, 100% { opacity: 0; transform: scale(1); }
}
.menu {
  position: absolute;
  top: 44px;
  left: 0;
  display: grid;
  gap: 12px;
  width: 66%;
  padding: 14px;
  border-radius: 14px;
  animation: menu-m 4s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
}
.is-d .menu {
  left: auto;
  right: 0;
  animation-name: menu-d;
}
@keyframes menu-m {
  0%, 12% { opacity: 0; transform: translateX(-16px); }
  24%, 86% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: none; }
}
@keyframes menu-d {
  0%, 12% { opacity: 0; transform: translateX(16px); }
  24%, 86% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: none; }
}
.sq {
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 6px;
}

/* ---------- 加到主畫面 ---------- */
.install {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: 6px;
  width: 94%;
}
.step {
  display: grid;
  justify-items: center;
  gap: 8px;
  width: 30%;
  opacity: 0.35;
  animation: step 7.5s infinite;
}
.s2 {
  animation-delay: 2.5s;
}
.s3 {
  animation-delay: 5s;
}
@keyframes step {
  0% { opacity: 0.35; transform: none; }
  6%, 30% { opacity: 1; transform: translateY(-3px); }
  36%, 100% { opacity: 0.35; transform: none; }
}
.cap {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}
.arrow {
  padding-top: 26px;
  font-size: 0.875rem;
  color: var(--ink-3);
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-around;
  width: 100%;
  height: 40px;
  margin-top: 16px;
  border-radius: 99px;
}
.chev {
  width: 7px;
  height: 7px;
  border-left: 2px solid var(--ink-3);
  border-bottom: 2px solid var(--ink-3);
  transform: rotate(45deg);
}
.chev.dim {
  opacity: 0.5;
  transform: rotate(-135deg);
}
.share {
  fill: none;
  stroke: var(--brand-light);
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.sheet {
  display: grid;
  gap: 7px;
  width: 100%;
  padding: 10px 8px;
  border-radius: 12px;
}
.sheet .bar {
  height: 6px;
}
.add {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px 5px;
  border-radius: 7px;
  background: var(--brand-fill);
  color: var(--on-brand);
  font-size: 0.625rem;
  font-weight: 700;
  white-space: nowrap;
}
.add b {
  font-size: 0.75rem;
}
.app {
  display: grid;
  justify-items: center;
  gap: 4px;
}
.icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 13px;
  background: #0a0a0a;
  color: #fff;
  box-shadow: 0 0 0 2.5px var(--brand);
}
.name {
  font-size: 0.6875rem;
  color: var(--ink-2);
}

/* 減少動畫：停在看得懂的那一格 */
.calm *,
.calm *::before,
.calm *::after {
  animation: none !important;
}
.calm .tab:nth-child(3)::after,
.calm .topbar .pill:nth-child(2)::after {
  opacity: 1;
}
.calm .step {
  opacity: 1;
}
.calm .ring {
  opacity: 1;
}

/* 行事曆 */
.cal {
  display: grid;
  gap: 8px;
  width: 72%;
}
.month {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  padding: 10px;
  border-radius: 14px;
}
.cell {
  position: relative;
  display: grid;
  place-items: end center;
  aspect-ratio: 1;
  padding-bottom: 3px;
  border-radius: 7px;
  background: var(--surface-2);
}
.cell.pick {
  animation: cal-pick 5s var(--ease-out) infinite;
}
.dot {
  width: 5px;
  height: 5px;
  border-radius: 99px;
}
.dot.ex {
  background: var(--exam);
}
.dot.ac {
  background: var(--activity);
}
.dot.ho {
  background: var(--holiday);
}
.day {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  animation: cal-day 5s var(--ease-out) infinite;
}
.day .bar.short {
  margin-left: auto;
}
@keyframes cal-pick {
  0%, 18% { box-shadow: 0 0 0 0 transparent; }
  26%, 90% { box-shadow: 0 0 0 2px var(--brand); }
  100% { box-shadow: 0 0 0 0 transparent; }
}
@keyframes cal-day {
  0%, 26% { opacity: 0; transform: translateY(6px); }
  34%, 90% { opacity: 1; transform: none; }
  100% { opacity: 0; }
}

/* 其他頁面 */
.more {
  display: grid;
  place-items: center;
  width: 100%;
}
.more .menu {
  position: static;
  animation: none;
  display: grid;
  gap: 2px;
  width: 58%;
  padding: 10px 12px;
  border-radius: 14px;
}
.more .row {
  display: flex;
  align-items: center;
  height: 22px;
  padding: 0 6px;
  border-radius: 6px;
}
.more .sep {
  height: 1px;
  margin: 4px 0;
  background: var(--line);
}
.more .bar.tiny {
  width: 22%;
  height: 5px;
  margin: 4px 6px 2px;
}
.more .it {
  animation: more-row 6s var(--ease-out) infinite;
  animation-delay: calc(var(--i) * 1.1s);
}
@keyframes more-row {
  0%, 14%, 100% { background: transparent; }
  3%, 11% { background: var(--brand-soft, color-mix(in srgb, var(--brand) 14%, transparent)); }
}
.calm .cell.pick {
  box-shadow: 0 0 0 2px var(--brand);
}
.calm .day {
  opacity: 1;
  transform: none;
}

/* ---------- 2026-12 新版玻璃：示意圖跟著網站換成玻璃卡片、膠囊和圓形按鈕 ---------- */
.art {
  background:
    radial-gradient(60% 70% at 18% 20%, color-mix(in srgb, var(--brand) 18%, transparent), transparent 70%),
    radial-gradient(50% 60% at 85% 90%, color-mix(in srgb, var(--brand) 12%, transparent), transparent 70%),
    var(--surface-2);
  border-radius: 24px;
}
.w {
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-border);
  box-shadow: var(--glass-shadow);
  -webkit-backdrop-filter: blur(12px) saturate(170%);
  backdrop-filter: blur(12px) saturate(170%);
}
.card {
  border-radius: 20px;
}
.tabbar {
  border-radius: 999px;
}
.home-btn {
  border-radius: 50%;
}
.menu {
  border-radius: 22px;
}
/* ---------- 電腦版側欄（2026-12-18） ---------- */
.drail {
  display: flex;
  gap: 14px;
  width: 100%;
  height: 100%;
  padding: 12px 14px;
}
.r-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 34px;
}
.r-logo {
  display: grid;
  place-items: center;
  height: 18px;
  color: var(--ink);
}
.r-search,
.r-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 34px;
  border-radius: 17px;
}
.r-search {
  height: 22px;
  justify-content: center;
}
.r-card {
  position: relative;
  padding: 3px 0;
}
.r-row {
  position: relative;
  display: grid;
  place-items: center;
  width: 28px;
  height: 15px;
  border-radius: 8px;
}
.r-ico {
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 3px;
}
.r-sep {
  width: 18px;
  height: 1px;
  margin: 3px 0;
  background: var(--line-strong);
}
.r-grow {
  flex: 1;
}
.r-lens {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 28px;
  height: 15px;
  border-radius: 8px;
  background: var(--brand-soft, color-mix(in srgb, var(--brand) 16%, transparent));
  box-shadow: 0 3px 8px -4px color-mix(in srgb, var(--brand) 60%, transparent);
  opacity: 0;
}
.r-badge {
  position: absolute;
  top: 1px;
  right: 6px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.r-avatar {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}
.r-page {
  position: relative;
  flex: 1;
  display: grid;
  align-content: start;
  gap: 8px;
  padding-top: 18px;
  opacity: 0.55;
}
.r-pop {
  position: absolute;
  left: 0;
  bottom: 0;
  display: grid;
  gap: 8px;
  width: 62%;
  padding: 12px;
  border-radius: 16px;
  opacity: 1;
}
.drail--top .r-page,
.drail--me .r-page {
  opacity: 1;
}
.drail--top .r-page > .bar,
.drail--me .r-page > .bar {
  opacity: 0.55;
}
.r-pop .row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.r-pop .dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
/* 換頁：鏡片從第一格一格一格滑下去 */
.drail--nav .r-lens {
  opacity: 1;
  animation: r-lens 5s cubic-bezier(0.34, 1.4, 0.64, 1) infinite;
}
@keyframes r-lens {
  0%, 16% { transform: translateY(0); }
  22%, 38% { transform: translateY(15px); }
  44%, 60% { transform: translateY(30px); }
  66%, 82% { transform: translateY(45px); }
  88%, 100% { transform: translateY(0); }
}
/* 通知：鈴鐺那格亮、旁邊長出通知 */
.drail--top .bell,
.drail--me .av {
  background: var(--brand-soft, color-mix(in srgb, var(--brand) 16%, transparent));
  box-shadow: 0 3px 8px -4px color-mix(in srgb, var(--brand) 60%, transparent);
}
.drail--top .r-pop,
.drail--me .r-pop {
  transform-origin: left bottom;
  animation: r-pop 3.6s var(--ease-out) infinite;
}
@keyframes r-pop {
  0%, 12% { opacity: 0; transform: translateX(-8px) scale(0.96); }
  24%, 86% { opacity: 1; transform: none; }
  100% { opacity: 0; transform: translateX(-8px) scale(0.96); }
}
/* 其他頁面：分隔線下面那四格一格一格亮 */
.drail--more .low {
  animation: more-row 6s var(--ease-out) infinite;
  animation-delay: calc(var(--i) * 1.1s);
}
.calm .drail--nav .r-lens {
  transform: translateY(15px);
}
.calm .drail--more .low:first-of-type {
  background: var(--brand-soft, color-mix(in srgb, var(--brand) 16%, transparent));
}
</style>
