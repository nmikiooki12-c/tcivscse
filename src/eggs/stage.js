// 現在有沒有彩蛋遊戲開著。遊戲的元件掛上就算開著（useEggStage），拿掉就算關了。
// 找到彩蛋的畫面會等遊戲關掉才出來，不會蓋在遊戲上面。
import { onBeforeUnmount, onMounted, ref } from 'vue'

export const playing = ref(0)
export function useEggStage() {
  onMounted(() => playing.value++)
  onBeforeUnmount(() => playing.value--)
}
