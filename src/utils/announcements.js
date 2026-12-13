// 置頂的排最前面，其餘依建立時間由新到舊
export function sortAnnouncements(list) {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.createdAt - a.createdAt
  })
}

// 前端只負責「要不要顯示」，真正的讀取權限在第二階段寫進 firestore.rules
export function canSeeAnnouncement(item, isSchoolMember) {
  return item.audience === 'public' || isSchoolMember
}

export function excerpt(text, length = 60) {
  const flat = text.replace(/\[圖\d+\]/g, ' ').replace(/\s+/g, ' ').trim() // 圖片記號不放進摘要
  return flat.length > length ? flat.slice(0, length) + '…' : flat
}
