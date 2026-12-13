<script setup>
// 活動紀錄的封面＋影片。平常只顯示封面（沒有封面就是一塊深色底）和播放鈕，
// 按了才開始下載影片：後台上傳的影片從 Firestore 一段一段讀回來（src/utils/videoChunks.js），
// YouTube 網址換成嵌入播放器，其他網址就開新分頁。
import { computed, ref } from 'vue'
import { loadVideo, formatBytes } from '@/utils/videoChunks'
import { safeUrl } from '@/utils/safeUrl'

const props = defineProps({
  activityId: { type: String, required: true },
  title: { type: String, default: '' },
  photo: { type: String, default: '' },
  video: { type: Object, default: null },
  videoUrl: { type: String, default: '' }
})

const state = ref('idle') // idle | loading | ready | embed | error
const progress = ref(0)
const src = ref('')

const youtubeId = computed(() => {
  const m = props.videoUrl.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)
  return m ? m[1] : ''
})
const hasVideo = computed(() => !!props.video || !!props.videoUrl)
const external = computed(() => !props.video && props.videoUrl && !youtubeId.value)
const label = computed(() => {
  if (props.video) return `播放影片・${formatBytes(props.video.size)}`
  if (youtubeId.value) return '播放影片・YouTube'
  return '看影片 ↗'
})

async function play() {
  if (props.video) {
    state.value = 'loading'
    progress.value = 0
    try {
      src.value = await loadVideo(props.activityId, props.video, (p) => (progress.value = p))
      state.value = 'ready'
    } catch (e) {
      console.error(e)
      state.value = 'error'
    }
  } else if (youtubeId.value) {
    state.value = 'embed'
  }
}
</script>

<template>
  <div class="media" :class="{ 'media--photo': photo, 'media--video': hasVideo }">
    <video v-if="state === 'ready'" :src="src" class="media-fill" controls autoplay playsinline :aria-label="`${title}的影片`"></video>
    <iframe
      v-else-if="state === 'embed'"
      class="media-fill"
      :src="`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`"
      :title="`${title}的影片`"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen
    ></iframe>
    <template v-else>
      <img v-if="photo" :src="photo" :alt="`${title}的照片`" class="media-fill media-img" loading="lazy" />
      <a
        v-if="hasVideo && external"
        :href="safeUrl(videoUrl)"
        target="_blank"
        rel="noopener"
        class="media-play"
        data-cursor="看影片 ↗"
      >
        <span class="play-icon" aria-hidden="true">▶</span><span class="play-label">{{ label }}</span>
      </a>
      <button
        v-else-if="hasVideo"
        type="button"
        class="media-play"
        :disabled="state === 'loading'"
        data-cursor="播放"
        @click="play"
      >
        <span class="play-icon" aria-hidden="true">{{ state === 'loading' ? '' : '▶' }}</span>
        <span class="play-label num">
          <template v-if="state === 'loading'">讀取中 {{ Math.round(progress * 100) }}%</template>
          <template v-else-if="state === 'error'">讀不到影片，再按一次</template>
          <template v-else>{{ label }}</template>
        </span>
        <span v-if="state === 'loading'" class="play-bar" :style="{ transform: `scaleX(${progress})` }"></span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.media {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  background: var(--night);
}
.media-fill {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  object-fit: cover;
}
video.media-fill {
  object-fit: contain;
  background: #000;
}
.media-img {
  transition: transform var(--dur-3) var(--ease-out), filter var(--dur-2);
}
/* 有影片時封面壓暗一點，播放鈕才看得清楚 */
.media--video .media-img {
  filter: brightness(0.72);
}
.media-play {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: flex-end;
  gap: 12px;
  padding: clamp(14px, 2.4vw, 22px);
  border: 0;
  background: none;
  color: var(--on-brand);
  text-align: left;
}
.play-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: none;
  border: 1.5px solid currentColor;
  border-radius: 50%;
  font-size: 0.875rem;
  padding-left: 3px;
  transition: transform var(--dur-2) var(--ease-out), background var(--dur-1), color var(--dur-1);
}
.media-play:disabled .play-icon {
  border-color: rgb(255 255 255 / 0.3);
  border-top-color: currentColor;
  animation: spin 0.9s linear infinite;
}
.play-label {
  padding-bottom: 12px;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  letter-spacing: 0.04em;
}
.play-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--on-brand);
  transform-origin: left;
  transition: transform var(--dur-1) linear;
}
@media (hover: hover) {
  .media-play:hover:not(:disabled) .play-icon {
    transform: scale(1.08);
    background: var(--on-brand);
    color: var(--night);
  }
  .media:hover .media-img {
    transform: scale(1.03);
  }
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .media-play:disabled .play-icon {
    animation: none;
  }
}
</style>
