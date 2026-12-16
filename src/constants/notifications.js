// 通知（鈴鐺）的類型和收件對象。規則在 firestore.rules 的 notifications，兩邊一起改。
export const NOTIF_KINDS = [
  { id: 'notice', label: '一般' },
  { id: 'important', label: '重要' },
  { id: 'event', label: '活動' },
  { id: 'exam', label: '考試' },
  { id: 'system', label: '系統' }
]
export const KIND_LABEL = Object.fromEntries([...NOTIF_KINDS.map((k) => [k.id, k.label]), ['announcement', '公告'], ['security', '資安回報'], ['message', '科學會留言']])

// 鈴鐺只列最近這幾天的通知和公告
export const NOTIF_DAYS = 45
// 沒按過已讀的新帳號：從帳號建立前這幾天開始算未讀
export const NOTIF_FRESH_DAYS = 7
