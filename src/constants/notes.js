// 共學筆記（/sig/notes）的共用設定。限制要跟 firestore.rules 的 validNote／noteGapOk 一致。
export const NOTE = {
  MAX_TITLE: 100, // validTitle
  MAX_BODY: 20000, // markdown 內文
  MAX_URL: 500,
  MAX_TAG: 20,
  RATE_SECONDS: 30 // 同一個帳號幾秒才能再發一則（noteGapOk）
}

// 筆記類型
export const NOTE_KINDS = [
  { value: 'markdown', label: '自己寫（Markdown）' },
  { value: 'link', label: '分享連結' }
]

// 科目／分類標籤（選填；也可以自己打）。只是純文字，方便之後篩選
export const NOTE_TAGS = ['程式設計', '資料結構', '網頁', '資料庫', '數學', '英文', '統測', '其他']

// 檢舉原因（跟 firestore.rules 的 validNoteReport 一致）
export const REPORT_REASONS = [
  { value: 'spam', label: '廣告／洗版' },
  { value: 'inappropriate', label: '不當內容' },
  { value: 'wrong', label: '內容有誤／誤導' },
  { value: 'other', label: '其他' }
]

export const reportReasonLabel = (v) => REPORT_REASONS.find((r) => r.value === v)?.label ?? v
