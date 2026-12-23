// 「短時間內連續做 n 次」的小工具：版本號連點、選項列來回切都用這個。
// const hit = combo(7, 3500, () => …)；每做一次叫一次 hit()
export function combo(n, ms, done) {
  let times = []
  return (...args) => {
    const now = performance.now()
    times = [...times.filter((t) => now - t < ms), now]
    if (times.length < n) return
    times = []
    done(...args)
  }
}
