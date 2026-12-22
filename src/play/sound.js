// 小遊戲的音效：用 Web Audio 現場合成，不用下載音檔。預設關閉（可能在教室裡），玩家自己打開。
let ctx = null

/** 瀏覽器規定要在點擊的當下才能開聲音 */
export function wakeSound() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    if (ctx.state === 'suspended') ctx.resume()
  } catch {
    ctx = null
  }
}

function note(freq, { type = 'sine', at = 0, len = 0.18, gain = 0.14, slide = 1 } = {}) {
  if (!ctx) return
  const t = ctx.currentTime + at
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + len)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + len + 0.02)
}

const SCALE = [0, 2, 4, 7, 9] // 五聲音階：連續完美一路往上爬，怎麼接都好聽
export function playSound(kind, combo = 0) {
  if (kind === 'perfect') {
    const i = Math.min(combo - 1, 14)
    const f = 392 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(i / 5)) / 12)
    note(f, { type: 'triangle', len: 0.32 })
    note(f * 2, { len: 0.22, gain: 0.05, at: 0.02 })
  } else if (kind === 'cut') {
    note(150, { type: 'triangle', len: 0.12, gain: 0.2, slide: 0.6 })
  } else if (kind === 'bite') {
    note(660, { type: 'triangle', len: 0.09 })
    note(880, { type: 'triangle', len: 0.12, at: 0.1 })
  } else if (kind === 'miss') {
    note(220, { type: 'triangle', len: 0.5, gain: 0.16, slide: 0.35 })
  }
}
