// 行事曆的三種類型。顏色定義在 base.css，這裡只對應到 class。
export const EVENT_TYPES = {
  exam: { label: '考試', tone: 'exam' },
  activity: { label: '活動', tone: 'activity' },
  holiday: { label: '放假', tone: 'holiday' }
}

export const EVENT_TYPE_KEYS = ['exam', 'activity', 'holiday']

// 公告分類。「考試」「活動」沿用行事曆的顏色，意思一致；行政、其他不上色。
export const ANNOUNCEMENT_CATEGORIES = [
  { value: '活動', tone: 'activity' },
  { value: '考試', tone: 'exam' },
  { value: '行政', tone: null },
  { value: '其他', tone: null }
]

export function categoryTone(category) {
  return ANNOUNCEMENT_CATEGORIES.find((c) => c.value === category)?.tone ?? null
}
