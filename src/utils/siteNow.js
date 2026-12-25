// 看「別的時間」的網站長怎樣：預覽網址和本機加 ?now=2027-01-22T10:15（台灣時間），正式站永遠是現在的時間。
// ?ny= 是元旦版的捷徑（31、night、mid、1、2、0），兩個都由 public/boot/splash.js 讀（載入動畫也要用），
// 換算成「跟現在差幾毫秒」放在 window.__nowShift，記在這個分頁；?now=0 回到現在。
export const nowShift = () => (typeof window !== 'undefined' && window.__nowShift) || 0
/** 網站上的「現在」（預覽時是模擬的時間） */
export const siteNow = () => new Date(Date.now() + nowShift())
